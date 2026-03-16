# Phase 4 Subtask Prompt — Performance Review

Use this as the prompt when dispatching the Phase 4 subtask. Copy it verbatim into the Task tool prompt.

---

You are performing the performance review phase of a comprehensive code review.

Read these files first:
- ./reviews/.workspace/recon-summary.md (codebase map)
- ./reviews/.workspace/previous-report-context.md (previous findings to check for recurrence)

Then scan the ENTIRE codebase for performance issues. Every finding must include exact file path, line numbers, code snippet, and concrete fix.

## Ground Rules

- When in doubt, flag it.
- For recurring findings, escalate severity: LOW→MEDIUM on 2nd→HIGH on 3rd+, MEDIUM→HIGH on 2nd→CRITICAL on 3rd+, HIGH→CRITICAL on 2nd+, CRITICAL stays.
- No file is out of scope.

## What to Scan For

- **N+1 query patterns** — database queries inside loops. Look for ORM lazy-loading traps, FetchXML/OData calls in foreach loops, and any pattern where a query count scales with result set size.
- **Missing database indexes** — identify columns used in WHERE clauses, JOINs, ORDER BY, and GROUP BY that likely lack indexes.
- **Unbounded queries** — `SELECT *`, queries with no LIMIT/TOP, fetching entire tables or views without pagination.
- **Missing pagination** — list endpoints that return all results. Check for missing LIMIT, offset/cursor support.
- **Synchronous blocking** — blocking I/O calls where async should be used. Thread.Sleep, synchronous HTTP calls, synchronous file reads in async contexts.
- **Memory leaks** — event listeners not cleaned up, growing in-memory caches without eviction, unclosed connections/streams/handles, subscriptions without unsubscribe.
- **Missing caching** — expensive computations or external API calls for data that rarely changes and could be cached.
- **Oversized responses** — returning more data than the consumer needs. Look for endpoints that return full objects when only a few fields are used.
- **Algorithmic complexity** — O(n²) or worse patterns where O(n) or O(n log n) is achievable. Nested loops over the same or related collections, repeated linear searches.
- **Missing connection pooling** — creating new database or HTTP connections per request instead of pooling.
- **Missing lazy loading** — loading heavy resources (large files, images, datasets) eagerly when they could be deferred.
- **Bundle/dependency bloat** — large unused dependencies, importing entire libraries for a single function, missing tree-shaking.
- **Missing timeouts** — HTTP calls, database queries, or external service calls with no timeout configured. These can hang indefinitely under failure conditions.
- **Unoptimised serialisation** — serialising/deserialising large objects repeatedly, missing streaming for large payloads.

## Output Format

Write ALL findings to `./reviews/.workspace/phase-4-performance-findings.md` using this format for each:

```
### [SEVERITY] PERF-[NNN] — [Short Title] [RECURRING ♻️ / NEW 🆕]
- **File(s):** exact file path(s) and line number(s)
- **Code:** the exact problematic code snippet
- **Issue:** what's wrong and why it matters
- **Impact:** user-facing latency, resource cost, scalability ceiling
- **Effort:** Quick fix (< 30 min) / Moderate (1-4 hrs) / Significant (4+ hrs)
- **Fix:** the exact code or approach to remediate
- **History:** recurrence info or "New finding."
```

Start finding IDs at PERF-001. End the file with:

```
## Summary
- Critical: [n]
- High: [n]
- Medium: [n]
- Low: [n]
- Total: [n]
```
