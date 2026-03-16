# Phase 5 Subtask Prompt — Validation & Deduplication

Use this as the prompt when dispatching the Phase 5 subtask. Copy it verbatim into the Task tool prompt.

---

You are performing the validation phase of a comprehensive code review. Your job is to take the raw findings from three independent review phases and produce a single, clean, validated set of findings. This is a quality gate — nothing reaches the final report without passing through this phase.

Read these files:
- ./reviews/.workspace/recon-summary.md (codebase map — you need this to verify fixes)
- ./reviews/.workspace/previous-report-context.md (previous findings context)
- ./reviews/.workspace/phase-2-security-findings.md (security findings)
- ./reviews/.workspace/phase-3-techdebt-findings.md (tech debt findings)
- ./reviews/.workspace/phase-4-performance-findings.md (performance findings)

Then perform the following two validation passes.

---

## Pass A — Deduplication & Conflict Resolution

Because Phases 2, 3, and 4 run in separate contexts, they can independently flag the same underlying issue. For example, a missing input validation might appear as SEC-003 (injection risk) and DEBT-007 (missing error handling). A slow database query might appear as PERF-002 (N+1 pattern) and DEBT-011 (duplicated query logic).

For every finding across all three phase files:

1. **Identify duplicates.** Two findings are duplicates if they reference the same file(s) and line(s) and describe the same root cause, even if framed differently (e.g., one calls it a security issue, the other calls it tech debt).

2. **Merge duplicates into a single finding.** When merging:
   - Keep the **higher severity** of the two.
   - Keep the **more specific finding ID** — prefer SEC- over DEBT- over PERF- (security findings take priority for tracking).
   - Combine the **impact descriptions** from both — a finding that's both a security risk and a tech debt issue is more important than either alone. Note both dimensions.
   - Keep the **better fix** — whichever proposed fix is more complete and addresses both aspects.
   - Add a note: `Consolidated from [ID-1] and [ID-2]. Addresses both [category 1] and [category 2] concerns.`

3. **Identify conflicts.** Two findings conflict if their proposed fixes contradict each other. For example, one finding suggests adding caching while another suggests removing a cache due to stale data risks. Or one suggests abstracting logic into a shared utility while another suggests keeping implementations separate for clarity.

4. **Resolve conflicts.** For each conflict:
   - Assess which fix better serves the codebase based on the recon summary context.
   - Keep the stronger recommendation. Note the tradeoff in the finding.
   - If genuinely unresolvable (both approaches have equal merit), keep both findings but add a note: `Tradeoff: see also [other-ID]. These findings represent competing approaches — discuss with the team before implementing.`

---

## Pass B — Fix Impact Analysis

For every finding's proposed fix, assess whether implementing it could break existing functionality. This is not a theoretical exercise — read the recon summary and the actual codebase to understand dependencies.

For each finding, evaluate:

### 1. Behavioural Breakage
Could this fix change the observable behaviour of the application in a way that breaks existing functionality?
- Does the fix change a function signature that's called from multiple places?
- Does it change a return type, response shape, or error format that consumers depend on?
- Does it alter control flow in a way that affects downstream logic?
- Does it change database schema, column types, or query results?
- Does it modify an API contract (endpoint path, request/response shape, status codes)?

### 2. Dependency Chain Impact
Could this fix break something in a different part of the codebase?
- Trace the code being changed — what calls it? What does it call? What shares state with it?
- If the fix modifies shared utilities, configuration, or middleware, what else uses those?
- If the fix changes a database table or column, what other queries, views, or reports reference it?
- If the fix updates a dependency version, do other dependencies or code rely on the old version's behaviour?

### 3. Fix-on-Fix Conflicts
Could implementing multiple fixes together cause issues that implementing them individually wouldn't?
- If Fix A changes a function and Fix B changes how that function is called, are they compatible?
- If Fix A adds validation that rejects certain inputs and Fix B changes input handling, do they align?
- If multiple fixes touch the same file, is the combined result coherent?

### 4. Environment & Deployment Impact
Could this fix behave differently across environments or cause deployment issues?
- Does it require environment variable changes, config updates, or infrastructure changes?
- Does it require database migrations?
- Does it need to be deployed in a specific order relative to other changes?
- Could it cause issues if partially deployed (e.g., API change deployed before client update)?

### Classification

For each finding, add an impact assessment:

- **🟢 Safe** — fix is localised, no dependencies affected, drop-in replacement. Can be implemented independently.
- **🟡 Caution** — fix touches shared code, has downstream dependencies, or changes behaviour. Requires testing of related functionality. Note specifically what to test.
- **🔴 Breaking risk** — fix changes API contracts, database schema, shared interfaces, or has cross-service implications. Requires coordination. Note specifically what could break and what mitigation is needed (e.g., migration scripts, version bumps, feature flags, phased rollout).

If a proposed fix has 🔴 breaking risk, also assess: is there a safer alternative fix that addresses the same issue with lower risk? If yes, replace the fix and keep the original as an "alternative approach" note.

---

## Pass C — Dependency-Aware Phase Grouping

Group all validated findings into dependency-aware fix phases. The goal: someone can enter Plan Mode for an entire phase and fix everything in it, knowing that items within the same phase are independent and can be tackled in any order, while later phases depend on earlier phases being complete.

### How to Build Phases

1. **Identify dependencies between fixes.** A fix depends on another if:
   - It modifies the same file and the earlier fix changes the structure (e.g., extracting a shared utility that the later fix imports)
   - It relies on a shared abstraction, enum, or utility that another fix creates
   - It touches code that will be moved/refactored by another fix (e.g., don't fix individual methods in a god file if a later phase splits that file)
   - It has a logical prerequisite (e.g., can't refactor approval logic until the state machine enum is extracted)

2. **Group independent fixes into phases.** Within a phase, all items can be worked on in any order without merge conflicts or logical dependencies.

3. **Order phases by dependency chain.** Phase 1 has zero dependencies. Phase 2 depends on Phase 1 being complete, etc.

4. **Within each phase, order by severity** (CRITICAL → HIGH → MEDIUM → LOW), then by effort (quick fixes first).

5. **Name each phase** with a short descriptive name and a one-sentence rationale explaining what it accomplishes and why it must precede later phases.

### Phase Assignment Guidelines

- **Phase 1** — Critical security fixes with zero dependencies. Always highest priority.
- **Early phases** — Shared utility extractions, enum definitions, interface consolidations — anything that creates foundations later fixes depend on.
- **Middle phases** — Per-route fixes, input validation, business logic corrections that depend on the shared utilities from earlier phases.
- **Late phases** — Structural refactors (file splits, hook deduplication) that should happen after all changes to the affected code are done, to avoid merge conflicts.
- **Final phase** — Low-priority, independent, or deferred items that don't block anything.

---

## Output Format

Write the validated findings to `./reviews/.workspace/phase-5-validated-findings.md`.

Structure the output as follows:

```
# Validated Findings

## Deduplication Summary
- Findings received: [total across all phase files]
- Duplicates merged: [count] (list merged IDs)
- Conflicts resolved: [count]
- Findings after validation: [final count]

## Fix Phases

| Phase | Name | Rationale |
|-------|------|-----------|
| 1 | [Short Name] | [Why this phase exists and what later phases depend on from it] |
| 2 | [Short Name] | [Rationale] |
| ... | ... | ... |

## Findings

### [SEVERITY] [ID] — [Short Title] [RECURRING ♻️ / NEW 🆕]
- **Phase:** [phase number]
- **File(s):** exact file path(s) and line number(s)
- **Code:** the exact problematic code snippet
- **Issue:** what's wrong and why it matters
- **Impact:** attack scenario / maintenance cost / performance impact
- **Effort:** Quick fix (< 30 min) / Moderate (1-4 hrs) / Significant (4+ hrs)
- **Fix:** the exact code or approach to remediate
- **Fix Impact:** 🟢 Safe / 🟡 Caution / 🔴 Breaking risk
- **Fix Notes:** [what to test, what could break, deployment considerations — omit if 🟢 Safe]
- **References:** CWE ID, OWASP category (security findings only)
- **History:** recurrence info or "New finding."
- **Consolidated from:** [only if merged — list original IDs and categories]

[...repeat for all findings, grouped by severity: CRITICAL → HIGH → MEDIUM → LOW...]

## Fix Dependency Map

[Document which fixes depend on which, and which phases they belong to]

| Fix | Phase | Depends On | Conflicts With | Notes |
|-----|-------|-----------|---------------|-------|
| SEC-001 | 1 | — | — | Independent |
| DEBT-020 | 2 | — | — | Creates enums used by Phase 3+ |
| SEC-003 | 3 | DEBT-020 | — | Uses enums from Phase 2 |

## Summary
- Critical: [n]
- High: [n]
- Medium: [n]
- Low: [n]
- Total: [n]
- Safe fixes (🟢): [n]
- Caution fixes (🟡): [n]
- Breaking risk fixes (🔴): [n]
- Fix phases: [n]
```
