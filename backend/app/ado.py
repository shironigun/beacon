"""Azure DevOps REST client: WIQL for IDs, then batched field fetch.

Auth is PAT via HTTP Basic with an empty username (the ADO convention).

Two WIQL gotchas carried over from the old Beacon and confirmed against this org:
  * System.ChangedDate / CreatedDate are DATE-precision in WIQL — never send a time component.
  * Microsoft.VSTS.Common.ClosedDate cannot appear in a WHERE clause (error TF51535); to bound
    closed items by date, filter on System.State plus Microsoft.VSTS.Common.StateChangeDate.
Beacon pulls the whole board unbounded and does all date filtering client-side, so it sidesteps
both — but the query-builder that backs the "Show WIQL" affordance honors them.
"""
from __future__ import annotations

import base64
import time
from typing import Callable, Optional

import httpx

from . import config
from .models import AdoConnection

REPORT_FIELDS = [
    "System.Id",
    "System.WorkItemType",
    "System.State",
    "System.Reason",
    "System.Title",
    "System.AreaPath",
    "System.IterationPath",
    "System.BoardColumn",
    "System.CreatedBy",
    "System.CreatedDate",
    "System.AssignedTo",
    "System.ChangedDate",
    "System.Tags",
    "Microsoft.VSTS.Common.ClosedBy",
    "Microsoft.VSTS.Common.ClosedDate",
    "Microsoft.VSTS.Common.ResolvedBy",
    "Microsoft.VSTS.Common.ResolvedDate",
    "Microsoft.VSTS.Common.Priority",
    "Microsoft.VSTS.Common.Severity",
]

_BATCH = 200
_RETRIES = 2


class AdoError(RuntimeError):
    pass


def effective_pat(ado: AdoConnection) -> str:
    return ado.pat.strip() or config.ENV_PAT.strip()


def _auth_header(pat: str) -> str:
    token = base64.b64encode(f":{pat}".encode("ascii")).decode("ascii")
    return f"Basic {token}"


def _base_url(ado: AdoConnection) -> str:
    org = ado.organization.strip("/")
    return f"https://dev.azure.com/{org}/{ado.project}"


def build_area_clause(ado: AdoConnection) -> str:
    safe = ado.areaPath.replace("'", "''")
    op = "UNDER" if ado.includeChildren else "="
    return f"[System.AreaPath] {op} '{safe}'"


def build_wiql(ado: AdoConnection, work_item_types: Optional[list[str]] = None) -> str:
    project = ado.project.replace("'", "''")
    clause = (
        "SELECT [System.Id] FROM WorkItems "
        f"WHERE [System.TeamProject] = '{project}' "
        f"AND {build_area_clause(ado)}"
    )
    if work_item_types:
        types_csv = ", ".join(f"'{t.replace(chr(39), chr(39) * 2)}'" for t in work_item_types)
        clause += f" AND [System.WorkItemType] IN ({types_csv})"
    return clause + " ORDER BY [System.CreatedDate] DESC"


def _check(resp: httpx.Response, what: str) -> None:
    # ADO answers a bad/expired PAT with 401, or with 203 + an HTML sign-in page (not JSON).
    if resp.status_code in (203, 401):
        raise AdoError("Azure DevOps rejected the PAT (it may have expired). Update it in Settings, then refresh.")
    if resp.status_code >= 400:
        raise AdoError(f"{what} failed ({resp.status_code}): {resp.text[:300]}")


def _client(ado: AdoConnection, pat: str) -> httpx.Client:
    if not (ado.organization.strip() and ado.project.strip() and ado.areaPath.strip()):
        raise AdoError("Set the organization, project, and area path in Settings > Connection first.")
    return httpx.Client(
        base_url=_base_url(ado),
        headers={"Authorization": _auth_header(pat), "Content-Type": "application/json"},
        timeout=60.0,
    )


def fetch_work_items(ado: AdoConnection, work_item_types: Optional[list[str]] = None,
                     pat: Optional[str] = None,
                     on_progress: Optional[Callable[[int, int], None]] = None) -> list[dict]:
    """Return raw work-item dicts (with a `fields` bag) for the configured board + types.

    on_progress(done, total) is called once the ID list is known and after each batch."""
    pat = (pat or effective_pat(ado)).strip()
    if not pat:
        raise AdoError("No PAT configured. Set one in Settings or the ADOACCESS_PAT env var.")

    with _client(ado, pat) as client:
        wiql_resp = client.post(
            "/_apis/wit/wiql",
            params={"api-version": ado.apiVersion},
            json={"query": build_wiql(ado, work_item_types)},
        )
        _check(wiql_resp, "WIQL query")

        ids = [w["id"] for w in wiql_resp.json().get("workItems", [])]
        if on_progress:
            on_progress(0, len(ids))
        if not ids:
            return []

        items: list[dict] = []
        for start in range(0, len(ids), _BATCH):
            chunk = ids[start : start + _BATCH]
            # ADO sometimes drops a connection mid-body; retry so one blip doesn't fail the pull.
            for attempt in range(_RETRIES + 1):
                try:
                    batch_resp = client.post(
                        "/_apis/wit/workitemsbatch",
                        params={"api-version": ado.apiVersion},
                        json={"ids": chunk, "fields": REPORT_FIELDS},
                    )
                    break
                except httpx.TransportError:
                    if attempt == _RETRIES:
                        raise
                    time.sleep(1 + attempt)
            _check(batch_resp, "Work-item batch fetch")
            items.extend(batch_resp.json().get("value", []))
            if on_progress:
                on_progress(min(start + _BATCH, len(ids)), len(ids))

        return items


def test_connection(ado: AdoConnection, pat: Optional[str] = None) -> int:
    """Return the count of matching work-item IDs; raises AdoError on failure."""
    pat = (pat or effective_pat(ado)).strip()
    if not pat:
        raise AdoError("No PAT configured.")
    with _client(ado, pat) as client:
        resp = client.post(
            "/_apis/wit/wiql",
            params={"api-version": ado.apiVersion},
            json={"query": build_wiql(ado)},
        )
        _check(resp, "Connection test")
        return len(resp.json().get("workItems", []))
