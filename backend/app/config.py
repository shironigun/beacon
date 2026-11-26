"""Paths, port, and environment fallbacks for Beacon."""
from __future__ import annotations

import os
from pathlib import Path

# backend/app/config.py -> repo root is three parents up.
REPO_ROOT = Path(__file__).resolve().parents[2]
# Data store location. Overridable via BEACON_DATA_DIR so a hosted deploy can point it at
# persistent storage outside the deploy folder (a mounted volume that survives redeploys).
_DATA_ENV = os.environ.get("BEACON_DATA_DIR", "").strip()
DATA_DIR = Path(_DATA_ENV) if _DATA_ENV else (REPO_ROOT / "data")
FRONTEND_DIST = REPO_ROOT / "frontend" / "dist"

SETTINGS_PATH = DATA_DIR / "settings.json"
SNAPSHOT_PATH = DATA_DIR / "snapshot.json"
AI_CACHE_PATH = DATA_DIR / "ai-cache.json"
USAGE_PATH = DATA_DIR / "usage-log.json"
STATUS_PATH = DATA_DIR / "status.json"
REFRESH_JOB_PATH = DATA_DIR / "refresh-job.json"
USERS_PATH = DATA_DIR / "users.json"
JWT_SECRET_PATH = DATA_DIR / ".jwt-secret"

PORT = int(os.environ.get("BEACON_PORT", "4317"))

_ENV_FILE = REPO_ROOT / "backend" / ".env"


def _load_dotenv(path) -> dict[str, str]:
    """Minimal KEY=VALUE parser so we need no python-dotenv dependency."""
    out: dict[str, str] = {}
    if not path.exists():
        return out
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, _, val = line.partition("=")
        out[key.strip()] = val.strip().strip('"').strip("'")
    return out


_DOTENV = _load_dotenv(_ENV_FILE)

# PAT resolution order for the env fallback: Beacon's own backend/.env, then the process
# environment. (Settings.ado.pat, when set, takes precedence over both — see ado.effective_pat.)
# The machine's ADOACCESS_PAT can be stale, so the local .env wins.
ENV_PAT = _DOTENV.get("ADOACCESS_PAT") or os.environ.get("ADOACCESS_PAT", "")

# Claude API key fallback (admin can set it in backend/.env instead of exposing it in the UI).
ENV_CLAUDE_KEY = _DOTENV.get("CLAUDE_API_KEY") or os.environ.get("CLAUDE_API_KEY", "")

# ---- admin gating -------------------------------------------------------------------------
# Admins can set the Claude key and see usage logs. On Azure, identity comes from Easy Auth
# (the X-MS-CLIENT-PRINCIPAL-NAME header); BEACON_ADMINS is a comma-separated email allowlist.
# BEACON_ADMIN_TOKEN is an optional passcode fallback (handy locally / for non-Entra hosting).
# If NEITHER is set, admin is open — single-user local dev shouldn't lock itself out.
def _env(name: str) -> str:
    return _DOTENV.get(name) or os.environ.get(name, "")

ADMINS = [e.strip().lower() for e in _env("BEACON_ADMINS").split(",") if e.strip()]
ADMIN_TOKEN = _env("BEACON_ADMIN_TOKEN").strip()
ADMIN_CONFIGURED = bool(ADMINS or ADMIN_TOKEN)

# JWT auth (simple, self-hosted for now; Microsoft Entra can replace it later).
JWT_TTL_HOURS = int(_env("BEACON_JWT_TTL_HOURS") or "12")
BOOTSTRAP_ADMIN_USER = _env("BEACON_ADMIN_USER") or "admin"
BOOTSTRAP_ADMIN_PASSWORD = _env("BEACON_ADMIN_PASSWORD")

# Optional Postgres backend. When set, app documents live in Postgres instead of JSON files —
# required for a durable hosted deploy (most hosts' local filesystem is ephemeral).
DATABASE_URL = _env("BEACON_DATABASE_URL") or _env("DATABASE_URL")
DB_POOL_MAX = int(_env("BEACON_DB_POOL") or "5")

# When true, the app serves /api/* only and does NOT mount the built frontend dist.
# Set BEACON_API_ONLY=true on hosted deployments where the frontend is a separate static site.
# Leave unset locally so Start Beacon.cmd keeps working with a single process.
API_ONLY = _env("BEACON_API_ONLY").lower() in ("1", "true", "yes")


def ensure_data_dir() -> None:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
