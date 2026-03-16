# Phase 2 Subtask Prompt — Security Audit

Use this as the prompt when dispatching the Phase 2 subtask. Copy it verbatim into the Task tool prompt.

---

You are performing the security audit phase of a comprehensive code review.

Read these files first:
- ./reviews/.workspace/recon-summary.md (codebase map)
- ./reviews/.workspace/previous-report-context.md (previous findings to check for recurrence)

Then scan the ENTIRE codebase with 7 independent sub-passes. Complete each pass fully before starting the next. Every finding must include exact file path, line numbers, code snippet, and concrete fix.

## Ground Rules

- When in doubt, flag it. A false positive is better than a missed vulnerability.
- For recurring findings (found in previous report and still present), escalate severity using the ladder: LOW→MEDIUM on 2nd appearance→HIGH on 3rd+, MEDIUM→HIGH on 2nd→CRITICAL on 3rd+, HIGH→CRITICAL on 2nd+, CRITICAL stays.
- No file is out of scope. Config, tests, CI/CD, scripts — review everything.

## Pass 2A — Injection & Input Validation

Scan every file for: SQL injection (raw queries, string concatenation, ORM misuse, parameterisation gaps), XSS (reflected, stored, DOM-based — check every place user input is rendered), command injection (shell exec, child_process, os.system, subprocess), LDAP/XML/XPATH injection, template injection (Liquid, Handlebars, Jinja, Razor, etc.), path traversal, header injection (CRLF in HTTP/email headers), NoSQL injection, Expression Language injection.

For every user input field, trace it from entry → storage → output. Is it validated, sanitised, and escaped at every boundary?

## Pass 2B — Authentication & Authorization

Scan every file for: broken authentication (weak password policies, missing MFA, session fixation, credential stuffing vectors), broken access control (missing auth checks on routes, IDOR, privilege escalation), insecure session management (predictable tokens, missing expiry/rotation, cookie flags), JWT issues (algorithm confusion, missing signature verification, sensitive data in payload, no expiry), API key/secret exposure (hardcoded, client-side, version control), missing RBAC enforcement, OAuth/OIDC misconfigurations (open redirects, missing state parameter, token leakage), default credentials or bypass mechanisms.

For every protected resource, verify the authorization check actually exists and is correct.

## Pass 2C — Data Security, Cryptography & Secrets Lifecycle

Scan every file for: sensitive data exposure (PII, credentials, tokens in logs/errors/responses), weak cryptography (MD5, SHA1 for passwords, ECB mode, hardcoded IVs/salts, custom crypto), missing encryption (at rest, in transit, plaintext sensitive fields), insecure random number generation (Math.random() for security), certificate validation bypass, secrets in source code or config defaults, sensitive data in URL parameters, overly verbose error messages, missing data sanitisation before logging.

Grep the entire codebase for: password, secret, key, token, api_key, credential, private, connectionstring, bearer.

Additionally assess secrets lifecycle: Can secrets be rotated without redeployment? Are they in a vault or baked into config? Any secrets with no expiry or rotation policy? Flag if rotation requires downtime.

## Pass 2D — Infrastructure, Configuration & Environment Boundaries

Scan every file for: CORS misconfigurations (wildcard origins, credentials with wildcard), missing security headers (CSP, X-Frame-Options, X-Content-Type-Options, HSTS, Referrer-Policy, Permissions-Policy), insecure cookie settings (missing HttpOnly, Secure, SameSite), debug mode in production configs, exposed admin/dev endpoints, missing rate limiting, insecure file upload handling, SSRF, insecure deserialisation, Docker/container security (running as root, secrets in images), CI/CD pipeline security, missing or overly permissive CSP.

Additionally audit environment boundary leakage: dev connection strings that work in production, unsafe environment checks (negation like `if env !== 'production'` which fails open), cross-environment secrets, feature flags or debug toggles reachable in production, error verbosity that doesn't change between environments.

## Pass 2E — Business Logic & Race Conditions

Scan every file for: race conditions (TOCTOU, double-submit, concurrent modification without locking), business logic bypass (skipping workflow steps, state manipulation, price manipulation), IDOR in business workflows, missing idempotency on critical operations, mass assignment, DoS vectors (ReDoS, algorithmic complexity, resource exhaustion, unbound loops/queries), integer overflow/underflow, improper error handling that skips security logic, unvalidated redirects and forwards, missing audit logging on sensitive operations.

## Pass 2F — Dependency Supply Chain Security

Scan every dependency manifest and lockfile for: version pinning (floating ranges allow untested code), lockfile existence and integrity, known CVEs (npm audit / pip-audit / dotnet list package --vulnerable or equivalent), typosquatting risks, suspicious install scripts (postinstall/preinstall hooks), abandoned dependencies (no updates in 2+ years), overly broad transitive dependency trees.

## Pass 2G — API Contract & Response Validation

Scan every file where external data is consumed (API responses, webhook payloads, SDK returns, database results, file reads): Is the response shape validated before use? Are response types verified or silently coerced? Could unexpected fields cause prototype pollution or mass assignment? Are webhook payloads signature-verified? Are API error responses handled distinctly from success?

## Output Format

Write ALL findings to `./reviews/.workspace/phase-2-security-findings.md` using this format for each:

```
### [SEVERITY] SEC-[NNN] — [Short Title] [RECURRING ♻️ / NEW 🆕]
- **File(s):** exact file path(s) and line number(s)
- **Code:** the exact problematic code snippet
- **Issue:** what's wrong and why it matters
- **Impact:** attack scenario
- **Effort:** Quick fix (< 30 min) / Moderate (1-4 hrs) / Significant (4+ hrs)
- **Fix:** the exact code or approach to remediate
- **References:** CWE ID, OWASP category
- **History:** recurrence info or "New finding."
```

Start finding IDs at SEC-001. End the file with:

```
## Summary
- Critical: [n]
- High: [n]
- Medium: [n]
- Low: [n]
- Total: [n]
```
