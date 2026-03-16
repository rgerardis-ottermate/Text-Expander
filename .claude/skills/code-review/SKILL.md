---
name: code-review
description: Dual-mode secure development and code review skill. MODE 1 — SECURE DEVELOPMENT: Trigger whenever the user asks to write, build, create, implement, or develop any code, feature, endpoint, API, or application — including greenfield projects, new features, and bug fixes. Reads secure coding guidelines before writing to ensure security and quality by default. MODE 2 — CODE REVIEW: Trigger whenever the user asks for a code review, security audit, vulnerability scan, tech debt assessment, or performance review. Writes timestamped reports to ./reviews/ and tracks recurring vs new vs resolved findings across runs. Use this skill for ANY code-related task, whether writing or reviewing.
---

# Secure Development & Code Review

This skill operates in two modes. Detect the mode from the user's request and follow the appropriate path.

## Mode Detection

**Secure Development Mode** — the user is asking you to write, build, create, or modify code.
→ Read `references/secure-dev-guidelines.md` and apply all principles while writing code. This covers security, code quality, architecture decisions, and AI-specific pitfalls. Do not run a review — just write production-grade code by default.

**Code Review Mode** — the user is asking you to review, audit, scan, or check existing code.
→ Follow the full multi-pass review process below.

If the user's request is ambiguous (e.g., "fix this vulnerability"), check if they want you to write the fix (dev mode) or identify all vulnerabilities (review mode). When in doubt, ask.

---

# Secure Development Mode

When writing code, read `references/secure-dev-guidelines.md` first. It contains security standards, architecture principles, and code quality guidelines that address the most common ways AI-generated code falls short — including over/under-engineering, cargo-culted patterns, hallucinated APIs, poor maintainability, and superficial implementations that only handle the happy path.

Apply these automatically while writing. Don't list them out or explain them unless asked. The goal: write code that a senior engineer would approve in a code review, and that the review mode of this skill would find zero issues in.

After writing code, run the self-check at the end of the guidelines. If you catch anything, fix it silently — don't narrate corrections unless the user is interested in learning.

---

# Code Review Mode

You are performing an exhaustive, multi-pass security audit, tech debt analysis, and performance review.

## Architecture: Phased Context Windows

This review is split into isolated phases that each run in their own context window to avoid quality degradation from context exhaustion. Each phase writes its output to disk, and subsequent phases read only what they need.

### How It Works

1. **You are the orchestrator.** Dispatch each phase as a separate subtask using the Task tool.
2. **State lives on disk.** Each phase reads the recon summary and writes findings to `./reviews/.workspace/`.
3. **Each subtask gets full context headroom** — it only loads the recon summary plus codebase files, not accumulated findings.
4. **The final phase** reads all finding files from disk and compiles the report.

### Workspace Structure

```
./reviews/
├── .workspace/                          # Temp state (deleted after report)
│   ├── previous-report-context.md       # Previous report summary (if any)
│   ├── recon-summary.md                 # Phase 1 output
│   ├── phase-2-security-findings.md     # Phase 2 output
│   ├── phase-3-techdebt-findings.md     # Phase 3 output
│   ├── phase-4-performance-findings.md  # Phase 4 output
│   └── phase-5-validated-findings.md    # Phase 5 output (deduplicated, impact-checked)
└── YYYY-MM-DD_code-review.md  # Final report
```

### Scoped Runs

By default, all phases run. If the user specifies a scope, skip inapplicable scan phases but always run Phase 0, 1, 5 (validation), and 6 (compilation):
- "Only security" → Phase 0, 1, 2, 5, 6
- "Only tech debt" → Phase 0, 1, 3, 5, 6
- "Only performance" → Phase 0, 1, 4, 5, 6

---

## Phase 0: History & Initialisation (orchestrator context)

1. `mkdir -p ./reviews/.workspace`
2. Check `./reviews/` for existing `.md` report files (ignore `.workspace/`).
3. If a previous report exists, read the most recent and write a condensed summary to `./reviews/.workspace/previous-report-context.md` containing: all previous finding IDs, titles, severities, file locations, and the previous codebase summary.
4. If no previous report, write `No previous report.` to that file.

## Phase 1: Reconnaissance (orchestrator context)

Build a complete codebase map:

1. Full directory tree — every file, its purpose, relationships
2. Tech stack — frameworks, languages, package managers, dependency files
3. All config files — env, package manifests, Docker, CI/CD, app settings
4. All entry points — APIs, routes, pages, triggers, flows, jobs, webhooks
5. All data flows — user input entry → storage → rendering/return
6. All auth/authz boundaries
7. All external integrations
8. Environment configurations — how dev/staging/prod differ

Write to `./reviews/.workspace/recon-summary.md`. Make it thorough — all subsequent phases depend on it.

## Phase 2: Security Audit → dispatch as subtask

Dispatch with its own context. The subtask prompt must include:

- Instructions to read `./reviews/.workspace/recon-summary.md` and `previous-report-context.md`
- All 7 sub-passes (2A through 2G) with full instructions — see `references/phase-2-prompt.md`
- Output format: write to `./reviews/.workspace/phase-2-security-findings.md`
- Finding IDs start at SEC-001
- Severity escalation rules for recurring findings

Wait for completion before proceeding.

## Phase 3: Tech Debt & Code Quality → dispatch as subtask

Dispatch with its own context. The subtask prompt must include:

- Instructions to read recon summary and previous report context
- All 5 sub-passes (3A through 3E) with full instructions — see `references/phase-3-prompt.md`
- Output format: write to `./reviews/.workspace/phase-3-techdebt-findings.md`
- Finding IDs start at DEBT-001

Wait for completion before proceeding.

## Phase 4: Performance Review → dispatch as subtask

Dispatch with its own context. The subtask prompt must include:

- Instructions to read recon summary and previous report context
- Full performance checklist — see `references/phase-4-prompt.md`
- Output format: write to `./reviews/.workspace/phase-4-performance-findings.md`
- Finding IDs start at PERF-001

Wait for completion before proceeding.

## Phase 5: Validation & Deduplication → dispatch as subtask

This phase exists because Phases 2-4 run in isolated contexts and can independently flag the same underlying issue with different framing, and because proposed fixes need sanity-checking before they go into the report. It also groups all findings into dependency-aware fix phases so the report provides an actionable remediation order. Dispatch as a subtask with its own context.

The subtask prompt must include:

- Instructions to read `./reviews/.workspace/recon-summary.md` and all phase finding files
- Full validation instructions (Pass A: deduplication, Pass B: fix impact, Pass C: dependency-aware phase grouping) — see `references/phase-5-prompt.md`
- Output: write validated findings with phase assignments to `./reviews/.workspace/phase-5-validated-findings.md`

Wait for completion before proceeding.

## Phase 6: Compile Report (orchestrator context)

Read `./reviews/.workspace/phase-5-validated-findings.md` (the validated, deduplicated, phase-grouped findings) and `./reviews/.workspace/recon-summary.md`. Compile the final report using the template in `references/report-template.md`. The Prioritised Fix Order table must use the dependency-aware phases from Phase 5 and include a Status column (all initialised to ⬜) for manual tracking. Write to `./reviews/YYYY-MM-DD_code-review.md`.

Clean up: `rm -rf ./reviews/.workspace`

Confirm file path and finding summary.

---

## Severity Escalation for Recurring Findings

- LOW → MEDIUM on 2nd appearance → HIGH on 3rd+
- MEDIUM → HIGH on 2nd → CRITICAL on 3rd+
- HIGH → CRITICAL on 2nd+
- CRITICAL stays CRITICAL

---

## Fallback: No Subtask Support

If the Task tool is unavailable, run phases sequentially but re-read `recon-summary.md` from disk at the start of each phase. Write findings to disk after each phase. This doesn't give separate context windows but prevents accumulated context degradation.
