"""Optional Postgres backend.

When BEACON_DATABASE_URL is set, Beacon's documents (settings, snapshot, ai-cache, usage log,
users, JWT secret) live in a single `app_state(key, value jsonb)` table instead of JSON files
under data/. That makes the app durable and multi-instance-safe on hosts where the local
filesystem is ephemeral. With no URL configured, the JSON file store is used (local dev,
zero setup). Every document is a JSON blob keyed by name — the same shape as the files — so the
two backends are interchangeable.
"""
from __future__ import annotations

from typing import Optional

from . import config

_pool = None


def enabled() -> bool:
    return bool(config.DATABASE_URL)


def _pool_get():
    global _pool
    if _pool is None:
        from psycopg_pool import ConnectionPool

        _pool = ConnectionPool(
            config.DATABASE_URL,
            min_size=1,
            max_size=config.DB_POOL_MAX,
            kwargs={"autocommit": True},
            open=True,
        )
        with _pool.connection() as conn:
            conn.execute(
                "CREATE TABLE IF NOT EXISTS app_state ("
                "key text PRIMARY KEY, value jsonb NOT NULL, "
                "updated_at timestamptz NOT NULL DEFAULT now())"
            )
    return _pool


def doc_get(name: str) -> Optional[dict]:
    with _pool_get().connection() as conn:
        row = conn.execute("SELECT value FROM app_state WHERE key = %s", (name,)).fetchone()
        return row[0] if row else None


def doc_set(name: str, value: dict) -> None:
    from psycopg.types.json import Jsonb

    with _pool_get().connection() as conn:
        conn.execute(
            "INSERT INTO app_state (key, value, updated_at) VALUES (%s, %s, now()) "
            "ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()",
            (name, Jsonb(value)),
        )
