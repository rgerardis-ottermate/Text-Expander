# Report Template

Use this exact structure when compiling the final report in Phase 6. Read the validated findings from `./reviews/.workspace/phase-5-validated-findings.md` and the recon summary from `./reviews/.workspace/recon-summary.md`, then merge into this template.

The validated findings file has already been deduplicated and impact-checked in Phase 5 — use it as the single source of truth. Do not re-read the raw phase-2/3/4 files.

---

```markdown
# Code Review Report — [Project Name]

**Date:** [YYYY-MM-DD]
**Reviewer:** Claude Code (Automated Multi-Pass Review)
**Previous Report:** [filename or "None — initial review"]
**Scope:** [Full review / scoped phases listed]

---

## Executive Summary

- **Critical:** [count]
- **High:** [count]
- **Medium:** [count]
- **Low:** [count]
- **Total Findings:** [count]
- **Recurring (unfixed from previous review):** [count or N/A]
- **Resolved Since Last Review:** [count or N/A]
- **New Findings (not in previous review):** [count or N/A]

## Codebase Summary

[Insert contents of recon-summary.md]

---

## Resolved Since Last Review

[Omit this section entirely if no previous report exists. Otherwise, compare previous finding IDs against current findings. Any previous finding ID not present in any phase output file is considered resolved.]

| # | Finding ID | Previous Finding | Status |
|---|-----------|-----------------|--------|
| 1 | SEC-003 | [title] | ✅ Resolved |
| 2 | DEBT-007 | [title] | ✅ Resolved |

---

## Prioritised Fix Order

**Ordering:** Dependency-aware phased sequence. Items within the same phase are independent and can be fixed in any order; items in later phases depend on earlier phases being complete. Within each phase, findings are ordered by severity (CRITICAL first) then effort (quick fixes first).

**Status column:** For manual tracking between sessions. Use: ⬜ Open · 🔧 In Progress · ✅ Resolved · ⏭️ Skipped.

[Copy the phase summary table from Phase 5 validated findings]

| Phase | Name | Rationale |
|-------|------|-----------|
| 1 | [Short Name] | [Why this phase first, what later phases depend on] |
| 2 | [Short Name] | [Rationale] |
| ... | ... | ... |

[Then the full findings table, ordered by phase → severity → effort]

| # | Phase | Finding ID | Finding | Severity | Effort | Category | Status |
|---|-------|-----------|---------|----------|--------|----------|--------|
| 1 | 1 | SEC-001 | [title] | CRITICAL | Quick fix | Security | ⬜ |
| 2 | 1 | SEC-002 | [title] | CRITICAL | Quick fix | Security | ⬜ |
| 3 | 2 | DEBT-020 | [title] | MEDIUM | Quick fix | Tech Debt | ⬜ |
| 4 | 3 | SEC-003 | [title] *(+SEC-008)* | HIGH | Moderate | Security | ⬜ |
| ... | ... | ... | ... | ... | ... | ... | ... |

Note: Merged findings show absorbed IDs in parentheses (e.g., `*(+SEC-008, DEBT-019)*`).

---

## CRITICAL Findings (Fix Immediately)

[Insert all CRITICAL findings from phase-5-validated-findings.md, preserving their format and IDs]

## HIGH Findings (Fix Before Next Release)

[Insert all HIGH findings]

## MEDIUM Findings (Plan to Fix Soon)

[Insert all MEDIUM findings]

## LOW Findings (Fix When Convenient)

[Insert all LOW findings]

---

## Machine-Readable Summary

[Append this JSON block at the end. It enables tooling, dashboards, and trend tracking across runs.]

```json
{
  "report_date": "YYYY-MM-DD",
  "previous_report": "filename or null",
  "scope": "full or list of phases",
  "findings": {
    "critical": 0,
    "high": 0,
    "medium": 0,
    "low": 0,
    "total": 0
  },
  "by_category": {
    "security": 0,
    "tech_debt": 0,
    "performance": 0
  },
  "history": {
    "recurring": 0,
    "resolved": 0,
    "new": 0
  },
  "top_risk_files": [
    {"file": "path/to/file", "finding_count": 0, "highest_severity": "CRITICAL"}
  ],
  "fix_impact": {
    "safe": 0,
    "caution": 0,
    "breaking_risk": 0
  },
  "finding_ids": ["SEC-001", "SEC-002", "DEBT-001", "PERF-001"],
  "merged_into": {
    "ABSORBED-ID": "PRIMARY-ID"
  }
}
```
```

---

## Compilation Checklist

Before writing the final report file, verify:

- [ ] Validated findings were read from `./reviews/.workspace/phase-5-validated-findings.md` (not the raw phase files)
- [ ] Findings are grouped by severity (CRITICAL → HIGH → MEDIUM → LOW) in the detailed sections, not by phase
- [ ] Every finding retains its ID (SEC-xxx, DEBT-xxx, PERF-xxx) — including consolidated findings which keep the primary ID
- [ ] The Prioritised Fix Order table includes every single finding, ordered by phase → severity → effort
- [ ] The phase summary table is included with phase names and rationale
- [ ] Every finding in the fix order table has a Status column (all initialised to ⬜)
- [ ] Merged findings show absorbed IDs in parentheses in the fix order table
- [ ] Every finding includes its Fix Impact rating (🟢 / 🟡 / 🔴) and fix notes where applicable
- [ ] Resolved findings (from previous report, no longer present) are listed in the Resolved table
- [ ] Recurring findings show escalated severity and occurrence count in their History field
- [ ] No duplicate findings remain (deduplication was done in Phase 5, but verify)
- [ ] The JSON summary accurately reflects the report contents including fix_impact counts
- [ ] The report is a complete standalone document — someone reading only this file should understand everything
