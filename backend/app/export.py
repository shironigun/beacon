"""Produce a self-contained HTML snapshot of the dashboard.

Strategy: the same Vite single-file bundle powers both the live app and the export. We read
the built index.html and inject `window.__BEACON_DATA__` before the app script runs. When that
global is present the React app boots in read-only export mode from the embedded data; when it
is absent the app boots live and calls the API. One bundle, one code path — the export can never
drift from the dashboard, which is the direct fix for "doesn't change data when I change type".
"""
from __future__ import annotations

import json

from . import config, store

_MISSING_BUILD = """<!doctype html><html><head><meta charset="utf-8">
<title>Beacon export unavailable</title></head><body style="font-family:sans-serif;padding:2rem">
<h1>Frontend not built</h1>
<p>Run <code>npm run build</code> in <code>frontend/</code> to enable HTML export.</p>
</body></html>"""


def build_export(body: dict) -> str:
    index = config.FRONTEND_DIST / "index.html"
    if not index.exists():
        return _MISSING_BUILD

    snapshot = store.load_snapshot()
    settings = store.load_settings()

    payload = {
        "snapshot": snapshot.model_dump() if snapshot else None,
        "settings": json.loads(_mask_settings(settings)),
        "filters": body.get("filters"),
        "ai": body.get("ai"),
        "exportedAt": body.get("exportedAt"),
        "mode": "export",
    }

    html = index.read_text(encoding="utf-8")
    # `</` is escaped so the JSON can never terminate the <script> element early.
    blob = json.dumps(payload, ensure_ascii=False).replace("</", "<\\/")
    inject = f'<script>window.__BEACON_DATA__ = {blob};</script>'
    if "</head>" in html:
        return html.replace("</head>", inject + "</head>", 1)
    return inject + html


def _mask_settings(settings) -> str:
    data = settings.model_dump()
    data["ado"]["pat"] = ""
    data["ai"]["apiKey"] = ""
    return json.dumps(data, ensure_ascii=False)
