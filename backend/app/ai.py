"""Optional Claude layer: classification + insights over a filtered ticket set.

Discipline ported from the old Beacon: strip code fences, slice first '{' to last '}', and
fall back to a deterministic summary if parsing fails — the AI section never hard-errors.
Results cache by the sorted ticket-id set so re-running the same slice doesn't re-bill.
"""
from __future__ import annotations

import hashlib
import json
import os
import re
from collections import Counter
from typing import Optional

from datetime import datetime, timezone

from . import config, prompts, store
from .models import Settings, Ticket

_CLASSIFY_BATCH = 60
_MAX_INSIGHT_TICKETS = 250


class AiError(RuntimeError):
    pass


_LAST_USAGE: Optional[dict] = None

# Approx USD per 1M tokens (input, output) — for a rough cost estimate in the usage log.
_PRICING = {"opus": (15, 75), "sonnet": (3, 15), "haiku": (1, 5)}


def _est_cost(model: str, usage: Optional[dict]) -> Optional[float]:
    if not usage:
        return None
    m = (model or "").lower()
    for k, (pi, po) in _PRICING.items():
        if k in m:
            return round((usage.get("input", 0) / 1e6) * pi + (usage.get("output", 0) / 1e6) * po, 4)
    return None


def _log_usage(settings: Settings, user: Optional[str], tickets: int, usage: Optional[dict]) -> None:
    store.append_usage({
        "ts": datetime.now(timezone.utc).isoformat(),
        "user": user,
        "provider": settings.ai.provider,
        "model": settings.ai.model,
        "tickets": tickets,
        "inputTokens": (usage or {}).get("input"),
        "outputTokens": (usage or {}).get("output"),
        "estCostUsd": _est_cost(settings.ai.model, usage),
    })


def _resolve_key(settings: Settings) -> str:
    return settings.ai.apiKey.strip() or config.ENV_CLAUDE_KEY.strip()


def _strip_fences(text: str) -> str:
    text = re.sub(r"```[a-zA-Z]*", "", text).replace("```", "")
    start, end = text.find("{"), text.rfind("}")
    if start != -1 and end != -1 and end > start:
        return text[start : end + 1]
    return text


def _parse_json_obj(text: str) -> Optional[dict]:
    try:
        obj = json.loads(_strip_fences(text))
        return obj if isinstance(obj, dict) else None
    except (json.JSONDecodeError, ValueError):
        return None


def _ticket_line(t: Ticket) -> str:
    state = "open" if t.isOpen else "closed"
    creator = t.createdBy or "?"
    assignee = t.assignedTo or "Unassigned"
    title = (t.title or "")[:200]
    return f"- #{t.id} [{t.type} · {state} · feature:{t.featureArea}] created:{creator} assigned:{assignee}\n  {title}"


def _call_claude(settings: Settings, system: str, user: str) -> str:
    """Dispatch to the configured provider. Both return the model's raw text."""
    global _LAST_USAGE
    _LAST_USAGE = None
    if settings.ai.provider == "cli":
        return _call_claude_cli(settings, system, user)
    return _call_claude_api(settings, system, user)


def _call_claude_api(settings: Settings, system: str, user: str) -> str:
    try:
        import anthropic
    except ImportError as e:  # pragma: no cover
        raise AiError("anthropic package not installed.") from e
    key = _resolve_key(settings)
    if not key:
        raise AiError("No Claude API key configured in Settings.")
    client = anthropic.Anthropic(api_key=key)
    model = settings.ai.model or "claude-opus-4-8"

    # Effort is a Claude CLI concept (the Messages API has no such parameter), so it is not
    # applied here — see _call_claude_cli.
    common = dict(model=model, system=system, messages=[{"role": "user", "content": user}])
    # 1M context is a beta on the API; only sent when the user opted into it.
    if settings.ai.contextWindow >= 1_000_000:
        common["extra_headers"] = {"anthropic-beta": "context-1m-2025-08-07"}

    def _finish(resp) -> str:
        global _LAST_USAGE
        try:
            _LAST_USAGE = {"input": resp.usage.input_tokens, "output": resp.usage.output_tokens}
        except Exception:
            _LAST_USAGE = None
        return "".join(b.text for b in resp.content if getattr(b, "type", "") == "text")

    try:
        resp = client.messages.create(max_tokens=4096, **common)
        return _finish(resp)
    except Exception:
        # Last resort: the 1M-context beta header may be unsupported for this model — retry plain.
        if "extra_headers" in common:
            common.pop("extra_headers", None)
            resp = client.messages.create(max_tokens=4096, **common)
            return _finish(resp)
        raise


def _call_claude_cli(settings: Settings, system: str, user: str) -> str:
    """Run the local Claude Code CLI in headless print mode. No API key required — it uses
    whatever account the CLI is authenticated with."""
    import shutil
    import subprocess

    exe = (settings.ai.cliPath or "claude").strip()
    if not (shutil.which(exe) or os.path.isfile(exe)):
        raise AiError(f"Claude CLI not found at '{exe}'. Set the path in Settings or install the CLI.")

    model = settings.ai.model or "claude-opus-4-8"
    cmd = [exe, "-p", "--output-format", "json", "--model", model]
    # Reasoning effort is a CLI setting; pass it through when configured.
    if settings.ai.effort:
        cmd += ["--effort", settings.ai.effort]
    cmd += ["--append-system-prompt", system]
    try:
        proc = subprocess.run(
            cmd,
            input=user,
            capture_output=True,
            text=True,
            timeout=300,
            encoding="utf-8",
        )
    except FileNotFoundError as e:
        raise AiError(f"Could not launch Claude CLI '{exe}': {e}") from e
    except subprocess.TimeoutExpired as e:
        raise AiError("Claude CLI timed out after 5 minutes.") from e

    if proc.returncode != 0:
        detail = (proc.stderr or proc.stdout or "").strip()[:400]
        raise AiError(f"Claude CLI exited {proc.returncode}: {detail}")

    # The CLI wraps the model's text in an envelope: {..., "result": "<text>", "is_error": bool}.
    try:
        env = json.loads(proc.stdout)
    except json.JSONDecodeError as e:
        raise AiError(f"Claude CLI returned non-JSON output: {proc.stdout[:200]}") from e
    if env.get("is_error"):
        raise AiError(f"Claude CLI reported an error: {str(env.get('result'))[:400]}")
    return str(env.get("result", ""))


def _cache_key(kind: str, model: str, ids: list[int]) -> str:
    digest = hashlib.sha256(",".join(map(str, sorted(ids))).encode()).hexdigest()[:16]
    return f"{kind}:{model}:{digest}"


# ---- deterministic fallback ------------------------------------------------

def _fallback_summary(tickets: list[Ticket]) -> dict:
    total = len(tickets)
    open_n = sum(1 for t in tickets if t.isOpen)
    closed_n = total - open_n
    by_feat = Counter(t.featureArea for t in tickets)
    by_creator = Counter(t.createdBy for t in tickets if t.createdBy)
    top_feat = by_feat.most_common(1)[0] if by_feat else ("Unclassified", 0)

    themes = []
    for area, count in by_feat.most_common(6):
        if area == "Unclassified":
            continue
        ids = [t.id for t in tickets if t.featureArea == area][:40]
        themes.append({"name": area, "description": f"{count} tickets in {area}.", "ticketIds": ids})

    tldr = [
        f"{total} tickets in scope: {closed_n} closed, {open_n} open.",
        f"{top_feat[0]} is the largest feature area at {top_feat[1]} tickets.",
    ]
    if by_creator:
        top_creator = by_creator.most_common(1)[0]
        tldr.append(f"{top_creator[0]} created the most tickets ({top_creator[1]}).")

    aging = sorted((t for t in tickets if t.isOpen and t.daysOpen), key=lambda t: t.daysOpen or 0, reverse=True)[:3]
    risks = [f"#{t.id} open {int(t.daysOpen)}d: {t.title[:80]}" for t in aging]

    return {
        "headline": f"{total} tickets in scope; {closed_n} closed ({round(100*closed_n/total) if total else 0}%).",
        "tldr": tldr,
        "themes": themes,
        "risks": risks or ["No aging open items in scope."],
        "wins": [f"{closed_n} tickets closed in scope."],
        "generatedBy": "deterministic",
    }


# ---- public API ------------------------------------------------------------

def check_key(settings: Settings) -> dict:
    """Make a minimal API call to verify the key and model are reachable.
    Returns {"ok": True, "model": ..., "provider": ...} or {"ok": False, "error": ...}."""
    if settings.ai.provider == "cli":
        import shutil
        exe = (settings.ai.cliPath or "claude").strip()
        if shutil.which(exe) or os.path.isfile(exe):
            return {"ok": True, "provider": "cli", "model": settings.ai.model or "claude-opus-4-8"}
        return {"ok": False, "provider": "cli", "error": f"Claude CLI not found at '{exe}'"}

    key = _resolve_key(settings)
    if not key:
        return {"ok": False, "provider": "api", "error": "No API key configured. Add it in Settings or backend/.env."}

    try:
        import anthropic
    except ImportError:
        return {"ok": False, "provider": "api", "error": "anthropic package not installed on the server."}

    model = settings.ai.model or "claude-opus-4-8"
    try:
        client = anthropic.Anthropic(api_key=key)
        resp = client.messages.create(
            model=model,
            max_tokens=5,
            messages=[{"role": "user", "content": "ping"}],
        )
        return {"ok": True, "provider": "api", "model": model}
    except Exception as e:
        msg = str(e)
        # Surface a cleaner message for the two most common failure modes.
        if "authentication" in msg.lower() or "api_key" in msg.lower() or "401" in msg:
            msg = "Invalid API key — check the key in Settings or backend/.env."
        elif "not_found" in msg.lower() or "model" in msg.lower():
            msg = f"Model '{model}' not found or not available for this key."
        return {"ok": False, "provider": "api", "error": msg}


def analyze(settings: Settings, ticket_ids: Optional[list[int]], user: Optional[str] = None) -> dict:
    snapshot = store.load_snapshot()
    if snapshot is None:
        raise AiError("No snapshot yet. Refresh from ADO first.")

    tickets = snapshot.tickets
    if ticket_ids:
        wanted = set(ticket_ids)
        tickets = [t for t in tickets if t.id in wanted]
    if not tickets:
        raise AiError("No tickets in the selected filter set.")

    # CLI mode needs no key; API mode does. Either way, if AI is off or unconfigured we fall
    # back to the deterministic summary rather than erroring.
    configured = settings.ai.provider == "cli" or bool(_resolve_key(settings))
    if not settings.ai.enabled or not configured:
        return _fallback_summary(tickets)

    ids = [t.id for t in tickets]
    cache = store.load_ai_cache()
    ckey = _cache_key(
        "insights",
        f"{settings.ai.provider}:{settings.ai.model}:{settings.ai.contextWindow}:{settings.ai.effort}",
        ids,
    )
    if ckey in cache:
        return cache[ckey]

    # Insights over a capped set (largest analysis prompt). Classification already ran
    # deterministically at normalize time; the AI refines the narrative, not the tags.
    subset = tickets[:_MAX_INSIGHT_TICKETS]
    total = len(tickets)
    open_n = sum(1 for t in tickets if t.isOpen)
    by_feat = Counter(t.featureArea for t in tickets)
    stats_block = (
        f"total={total} open={open_n} closed={total-open_n}; "
        f"by_feature={dict(by_feat.most_common())}"
    )
    lines = [_ticket_line(t) for t in subset]

    try:
        raw = _call_claude(settings, prompts.INSIGHTS_SYSTEM,
                           prompts.insights_user_prompt(stats_block, lines))
    except AiError:
        raise
    except Exception as e:
        raise AiError(f"Claude request failed: {e}") from e

    _log_usage(settings, user, len(tickets), _LAST_USAGE)

    parsed = _parse_json_obj(raw)
    if parsed is None:
        result = _fallback_summary(tickets)
        result["note"] = "AI response could not be parsed; showing deterministic summary."
    else:
        parsed.setdefault("generatedBy", settings.ai.model)
        if total > _MAX_INSIGHT_TICKETS:
            parsed["note"] = f"AI analyzed the first {_MAX_INSIGHT_TICKETS} of {total} tickets."
        result = parsed

    cache[ckey] = result
    store.save_ai_cache(cache)
    return result
