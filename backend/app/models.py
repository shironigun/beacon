"""Pydantic models: Settings (with seeded defaults) and the normalized Ticket."""
from __future__ import annotations

from typing import Literal, Optional

from pydantic import BaseModel, Field

OpenClosed = Literal["open", "closed"]


class RosterMember(BaseModel):
    name: str
    email: str


class FeatureRule(BaseModel):
    """A feature area plus the tag / title-keyword tokens that map a ticket to it.

    Matching is case-insensitive: a ticket matches if any of its ADO tags equals a
    token, or the title contains a token as a substring. Rules are evaluated top to
    bottom; first match wins, so order matters.
    """

    area: str
    tags: list[str] = Field(default_factory=list)
    keywords: list[str] = Field(default_factory=list)


class Product(BaseModel):
    """A dependency product (e.g. a partner system or another team's service). A ticket is attributed to a product when
    any of its ADO tags contains one of these tokens (case-insensitive substring). Used for the
    optional cross-product / cross-team dependency breakdown."""

    name: str
    tags: list[str] = Field(default_factory=list)


class AdoConnection(BaseModel):
    # Empty until an admin fills them in Settings > Connection (or restores a settings backup).
    organization: str = ""
    project: str = ""
    areaPath: str = ""
    includeChildren: bool = True
    apiVersion: str = "7.1"
    # Stored PAT; empty means "use the ADOACCESS_PAT environment variable".
    pat: str = ""
    # PAT expiry as YYYY-MM-DD, typed in by an admin: ADO doesn't expose it to the PAT itself.
    patExpiresOn: str = ""


class AiConfig(BaseModel):
    enabled: bool = False
    # "api" calls the Anthropic API with a key; "cli" shells out to the local Claude Code CLI
    # (no key needed — it uses whatever account the CLI is logged into).
    provider: Literal["api", "cli"] = "api"
    apiKey: str = ""
    cliPath: str = "claude"
    model: str = "claude-opus-4-8"
    # Context window in tokens. 1_000_000 opts into the 1M-context beta on the API path
    # (models that support it); otherwise the standard 200K window.
    contextWindow: int = 200_000
    # Reasoning effort — the Claude CLI's `--effort` tiers (CLI provider only).
    effort: Literal["low", "medium", "high", "xhigh", "max"] = "medium"


class Settings(BaseModel):
    ado: AdoConnection = Field(default_factory=AdoConnection)
    roster: list[RosterMember] = Field(default_factory=list)
    # Types present on the board that Beacon should ingest.
    workItemTypes: list[str] = Field(
        default_factory=lambda: ["Support", "Defect", "Bug", "User Story"]
    )
    # Which types the Defect / Support / Both toggle maps to.
    defectTypes: list[str] = Field(default_factory=lambda: ["Defect", "Bug"])
    supportTypes: list[str] = Field(default_factory=lambda: ["Support"])
    # State -> open|closed. Any state not listed defaults to "open".
    stateMap: dict[str, OpenClosed] = Field(default_factory=dict)
    featureRules: list[FeatureRule] = Field(default_factory=list)
    # Optional dependency products (cross-team). Empty by default.
    products: list[Product] = Field(default_factory=list)
    ai: AiConfig = Field(default_factory=AiConfig)


class Ticket(BaseModel):
    id: int
    type: str
    state: str
    isOpen: bool
    reason: Optional[str] = None
    title: str = ""
    areaPath: Optional[str] = None
    iterationPath: Optional[str] = None
    boardColumn: Optional[str] = None

    createdBy: Optional[str] = None
    createdByEmail: Optional[str] = None
    createdDate: Optional[str] = None  # ISO 8601

    assignedTo: Optional[str] = None
    assignedToEmail: Optional[str] = None

    closedBy: Optional[str] = None
    closedByEmail: Optional[str] = None
    closedDate: Optional[str] = None

    resolvedBy: Optional[str] = None
    resolvedByEmail: Optional[str] = None
    resolvedDate: Optional[str] = None

    changedDate: Optional[str] = None

    tags: list[str] = Field(default_factory=list)
    priority: Optional[int] = None
    severity: Optional[str] = None

    featureArea: str = "Unclassified"
    # Which field the close timestamp came from, so the UI can label it honestly.
    closeDateSource: Optional[Literal["closed", "resolved", "changed"]] = None
    daysToClose: Optional[float] = None
    daysOpen: Optional[float] = None


class Snapshot(BaseModel):
    generatedAt: str
    org: str
    project: str
    areaPath: str
    ticketCount: int
    tickets: list[Ticket]
    # Distinct values discovered in this pull, to drive Settings UIs.
    discoveredTypes: list[str] = Field(default_factory=list)
    discoveredStates: list[str] = Field(default_factory=list)


def default_settings() -> Settings:
    """Generic starting settings. Team-specific config (connection, roster, feature rules,
    products) is entered in Settings or restored from a settings backup, never committed."""
    # Common ADO states; any state not listed counts as open.
    state_map: dict[str, OpenClosed] = {
        "New": "open",
        "Active": "open",
        "Committed": "open",
        "Resolved": "open",
        "On Hold": "open",
        "Ready": "open",
        "Closed": "closed",
        "Done": "closed",
        "Completed": "closed",
        "Removed": "closed",
    }
    return Settings(stateMap=state_map)
