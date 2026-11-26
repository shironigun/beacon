"""Beacon FastAPI app: settings, ADO refresh, snapshot, AI analysis, export."""
from __future__ import annotations

import threading
import time
from datetime import datetime, timezone

from typing import Optional

import httpx
from fastapi import Depends, FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import HTMLResponse
from fastapi.staticfiles import StaticFiles

from . import ado, auth, config, store
from .models import Settings, Snapshot
from .normalize import normalize

app = FastAPI(title="Beacon", version="1.0")


@app.on_event("startup")
def _bootstrap():
    res = auth.ensure_bootstrap_admin()
    if res and res[1]:
        print(f"[beacon] Created initial admin '{res[0]}' with password: {res[1]}")
        print("[beacon] (also saved to data/initial-admin-password.txt — change it after first login)")


def _current(authorization: Optional[str] = Header(default=None)) -> Optional[dict]:
    if not authorization:
        return None
    parts = authorization.split(" ", 1)
    if len(parts) != 2 or parts[0].lower() != "bearer":
        return None
    return auth.decode_token(parts[1])


def require_user(user: Optional[dict] = Depends(_current)) -> dict:
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    return user


def require_admin(user: dict = Depends(require_user)) -> dict:
    if user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Admin only")
    return user


@app.post("/api/auth/login")
def login(body: dict):
    u = auth.authenticate((body.get("username") or "").strip(), body.get("password") or "")
    if not u:
        raise HTTPException(status_code=401, detail="Invalid username or password.")
    token = auth.issue_token(u["username"], u["role"])
    return {"token": token, "user": {"username": u["username"], "role": u["role"], "isAdmin": u["role"] == "admin"}}


@app.get("/api/health")
def health():
    """Public liveness check for hosts' health probes (no auth, no ADO or DB calls)."""
    return {"ok": True}


@app.get("/api/auth/me")
def me(user: dict = Depends(require_user)):
    return {"username": user.get("sub"), "role": user.get("role"), "isAdmin": user.get("role") == "admin"}


@app.get("/api/users")
def api_list_users(_: dict = Depends(require_admin)):
    return {"users": auth.list_users()}


@app.post("/api/users")
def api_create_user(body: dict, _: dict = Depends(require_admin)):
    try:
        auth.create_user((body.get("username") or "").strip(), body.get("password") or "", body.get("role") or "user")
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    return {"users": auth.list_users()}


@app.post("/api/users/{username}/password")
def api_reset_password(username: str, body: dict, _: dict = Depends(require_admin)):
    try:
        auth.set_password(username, body.get("password") or "")
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    return {"ok": True}


@app.delete("/api/users/{username}")
def api_delete_user(username: str, _: dict = Depends(require_admin)):
    try:
        auth.delete_user(username)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    return {"users": auth.list_users()}


@app.get("/api/usage")
def usage(_: dict = Depends(require_admin)):
    data = store.load_usage()
    entries = data.get("entries", [])
    totals = {
        "runs": len(entries),
        "inputTokens": sum(e.get("inputTokens") or 0 for e in entries),
        "outputTokens": sum(e.get("outputTokens") or 0 for e in entries),
        "estCostUsd": round(sum(e.get("estCostUsd") or 0 for e in entries), 4),
    }
    return {"entries": list(reversed(entries))[:500], "totals": totals}

# CORS — always allow the Vite dev server; in hosted deployments set BEACON_CORS_ORIGINS to the
# frontend static site origin(s), comma-separated. Use * to allow any origin.
_cors_origins_raw = config._env("BEACON_CORS_ORIGINS").strip()
if _cors_origins_raw == "*":
    _allow_origins = ["*"]
elif _cors_origins_raw:
    _allow_origins = [o.strip() for o in _cors_origins_raw.split(",") if o.strip()]
    _allow_origins += ["http://localhost:5173", "http://127.0.0.1:5173"]
else:
    _allow_origins = ["http://localhost:5173", "http://127.0.0.1:5173"]

app.add_middleware(
    CORSMiddleware,
    allow_origins=_allow_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _mask_pat(settings: Settings) -> dict:
    """Return settings for the client with the PAT masked but its presence signaled."""
    data = settings.model_dump()
    has_pat = bool(settings.ado.pat.strip() or config.ENV_PAT.strip())
    data["ado"]["pat"] = ""
    data["ado"]["hasPat"] = has_pat
    data["ado"]["patFromEnv"] = not settings.ado.pat.strip() and bool(config.ENV_PAT.strip())
    has_key = bool(settings.ai.apiKey.strip())
    data["ai"]["apiKey"] = ""
    data["ai"]["hasKey"] = has_key
    return data


@app.get("/api/settings")
def get_settings(_: dict = Depends(require_user)):
    return _mask_pat(store.load_settings())


@app.put("/api/settings")
def put_settings(incoming: dict, user: dict = Depends(require_user)):
    """Persist settings. Empty pat/apiKey means 'keep existing' so masking never wipes them."""
    current = store.load_settings()
    merged = current.model_dump()

    for key in ("roster", "workItemTypes", "defectTypes", "supportTypes",
                "stateMap", "featureRules", "products"):
        if key in incoming:
            merged[key] = incoming[key]

    if "ado" in incoming:
        ado_in = dict(incoming["ado"])
        if not ado_in.get("pat", "").strip():
            ado_in["pat"] = current.ado.pat  # keep existing
        ado_in.pop("hasPat", None)
        ado_in.pop("patFromEnv", None)
        merged["ado"].update(ado_in)

    if "ai" in incoming:
        ai_in = dict(incoming["ai"])
        # Only admins may change the stored API key; others keep the existing value.
        if not ai_in.get("apiKey", "").strip() or user.get("role") != "admin":
            ai_in["apiKey"] = current.ai.apiKey
        ai_in.pop("hasKey", None)
        merged["ai"].update(ai_in)

    settings = Settings.model_validate(merged)
    store.save_settings(settings)
    global _health_checked_at
    _health_checked_at = 0.0  # re-check the token on the next status call (it may be new)
    return _mask_pat(settings)


@app.post("/api/test-connection")
def test_connection(_: dict = Depends(require_user)):
    settings = store.load_settings()
    try:
        count = ado.test_connection(settings.ado)
    except ado.AdoError as e:
        raise HTTPException(status_code=400, detail=str(e))
    return {"ok": True, "count": count}


def _try_ado(fn):
    """Run an ADO call and record the outcome in the shared status. Returns (result, error)."""
    try:
        result, error = fn(), None
    except ado.AdoError as e:
        result, error = None, str(e)
    except httpx.HTTPError as e:
        result, error = None, f"Couldn't reach Azure DevOps: {e}"
    status = store.load_status()
    status["lastError"] = error
    status["lastErrorAt"] = datetime.now(timezone.utc).isoformat() if error else None
    store.save_status(status)
    return result, error


# Token health check, cached per process so page loads don't hammer ADO.
_HEALTH_TTL_S = 600
_health_checked_at = 0.0


@app.get("/api/status")
def get_status(_: dict = Depends(require_user)):
    global _health_checked_at
    if time.monotonic() - _health_checked_at > _HEALTH_TTL_S:
        _health_checked_at = time.monotonic()
        settings = store.load_settings()
        _try_ado(lambda: ado.test_connection(settings.ado))
    s = store.load_status()
    return {"lastSuccessAt": s.get("lastSuccessAt"), "lastError": s.get("lastError"),
            "lastErrorAt": s.get("lastErrorAt")}


# ---- Refresh as a background job ---------------------------------------------------------
# POST starts it in a thread and returns at once; everyone polls GET /api/refresh/status. The job
# lives in the shared store so every user (and every worker) sees the same progress.
# A running job whose heartbeat is older than this is treated as dead (worker restarted).
_JOB_STALE_S = 180


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


def _job_update(**fields) -> dict:
    job = store.load_refresh_job()
    job.update(fields, updatedAt=_now())
    store.save_refresh_job(job)
    return job


def _job_alive(job: dict) -> bool:
    if job.get("state") != "running":
        return False
    try:
        age = (datetime.now(timezone.utc) - datetime.fromisoformat(job["updatedAt"])).total_seconds()
    except (KeyError, ValueError):
        return False
    return age < _JOB_STALE_S


def _diff(old: Optional[Snapshot], tickets: list) -> dict:
    """What changed since the previous snapshot, for the 'refresh finished' message."""
    prev = {t.id: t.isOpen for t in old.tickets} if old else {}
    cur = {t.id: t.isOpen for t in tickets}
    return {
        "ticketCount": len(tickets),
        "added": sum(1 for i in cur if i not in prev) if old else 0,
        "closed": sum(1 for i, is_open in cur.items() if prev.get(i) is True and not is_open),
        "removed": sum(1 for i in prev if i not in cur),
        "since": old.generatedAt if old else None,
    }


def _run_refresh(settings: Settings) -> None:
    started = time.monotonic()
    try:
        raw, error = _try_ado(lambda: ado.fetch_work_items(
            settings.ado, settings.workItemTypes,
            on_progress=lambda done, total: _job_update(phase="fetching", done=done, total=total)))
        if error:
            _job_update(state="error", error=error, finishedAt=_now())
            return

        _job_update(phase="processing")
        old = store.load_snapshot()
        tickets = normalize(raw, settings)
        snapshot = Snapshot(
            generatedAt=_now(),
            org=settings.ado.organization,
            project=settings.ado.project,
            areaPath=settings.ado.areaPath,
            ticketCount=len(tickets),
            tickets=tickets,
            discoveredTypes=sorted({t.type for t in tickets if t.type}),
            discoveredStates=sorted({t.state for t in tickets if t.state}),
        )
        _job_update(phase="saving")
        store.save_snapshot(snapshot)
        status = store.load_status()
        status["lastSuccessAt"] = snapshot.generatedAt
        store.save_status(status)
        _job_update(state="done", finishedAt=_now(), durationS=round(time.monotonic() - started, 1),
                    summary=_diff(old, tickets))
    except Exception as e:  # never leave the job stuck on "running"
        _job_update(state="error", error=f"Refresh failed: {e}", finishedAt=_now())


@app.post("/api/refresh")
def refresh(user: dict = Depends(require_user)):
    """Start a refresh, or join the one already running (so two clicks never pull twice)."""
    job = store.load_refresh_job()
    if _job_alive(job):
        return job
    # shortcut: two starts in the same instant could both pass this check; fine for a few users.
    settings = store.load_settings()
    job = {"state": "running", "phase": "querying", "done": 0, "total": None,
           "startedAt": _now(), "startedBy": user.get("sub"), "updatedAt": _now(),
           "finishedAt": None, "durationS": None, "error": None, "summary": None}
    store.save_refresh_job(job)
    threading.Thread(target=_run_refresh, args=(settings,), daemon=True).start()
    return job


@app.get("/api/refresh/status")
def refresh_status(_: dict = Depends(require_user)):
    job = store.load_refresh_job()
    if not job:
        return {"state": "idle"}
    if job.get("state") == "running" and not _job_alive(job):
        return {**job, "state": "error", "error": "The refresh stopped unexpectedly (the server may have restarted). Try again."}
    return job


@app.get("/api/snapshot")
def get_snapshot(_: dict = Depends(require_user)):
    snapshot = store.load_snapshot()
    if snapshot is None:
        raise HTTPException(status_code=404, detail="No snapshot yet. Click Refresh from ADO.")
    return snapshot.model_dump()


@app.get("/api/ai/check-key")
def ai_check_key(_: dict = Depends(require_user)):
    from . import ai
    settings = store.load_settings()
    return ai.check_key(settings)


@app.post("/api/ai/analyze")
def ai_analyze(body: dict, user: dict = Depends(require_user)):
    from . import ai  # imported lazily so the app boots even before ai.py exists
    settings = store.load_settings()
    ticket_ids = body.get("ticketIds")
    try:
        return ai.analyze(settings, ticket_ids, user=user.get("sub"))
    except ai.AiError as e:
        raise HTTPException(status_code=400, detail=str(e))


@app.post("/api/export", response_class=HTMLResponse)
def export(body: dict, _: dict = Depends(require_user)):
    from . import export as export_mod
    html = export_mod.build_export(body)
    return HTMLResponse(content=html)


# Serve the built frontend only in single-process local mode (Start Beacon.cmd).
# Cloud deployments set BEACON_API_ONLY=true and serve the frontend as a separate static site.
if config.FRONTEND_DIST.exists() and not config.API_ONLY:
    app.mount("/", StaticFiles(directory=str(config.FRONTEND_DIST), html=True), name="frontend")
