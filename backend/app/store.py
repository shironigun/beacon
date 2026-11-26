"""JSON persistence for settings, snapshot, and the AI cache."""
from __future__ import annotations

import json
from typing import Optional

from . import config, db
from .models import Settings, Snapshot, default_settings


def _read_json(path) -> Optional[dict]:
    if not path.exists():
        return None
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (json.JSONDecodeError, OSError):
        return None


def _write_json(path, data: dict) -> None:
    config.ensure_data_dir()
    path.write_text(json.dumps(data, indent=2, ensure_ascii=False), encoding="utf-8")


# Document router: Postgres (app_state) when configured, else the JSON file store.
def _read(name: str, path) -> Optional[dict]:
    if db.enabled():
        return db.doc_get(name)
    return _read_json(path)


def _write(name: str, path, data: dict) -> None:
    if db.enabled():
        db.doc_set(name, data)
    else:
        _write_json(path, data)


def load_settings() -> Settings:
    raw = _read("settings", config.SETTINGS_PATH)
    if raw is None:
        settings = default_settings()
        save_settings(settings)
        return settings
    # Merge onto defaults so new fields added later don't break an old file.
    merged = default_settings().model_dump()
    merged.update(raw)
    return Settings.model_validate(merged)


def save_settings(settings: Settings) -> None:
    _write("settings", config.SETTINGS_PATH, settings.model_dump())


def load_snapshot() -> Optional[Snapshot]:
    raw = _read("snapshot", config.SNAPSHOT_PATH)
    if raw is None:
        return None
    try:
        return Snapshot.model_validate(raw)
    except Exception:
        return None


def save_snapshot(snapshot: Snapshot) -> None:
    _write("snapshot", config.SNAPSHOT_PATH, snapshot.model_dump())


def load_status() -> dict:
    """Shared ADO health: lastSuccessAt, lastError, lastErrorAt. Seen by every user."""
    return _read("status", config.STATUS_PATH) or {}


def save_status(status: dict) -> None:
    _write("status", config.STATUS_PATH, status)


def load_refresh_job() -> dict:
    """The current/last background refresh: state, phase, progress, who started it, summary."""
    return _read("refresh_job", config.REFRESH_JOB_PATH) or {}


def save_refresh_job(job: dict) -> None:
    _write("refresh_job", config.REFRESH_JOB_PATH, job)


def load_ai_cache() -> dict:
    return _read("ai_cache", config.AI_CACHE_PATH) or {}


def save_ai_cache(cache: dict) -> None:
    _write("ai_cache", config.AI_CACHE_PATH, cache)


# ---- AI usage log ----------------------------------------------------------

def load_usage() -> dict:
    raw = _read("usage", config.USAGE_PATH)
    if not raw or "entries" not in raw:
        return {"entries": []}
    return raw


def append_usage(entry: dict) -> None:
    data = load_usage()
    data["entries"].append(entry)
    # Keep the log bounded — most-recent 1000 runs.
    data["entries"] = data["entries"][-1000:]
    _write("usage", config.USAGE_PATH, data)
