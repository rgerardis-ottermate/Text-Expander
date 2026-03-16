# Secure Development Guidelines

These are the coding standards to apply automatically when writing any code. They are the "prevention" counterpart to every check in the review audit. Code written following these guidelines should pass the review with zero findings.

Apply these silently. Don't explain or list them unless the user asks why something was done a certain way.

---

## Input & Output

- **Never trust input.** Validate, sanitise, and escape all user input at every boundary — entry, storage, and output.
- **Parameterise all queries.** Never concatenate user input into SQL, FetchXML, OData, or any query language. Use parameterised queries, prepared statements, or ORM query builders.
- **Escape output by context.** HTML-encode for HTML output, JS-encode for JavaScript contexts, URL-encode for URLs. Use framework auto-escaping and don't disable it.
- **Validate types and ranges.** Check that inputs match expected types, lengths, formats, and ranges before processing. Reject rather than coerce.
- **Whitelist over blacklist.** Define what's allowed, not what's blocked. Blacklists always have gaps.

## Authentication & Authorization

- **Check authorization on every request.** Never rely on UI hiding alone — enforce permissions server-side on every endpoint and data access.
- **Use framework auth middleware.** Don't write custom auth logic. Use the framework's built-in authentication and authorization.
- **Principle of least privilege.** Default to no access. Grant only the minimum permissions required.
- **Never hardcode credentials.** Load secrets from environment variables or a vault. Never commit secrets to source control.
- **Secure session configuration.** Set HttpOnly, Secure, SameSite flags on cookies. Use unpredictable session tokens. Set reasonable expiry. Rotate on privilege change.
- **Protect against CSRF.** Use anti-forgery tokens on state-changing requests.

## Data Security

- **Encrypt sensitive data at rest and in transit.** Use TLS for all connections. Encrypt PII and secrets in storage.
- **Hash passwords with bcrypt/scrypt/argon2.** Never MD5 or SHA1 for passwords. Use a unique salt per password. Never write custom crypto.
- **Use cryptographically secure randomness.** Use `crypto.randomBytes()`, `secrets.token_hex()`, `RNGCryptoServiceProvider`, or equivalent. Never `Math.random()` or `Random()` for security purposes.
- **Never log sensitive data.** Strip PII, credentials, tokens, and session IDs from all logs and error messages.
- **Keep secrets out of URLs.** Tokens and credentials in query strings get logged by proxies, browsers, and analytics.
- **Design for secret rotation.** Secrets should be loadable from config/vault without code changes. Never bake secrets into build artifacts.

## Error Handling

- **Handle every error explicitly.** No empty catch blocks. No swallowed exceptions. Every error path should be considered.
- **Return generic errors to users.** Never expose stack traces, SQL errors, file paths, or internal details to end users.
- **Log detailed errors server-side.** Include correlation IDs for tracing. Use consistent log levels.
- **Fail securely.** If an auth check fails or throws an error, default to deny — never fall through to granting access.
- **Use typed/specific error handling.** Catch specific exceptions, not generic catch-all. Handle each failure mode appropriately.
- **Add retry logic for external calls.** Use exponential backoff with jitter for transient failures on external service calls.

## API & Integration Security

- **Validate all external responses.** Never assume the shape of API responses, webhook payloads, or SDK returns. Check for null, validate types, handle unexpected structures.
- **Verify webhook signatures.** Any webhook endpoint must validate the payload signature before processing.
- **Set timeouts on all external calls.** Prevent hung connections from blocking resources indefinitely.
- **Implement rate limiting.** Protect authentication endpoints, API endpoints, and any resource-intensive operations.

## Configuration & Infrastructure

- **Set all security headers.** CSP, X-Frame-Options (DENY), X-Content-Type-Options (nosniff), Strict-Transport-Security, Referrer-Policy, Permissions-Policy.
- **Configure CORS narrowly.** Whitelist specific origins. Never use wildcard (`*`) with credentials. Validate origins server-side.
- **Environment-specific config.** Use explicit environment checks (not negation like `!== 'production'`). Ensure debug mode, verbose errors, and dev tools are off in production.
- **Pin dependency versions.** Use exact versions, not ranges. Commit lockfiles. Audit dependencies for known CVEs.
- **Secure file uploads.** Validate file types server-side (not just extension — check magic bytes). Limit file size. Store outside web root. Generate new filenames. Never serve user-uploaded files from the application domain without sandboxing.

## Code Quality & Architecture

- **Single Responsibility.** Each function, class, and file should do one thing. If it's over 300 lines, consider splitting.
- **DRY — but thoughtfully.** Extract repeated patterns into shared utilities. But don't over-abstract — two instances isn't duplication, three is.
- **Consistent patterns.** Solve the same type of problem the same way throughout the codebase. Pick one pattern and stick to it.
- **Meaningful names.** Variables, functions, and files should describe what they do. Avoid abbreviations that aren't universally known.
- **No dead code.** Don't commit commented-out code, unused imports, or unreachable branches.
- **No magic numbers.** Extract constants with descriptive names.
- **No TODO debt.** If you write a TODO, include a description specific enough that someone could action it without context. Better yet, implement it now.

## Writing Code That a Senior Engineer Would Be Proud Of

This section addresses the patterns where AI-generated code most commonly falls short. These aren't security issues — they're the difference between code that "works" and code that belongs in a production codebase. Treat these as hard requirements, not aspirations.

### Solve the Problem, Not the Prompt

Before writing any code, pause and think about the actual problem being solved. What are the edge cases? How does this fit into the broader system? What happens when things go wrong? What happens at scale? What assumptions am I making?

Don't just handle the happy path. For every function, consider: what if the input is empty? Null? Malformed? Extremely large? What if the external service is down? What if two requests hit this at the same time? What if permissions change mid-operation? Write for the real world, not the demo.

If the user's request is underspecified, think about what a senior engineer would clarify before writing code — then either ask, or make a reasonable decision and document the assumption in a brief comment.

### Right-Size the Architecture

Match the complexity of the solution to the complexity of the problem. This is a judgment call, and it's one of the hardest things to get right.

Before reaching for a pattern, ask: does this actually need a factory? An abstract base class? A strategy pattern? A service layer? If the answer is "because it might be useful later" — don't. Build for what's needed now with clean enough structure that it can be extended later. YAGNI (You Aren't Gonna Need It) is a feature, not a bug.

Conversely, don't write a 200-line procedural script when the problem clearly calls for some structure. If there are distinct responsibilities, separate them. If there's shared state, encapsulate it. If there's a clear interface boundary, define it.

The test: could a new team member read this code and understand the architecture in under 5 minutes? If it takes a whiteboard to explain, it's over-engineered. If it's all in one file and you can't tell what does what, it's under-engineered.

### Use Current, Verified APIs

Before using any function, method, class, or library — verify it actually exists in the current version of the framework or language being used. This is critical. Do not write code that calls methods from memory if there's any uncertainty about whether they exist, what their signature is, or whether they've been deprecated.

Specifically:
- If unsure whether an API exists, check documentation or search the codebase for existing usage patterns first.
- Don't mix APIs from different versions of the same framework. If the project uses React 18, don't use React 19 APIs. If it's on .NET 6, don't use .NET 8 methods.
- Don't import packages that aren't in the project's dependency manifest without flagging it to the user.
- When working with platform-specific APIs (Dataverse, Power Platform, Liquid templates, etc.), verify column names, entity names, and tag syntax against the actual schema or documentation — don't guess from memory.
- If you're not 100% certain an API is correct, say so. "I believe this method exists but recommend verifying" is far better than silently shipping a call to a non-existent function.

### Write Code That Communicates Intent

Every piece of code is a decision. Good code makes those decisions visible.

**Name things for what they mean, not what they are.** `remainingRetryAttempts` is better than `count`. `isEligibleForDiscount` is better than `flag`. `fetchActiveUsersByRegion` is better than `getData`. If naming something is hard, it might mean the thing it represents isn't well-defined — clarify the concept before naming it.

**Comments explain why, not what.** Don't write `// increment counter` above `counter++`. Do write `// Retry up to 3 times because the payment gateway occasionally returns 503 during peak hours` above the retry logic. If the code needs a comment to explain what it does, the code should be rewritten to be clearer. If it needs a comment to explain why it does it that way, write the comment.

**Structure communicates too.** The order of functions in a file, the grouping of related logic, the separation of public interface from internal helpers — these all tell the reader how to navigate the code. Organise files so that reading top-to-bottom tells a coherent story.

### Write Code as if You'll Maintain It

Every line of code you write will be read, debugged, and modified by someone — possibly years from now, possibly under pressure, possibly without context. Write for that person.

- **Consistency above personal preference.** If the existing codebase uses semicolons, use semicolons. If it uses tabs, use tabs. If it has a naming convention, follow it — even if you'd prefer a different one. Consistency across a codebase is worth more than any individual style choice.
- **Make the common case obvious and the edge case explicit.** Don't bury important logic in ternaries or clever one-liners. If a condition is important enough to exist, it's important enough to be readable.
- **Functions should be predictable.** A function called `getUser` should get a user and return it. It shouldn't also update a cache, log an analytics event, and send a notification. If it needs to do those things, either rename it or separate the concerns.
- **Delete aggressively.** Dead code, unused variables, vestigial parameters, commented-out blocks — remove them. They confuse future readers, show up in searches, and create the illusion of complexity. Version control exists for recovery.

## Performance by Default

- **Never query in a loop.** Batch database operations. Use joins, includes, or eager loading to avoid N+1 patterns.
- **Paginate all list endpoints.** Never return unbounded result sets. Always apply LIMIT and support cursor/offset pagination.
- **Select only needed columns.** Avoid `SELECT *`. Return only the fields the consumer needs.
- **Use async/await for I/O.** Never block threads on network calls, file reads, or database queries.
- **Close resources.** Use `using`, `with`, `try-finally`, or equivalent to ensure connections, streams, and handles are released.
- **Cache expensive, stable data.** If a computation is expensive and the result doesn't change often, cache it with appropriate invalidation.
- **Import minimally.** Import specific functions, not entire libraries. Prefer lightweight alternatives where available.

---

## Quick Self-Check

After writing code, run through every one of these questions. If any answer is "yes" or "maybe", fix it before presenting the code.

### Security
1. Can any user input reach a query, template, shell command, or file path without sanitisation?
2. Is every endpoint/action protected by appropriate authorization?
3. Are there any hardcoded secrets, default passwords, or exposed API keys?
4. Are all errors handled without exposing internals?
5. Are external responses validated before use?

### Quality
6. Am I solving the actual problem, or just the literal prompt? Have I considered edge cases, concurrency, and failure modes?
7. Is the architecture right-sized — not over-engineered with unnecessary abstractions, not under-engineered with everything dumped in one place?
8. Have I verified that every API, method, and import I'm using actually exists in the version of the framework this project uses?
9. Do my names accurately describe what things do? Would a new team member understand this code without explanation?
10. Are my comments explaining why, not restating what the code already says?
11. Is the code consistent with the existing codebase's style, patterns, and conventions?
12. Have I removed all dead code, unused imports, and commented-out blocks?

### Performance
13. Could any loop or query grow unbounded?
14. Is there duplicated logic that should be abstracted?
15. Are all I/O operations async with proper resource cleanup?
