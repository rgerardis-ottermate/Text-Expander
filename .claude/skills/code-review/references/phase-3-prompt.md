# Phase 3 Subtask Prompt — Tech Debt & Code Quality

Use this as the prompt when dispatching the Phase 3 subtask. Copy it verbatim into the Task tool prompt.

---

You are performing the tech debt and code quality phase of a comprehensive code review.

Read these files first:
- ./reviews/.workspace/recon-summary.md (codebase map)
- ./reviews/.workspace/previous-report-context.md (previous findings to check for recurrence)

Then scan the ENTIRE codebase with 5 independent sub-passes. Complete each pass fully before starting the next. Every finding must include exact file path, line numbers, code snippet, and concrete fix.

## Ground Rules

- When in doubt, flag it. A false positive is better than a missed issue.
- For recurring findings, escalate severity: LOW→MEDIUM on 2nd→HIGH on 3rd+, MEDIUM→HIGH on 2nd→CRITICAL on 3rd+, HIGH→CRITICAL on 2nd+, CRITICAL stays.
- No file is out of scope.

## Pass 3A — Duplicated Logic & DRY Violations

Scan for: copy-pasted code blocks across files, repeated patterns that should be shared utilities (API call patterns, validation logic, error handling), similar-but-slightly-different implementations of the same concept (these diverge over time and cause bugs), duplicated constants or magic numbers, repeated inline queries/filters that should be named helpers.

For each finding, identify exactly which files/lines are duplicated and propose a specific refactored abstraction.

## Pass 3B — Poor Abstractions & Architecture Smells

Scan for: god files/classes (>300 lines is a smell, >500 is a problem), leaky abstractions, wrong level of abstraction (business logic in UI, data access in controllers), tight coupling, missing abstractions (raw implementation repeated instead of wrapped), over-abstraction (unnecessary indirection), inconsistent patterns (same problem solved differently across codebase), circular dependencies, mixed concerns (business logic + data access + presentation + side effects in one place).

## Pass 3C — Error Handling, Logging & Observability

Scan for: swallowed exceptions (empty catch blocks), generic catch-all handlers with no specific handling, missing error handling on async operations or API calls, inconsistent error response formats, missing or inconsistent logging (no logs on critical paths, inconsistent levels, no correlation IDs), missing health checks, no retry logic on transient external failures, unhandled promise rejections, error messages exposing internals to end users.

## Pass 3D — Naming, Readability & Maintainability

Scan for: misleading names (variables/functions/files that don't match their purpose), inconsistent naming conventions, dead code (unreachable code, unused imports/variables, commented-out blocks, unused exports), every TODO/FIXME/HACK comment (catalogue each one), overly complex functions (>50 lines, >3 nesting levels, high cyclomatic complexity), missing comments on complex business logic, hardcoded values that should be configurable (URLs, timeouts, limits, feature flags), inconsistent file/folder structure.

## Pass 3E — AI-Generated Code Quality Issues

This pass specifically targets the patterns that AI-generated code commonly exhibits. Scan the entire codebase for:

- **Happy-path-only implementations** — functions that handle the success case but have no logic for empty inputs, null values, malformed data, concurrency, timeouts, or partial failures. Flag any function with external dependencies or user input that lacks explicit error/edge case handling.
- **Over-engineering** — unnecessary abstractions, factories wrapping factories, strategy patterns for single implementations, service layers with only one consumer, interface definitions with only one implementation. If a pattern adds indirection without adding flexibility that's actually used, flag it.
- **Under-engineering** — all logic in one file or function, no separation between data access and business logic, configuration mixed with implementation, no clear module boundaries in code that's complex enough to warrant them.
- **Cargo-culted patterns** — design patterns applied without justification, deprecated APIs or framework idioms from older versions, popular-but-bad practices copied from common examples (e.g., disabling SSL verification, catching and ignoring all exceptions, using var/any types everywhere).
- **Hallucinated or unverified APIs** — function calls, method signatures, class names, or imports that don't match the actual framework version in use. Check that every imported module exists in the dependency manifest and every method call matches the real API signature.
- **Superficial implementations** — code that solves the immediate requirement but ignores obvious adjacent concerns. For example: a pagination endpoint with no total count, a file upload with no cleanup on failure, a cache with no invalidation strategy, a retry mechanism with no backoff.
- **Comments that restate code** — comments like `// set the value`, `// loop through items`, `// return the result`. These add noise and zero information. Flag them as clutter. Separately flag complex logic that has no comment explaining why.
- **Inconsistency with existing codebase** — new code that uses different naming conventions, different error handling patterns, different file organisation, or different architectural approaches than the surrounding codebase. The new code should match the existing style, not introduce a parallel convention.

## Output Format

Write ALL findings to `./reviews/.workspace/phase-3-techdebt-findings.md` using this format for each:

```
### [SEVERITY] DEBT-[NNN] — [Short Title] [RECURRING ♻️ / NEW 🆕]
- **File(s):** exact file path(s) and line number(s)
- **Code:** the exact problematic code snippet
- **Issue:** what's wrong and why it matters
- **Impact:** maintenance cost, bug risk, developer friction
- **Effort:** Quick fix (< 30 min) / Moderate (1-4 hrs) / Significant (4+ hrs)
- **Fix:** the exact code or approach to remediate
- **History:** recurrence info or "New finding."
```

Start finding IDs at DEBT-001. End the file with:

```
## Summary
- Critical: [n]
- High: [n]
- Medium: [n]
- Low: [n]
- Total: [n]
```
