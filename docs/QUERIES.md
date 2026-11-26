# The five "how do I run this" questions

Each of these is also reachable from the dashboard: click **Show WIQL** on the matching card to
get the exact query for your current filters. This doc is the standalone reference.

All queries are scoped to your board. Replace the placeholders with your own values:

- Project: **`<Project>`**
- Area path: **`<Project>\<Area>`**

> **Two WIQL gotchas Beacon works around** (learned the hard way in the previous tool):
>
> 1. `Microsoft.VSTS.Common.ClosedDate` **cannot appear in a WHERE clause** — Azure DevOps
>    raises error **TF51535**. To bound closed items by date, filter on the closed *states*
>    plus `Microsoft.VSTS.Common.StateChangeDate` instead.
> 2. WIQL dates are **date-precision only**. A value with a time component (`'2026-08-01T12:00'`)
>    fails; use `'2026-08-01'`.

---

## 1. How many tickets closed

```sql
SELECT [System.Id], [System.Title], [System.State], [Microsoft.VSTS.Common.ClosedBy]
FROM WorkItems
WHERE [System.TeamProject] = '<Project>'
  AND [System.AreaPath] = '<Project>\<Area>'
  AND [System.State] = 'Closed'
ORDER BY [System.ChangedDate] DESC
```

**Closed *in a date range*** — because `ClosedDate` can't be used in WHERE, filter by state +
`StateChangeDate`:

```sql
SELECT [System.Id], [System.Title], [System.State]
FROM WorkItems
WHERE [System.TeamProject] = '<Project>'
  AND [System.AreaPath] = '<Project>\<Area>'
  AND [System.State] IN ('Closed', 'Removed')
  AND [Microsoft.VSTS.Common.StateChangeDate] >= '2026-07-01'
  AND [Microsoft.VSTS.Common.StateChangeDate] <= '2026-07-31'
ORDER BY [System.ChangedDate] DESC
```

In Beacon: set **State = Closed** and pick a **timeframe** with the date dimension set to
**Closed**. The Closed stat tile and the trend chart's "closed" series both answer this.

> Note: some closed-ish items sit in `Resolved` with no `ClosedDate`. Beacon falls back to
> `ResolvedDate`, then `ChangedDate`, and labels the tile with how many close dates were
> approximated so the time-to-close average is honest.

---

## 2. Who closes defects / support

Group by `Microsoft.VSTS.Common.ClosedBy`:

```sql
SELECT [System.Id], [System.WorkItemType], [Microsoft.VSTS.Common.ClosedBy]
FROM WorkItems
WHERE [System.TeamProject] = '<Project>'
  AND [System.AreaPath] = '<Project>\<Area>'
  AND [System.State] = 'Closed'
ORDER BY [Microsoft.VSTS.Common.ClosedBy]
```

Why three different "who" fields exist, and which to use:

| Field | Meaning |
|---|---|
| `ClosedBy` | who moved it to Closed — **this answers "who closes tickets"** |
| `ResolvedBy` | usually the **developer** who fixed it |
| `AssignedTo` | the **current** owner (may still be open) |

In Beacon: the **By member** table's *Closed* column is `ClosedBy`. Set the member role
selector to **Closed by** to filter to specific closers.

---

## 3. Defect vs Bug

They are different work-item types with different origins — Beacon keeps them distinct rather
than merging them:

| | Origin | Area path | Linkage |
|---|---|---|---|
| **Defect** | Found in **production by live customers** | `<Project>\<Support area>` | standalone |
| **Bug** | Found in **QA / Staging** while testing a story | `<Project>\<Dev team area>` | linked to a User Story |


```sql
SELECT [System.Id], [System.Title], [System.WorkItemType], [System.AreaPath]
FROM WorkItems
WHERE [System.TeamProject] = '<Project>'
  AND [System.AreaPath] = '<Project>\<Area>'
  AND [System.WorkItemType] = 'Defect'
ORDER BY [System.CreatedDate] DESC
```

In Beacon: the **Type** toggle (Defect / Support / Both) plus the **Also include** checkboxes
for Bug / User Story. Which types count as "Defect" vs "Support" is configurable in Settings.

---

## 4. Open tickets

```sql
SELECT [System.Id], [System.Title], [System.WorkItemType], [System.State], [System.AssignedTo]
FROM WorkItems
WHERE [System.TeamProject] = '<Project>'
  AND [System.AreaPath] = '<Project>\<Area>'
  AND [System.State] NOT IN ('Closed', 'Removed')
ORDER BY [System.CreatedDate] DESC
```

Note that Defect and Bug use different state machines (Defect: New → Committed → Resolved →
Closed; Bug/Support: New → Active → Closed), so "open" is defined by the **state mapping** in
Settings, not by a single state name. States like `Committed`, `Resolved`, `On Hold`, `Ready`,
`Invalid`, and `Parked` all count as open by default.

**To save this as a shared ADO query:** open Azure DevOps → **Boards → Queries → New query**,
switch to the editor, paste the WIQL (or rebuild it with the field pickers), then **Save as** →
give it a name and a shared folder.

In Beacon: set **State = Open**.

---

## 5. How to run themes / feature areas

Beacon assigns each ticket a **feature area** deterministically at load time, using the
tag + title-keyword rules in Settings (e.g. tag `messenger` or a title containing "conversation"
→ *Messenger & Conversations*). Tickets that match nothing are **Unclassified** — shown as a
real row so the gap is visible, not hidden.

- **Adjust the rules:** Settings → **Feature areas**. Each area has comma-separated tags and
  title keywords. Changes apply on the next refresh.
- **AI narrative themes:** enable AI in Settings, choose a provider — a **Claude API key** or
  the **local Claude CLI** (no key; uses the signed-in `claude` install on this machine) — then
  click **Run AI analysis** on the dashboard. It produces an executive summary, narrative themes
  (with clickable ticket IDs), and risks & wins over the **currently filtered** set. Each model
  option shows its max output, and models with more than one context window (e.g. Sonnet's
  200K / 1M) add a selector. In **Local Claude CLI** mode a **Reasoning effort** control
  (low / medium / high / xhigh / max) is passed to the CLI's `--effort` flag. Without a provider
  configured, the same section shows a deterministic summary instead — it never blocks the
  dashboard.
