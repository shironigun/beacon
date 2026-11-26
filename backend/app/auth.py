"""Simple self-hosted auth: PBKDF2 password hashing + HS256 JWTs, backed by data/users.json.

Deliberately dependency-light (stdlib only) so nothing extra ships. This is a stopgap; Microsoft
Entra (validating Entra-issued tokens) can replace the token layer later without touching callers.
"""
from __future__ import annotations

import base64
import hashlib
import hmac
import json
import os
import time
from typing import Optional

from . import config, db

_PBKDF2_ROUNDS = 200_000
_secret_cache: Optional[str] = None


# ---- signing secret --------------------------------------------------------

def _secret() -> str:
    """HS256 signing key. From BEACON_JWT_SECRET if set, else a persisted random key so tokens
    survive restarts. On Azure set BEACON_JWT_SECRET so it's stable across instances/redeploys."""
    global _secret_cache
    if _secret_cache:
        return _secret_cache
    env = config._env("BEACON_JWT_SECRET")
    if env:
        _secret_cache = env
        return _secret_cache
    if db.enabled():
        row = db.doc_get("jwt_secret")
        if row and row.get("secret"):
            _secret_cache = row["secret"]
        else:
            _secret_cache = base64.urlsafe_b64encode(os.urandom(32)).decode()
            db.doc_set("jwt_secret", {"secret": _secret_cache})
        return _secret_cache
    config.ensure_data_dir()
    p = config.JWT_SECRET_PATH
    if p.exists():
        _secret_cache = p.read_text(encoding="utf-8").strip()
    else:
        _secret_cache = base64.urlsafe_b64encode(os.urandom(32)).decode()
        p.write_text(_secret_cache, encoding="utf-8")
    return _secret_cache


# ---- password hashing ------------------------------------------------------

def hash_password(pw: str, salt: Optional[bytes] = None) -> tuple[str, str]:
    salt = salt or os.urandom(16)
    dk = hashlib.pbkdf2_hmac("sha256", pw.encode(), salt, _PBKDF2_ROUNDS)
    return base64.b64encode(salt).decode(), base64.b64encode(dk).decode()


def verify_password(pw: str, salt_b64: str, hash_b64: str) -> bool:
    try:
        salt = base64.b64decode(salt_b64)
    except Exception:
        return False
    dk = hashlib.pbkdf2_hmac("sha256", pw.encode(), salt, _PBKDF2_ROUNDS)
    return hmac.compare_digest(base64.b64encode(dk).decode(), hash_b64)


# ---- JWT (HS256) -----------------------------------------------------------

def _b64url(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode()


def _b64url_dec(s: str) -> bytes:
    return base64.urlsafe_b64decode(s + "=" * (-len(s) % 4))


def issue_token(username: str, role: str) -> str:
    payload = {"sub": username, "role": role, "iat": int(time.time()), "exp": int(time.time()) + config.JWT_TTL_HOURS * 3600}
    header = {"alg": "HS256", "typ": "JWT"}
    seg = _b64url(json.dumps(header, separators=(",", ":")).encode()) + "." + _b64url(json.dumps(payload, separators=(",", ":")).encode())
    sig = hmac.new(_secret().encode(), seg.encode(), hashlib.sha256).digest()
    return seg + "." + _b64url(sig)


def decode_token(token: str) -> Optional[dict]:
    try:
        h, p, sig = token.split(".")
    except ValueError:
        return None
    expected = _b64url(hmac.new(_secret().encode(), f"{h}.{p}".encode(), hashlib.sha256).digest())
    if not hmac.compare_digest(expected, sig):
        return None
    try:
        payload = json.loads(_b64url_dec(p))
    except Exception:
        return None
    if int(payload.get("exp", 0)) < int(time.time()):
        return None
    return payload


# ---- user store ------------------------------------------------------------

def _load() -> dict:
    if db.enabled():
        data = db.doc_get("users")
        return data if data and "users" in data else {"users": []}
    try:
        data = json.loads(config.USERS_PATH.read_text(encoding="utf-8"))
        return data if "users" in data else {"users": []}
    except Exception:
        return {"users": []}


def _save(data: dict) -> None:
    if db.enabled():
        db.doc_set("users", data)
        return
    config.ensure_data_dir()
    config.USERS_PATH.write_text(json.dumps(data, indent=2), encoding="utf-8")


def _find(data: dict, username: str) -> Optional[dict]:
    u = username.strip().lower()
    return next((x for x in data["users"] if x["username"].lower() == u), None)


def list_users() -> list[dict]:
    return [{"username": x["username"], "role": x.get("role", "user")} for x in _load()["users"]]


def create_user(username: str, password: str, role: str = "user") -> None:
    username = username.strip()
    if not username or not password:
        raise ValueError("Username and password are required.")
    if role not in ("admin", "user"):
        role = "user"
    data = _load()
    if _find(data, username):
        raise ValueError(f"User '{username}' already exists.")
    salt, h = hash_password(password)
    data["users"].append({"username": username, "role": role, "salt": salt, "hash": h})
    _save(data)


def set_password(username: str, password: str) -> None:
    if not password:
        raise ValueError("Password is required.")
    data = _load()
    rec = _find(data, username)
    if not rec:
        raise ValueError("No such user.")
    rec["salt"], rec["hash"] = hash_password(password)
    _save(data)


def delete_user(username: str) -> None:
    data = _load()
    rec = _find(data, username)
    if not rec:
        raise ValueError("No such user.")
    admins = [x for x in data["users"] if x.get("role") == "admin"]
    if rec.get("role") == "admin" and len(admins) <= 1:
        raise ValueError("Can't delete the last admin.")
    data["users"] = [x for x in data["users"] if x is not rec]
    _save(data)


def authenticate(username: str, password: str) -> Optional[dict]:
    rec = _find(_load(), username)
    if not rec or not verify_password(password, rec.get("salt", ""), rec.get("hash", "")):
        return None
    return {"username": rec["username"], "role": rec.get("role", "user")}


def ensure_bootstrap_admin() -> Optional[tuple[str, Optional[str]]]:
    """Create the first admin if the store is empty. Password from BEACON_ADMIN_PASSWORD, else a
    random one written to data/initial-admin-password.txt. Returns (username, generated_or_None)."""
    data = _load()
    if data["users"]:
        return None
    user = config.BOOTSTRAP_ADMIN_USER
    pw = config.BOOTSTRAP_ADMIN_PASSWORD
    generated = None
    if not pw:
        pw = base64.urlsafe_b64encode(os.urandom(9)).decode().rstrip("=")
        generated = pw
        config.ensure_data_dir()
        (config.DATA_DIR / "initial-admin-password.txt").write_text(f"{user} / {pw}\n", encoding="utf-8")
    create_user(user, pw, "admin")
    return (user, generated)
