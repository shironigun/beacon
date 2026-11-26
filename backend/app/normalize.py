"""Turn raw ADO work-item field bags into normalized Ticket objects.

Dates are first-class here — the single most important fix over the old Beacon, which
dropped them at extraction and made timeframe/trend/time-to-close impossible.
"""
from __future__ import annotations

import re
from datetime import datetime, timezone
from typing import Optional

from .models import FeatureRule, Settings, Ticket

_EMAIL_RE = re.compile(r"<([^>]+)>")


def _identity(value) -> tuple[Optional[str], Optional[str]]:
    """Return (displayName, email) from an ADO identity, which may be a dict or a string."""
    if value is None:
        return None, None
    if isinstance(value, dict):
        name = value.get("displayName") or value.get("uniqueName")
        email = value.get("uniqueName") or value.get("mailAddress")
        if email and "@" not in email:
            email = None
        return name, (email.lower() if email else None)
    if isinstance(value, str):
        m = _EMAIL_RE.search(value)
        if m:
            return value[: m.start()].strip(), m.group(1).strip().lower()
        return value.strip(), None
    return str(value), None


def _parse_dt(value: Optional[str]) -> Optional[datetime]:
    if not value:
        return None
    try:
        # ADO emits e.g. 2026-08-13T17:03:12.953Z
        return datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError:
        return None


def _split_tags(value: Optional[str]) -> list[str]:
    if not value:
        return []
    return [t.strip() for t in value.split(";") if t.strip()]


def _is_open(state: str, settings: Settings) -> bool:
    return settings.stateMap.get(state, "open") == "open"


def classify_feature(title: str, tags: list[str], rules: list[FeatureRule]) -> str:
    title_l = (title or "").lower()
    tags_l = {t.lower() for t in tags}
    for rule in rules:
        if any(tag.lower() in tags_l for tag in rule.tags):
            return rule.area
        if any(kw.lower() in title_l for kw in rule.keywords):
            return rule.area
    return "Unclassified"


def normalize(raw_items: list[dict], settings: Settings, now: Optional[datetime] = None) -> list[Ticket]:
    now = now or datetime.now(timezone.utc)
    tickets: list[Ticket] = []

    for item in raw_items:
        f = item.get("fields", {})
        state = f.get("System.State", "")
        title = f.get("System.Title", "")
        tags = _split_tags(f.get("System.Tags"))
        is_open = _is_open(state, settings)

        created_name, created_email = _identity(f.get("System.CreatedBy"))
        assigned_name, assigned_email = _identity(f.get("System.AssignedTo"))
        closed_name, closed_email = _identity(f.get("Microsoft.VSTS.Common.ClosedBy"))
        resolved_name, resolved_email = _identity(f.get("Microsoft.VSTS.Common.ResolvedBy"))

        created_dt = _parse_dt(f.get("System.CreatedDate"))
        changed_dt = _parse_dt(f.get("System.ChangedDate"))
        closed_dt = _parse_dt(f.get("Microsoft.VSTS.Common.ClosedDate"))
        resolved_dt = _parse_dt(f.get("Microsoft.VSTS.Common.ResolvedDate"))

        # Resolve an effective close timestamp with honest provenance.
        close_source = None
        effective_close = None
        if not is_open:
            if closed_dt:
                effective_close, close_source = closed_dt, "closed"
            elif resolved_dt:
                effective_close, close_source = resolved_dt, "resolved"
            elif changed_dt:
                effective_close, close_source = changed_dt, "changed"

        days_to_close = None
        days_open = None
        if created_dt:
            if effective_close:
                days_to_close = round((effective_close - created_dt).total_seconds() / 86400, 2)
            end = effective_close if effective_close else now
            days_open = round((end - created_dt).total_seconds() / 86400, 2)

        priority = f.get("Microsoft.VSTS.Common.Priority")

        tickets.append(Ticket(
            id=int(f.get("System.Id", item.get("id", 0))),
            type=f.get("System.WorkItemType", ""),
            state=state,
            isOpen=is_open,
            reason=f.get("System.Reason"),
            title=title,
            areaPath=f.get("System.AreaPath"),
            iterationPath=f.get("System.IterationPath"),
            boardColumn=f.get("System.BoardColumn"),
            createdBy=created_name,
            createdByEmail=created_email,
            createdDate=f.get("System.CreatedDate"),
            assignedTo=assigned_name,
            assignedToEmail=assigned_email,
            closedBy=closed_name,
            closedByEmail=closed_email,
            closedDate=f.get("Microsoft.VSTS.Common.ClosedDate"),
            resolvedBy=resolved_name,
            resolvedByEmail=resolved_email,
            resolvedDate=f.get("Microsoft.VSTS.Common.ResolvedDate"),
            changedDate=f.get("System.ChangedDate"),
            tags=tags,
            priority=int(priority) if isinstance(priority, (int, float)) else None,
            severity=f.get("Microsoft.VSTS.Common.Severity"),
            featureArea=classify_feature(title, tags, settings.featureRules),
            closeDateSource=close_source,
            daysToClose=days_to_close,
            daysOpen=days_open,
        ))

    return tickets
