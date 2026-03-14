# Security Review Report — Milestones Text Expander

**Date:** 2026-03-14
**Reviewer:** Claude (automated security review)
**Scope:** Full codebase review of Electron text expander application

---

## Summary

| Severity | Count |
|----------|-------|
| CRITICAL | 0     |
| HIGH     | 3     |
| MEDIUM   | 5     |
| LOW      | 3     |
| INFO     | 2     |

---

## Findings

### HIGH-1: Missing Content-Security-Policy

**File:** `src/renderer/index.html`
**Severity:** HIGH

The renderer HTML has no Content-Security-Policy (CSP) meta tag. Without a CSP, the renderer is vulnerable to XSS attacks if any user-controlled content is rendered unsafely. An attacker who can influence expansion text could inject scripts.

**Recommendation:** Add a strict CSP meta tag:
```html
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'">
```

**Status:** FIXED

---

### HIGH-2: No Input Validation on IPC Handlers

**File:** `src/main/ipc-handlers.ts:20-22`
**Severity:** HIGH

All IPC handlers pass renderer-supplied data directly to store functions without any validation or sanitization:
- `shortcuts:create` — accepts arbitrary object as shortcut data
- `shortcuts:update` — accepts arbitrary partial data, can overwrite `id` and `createdAt`
- `settings:update` — accepts arbitrary settings, can set `maxNestingDepth` to `Infinity` or `undoHotkey` to arbitrary accelerator strings
- `categories:create/update` — no validation

A compromised renderer could inject malicious data into the store.

**Recommendation:** Add input validation for all IPC handlers. Validate types, allowlisted fields, and value ranges. Specifically:
- Allowlist fields that can be set on create/update (strip `id`, `createdAt`, `updatedAt`)
- Validate `maxNestingDepth` is a reasonable integer (1-20)
- Validate `undoHotkey` matches an expected accelerator pattern
- Validate `trigger` and `expansion` are strings within reasonable length bounds

**Status:** FIXED (added validation layer)

---

### HIGH-3: Renderer Sandbox Not Enabled

**File:** `src/main/index.ts:31-35`
**Severity:** HIGH

The BrowserWindow is created with `contextIsolation: true` and `nodeIntegration: false` (good), but `sandbox` is not explicitly enabled. While contextIsolation provides significant protection, enabling the sandbox adds defense-in-depth by restricting the renderer process's system access.

**Recommendation:** Add `sandbox: true` to webPreferences.

**Status:** FIXED

---

### MEDIUM-1: Unsanitized Clipboard Content Injection

**File:** `src/main/expansion-engine.ts:35-37`
**Severity:** MEDIUM

The `{{clipboard}}` placeholder injects clipboard content directly into expansions without any sanitization. If the clipboard contains unexpected content (e.g., very long text, control characters, or content from untrusted sources), it is inserted as-is.

**Recommendation:** Consider adding length limits and stripping control characters from clipboard content before injection.

**Status:** FIXED (added length limit and control character stripping)

---

### MEDIUM-2: Unencrypted Local Data Storage

**File:** `src/main/store.ts`
**Severity:** MEDIUM

`electron-store` saves all data as plaintext JSON in the user's app data directory. This includes:
- All shortcut triggers and expansions
- Expansion history (which may contain sensitive expanded text)
- Application settings

Any process or user with filesystem access can read this data.

**Recommendation:** Consider using `electron-store`'s built-in encryption option for sensitive data, or at minimum document this limitation. For the history store, consider whether storing full expanded text is necessary.

**Status:** NOT FIXED (architectural decision — documented for awareness)

---

### MEDIUM-3: Form Field Values Injected Without Validation

**File:** `src/main/index.ts:74-93`
**Severity:** MEDIUM

Form field values received from the renderer via `formField:response` IPC are substituted directly into expansion text without validation. There is no check that:
- `data.shortcutId` is a valid string
- `data.values` contains only expected field names
- `data.matchedTrigger` is reasonable

**Recommendation:** Validate that the shortcut exists, that field names match the shortcut's declared `formFields`, and that values are strings within reasonable length.

**Status:** FIXED (added validation)

---

### MEDIUM-4: Settings Can Override ID/Protected Fields

**File:** `src/main/store.ts:44`
**Severity:** MEDIUM

`updateShortcut` uses object spread (`{ ...shortcuts[index], ...data }`) which allows the caller to overwrite protected fields like `id` and `createdAt`. Similarly, `updateSettings` does a blind spread.

**Recommendation:** Strip protected fields before applying updates.

**Status:** FIXED (added field stripping in IPC validation layer)

---

### MEDIUM-5: Unvalidated Global Shortcut Registration

**File:** `src/main/index.ts:58`
**Severity:** MEDIUM

`globalShortcut.register()` is called with the `undoHotkey` value from settings. Since settings can be arbitrarily updated via IPC, a compromised renderer could register unexpected global shortcuts.

**Recommendation:** Validate the hotkey string against a pattern of expected Electron accelerator formats before registration.

**Status:** FIXED (added hotkey validation)

---

### LOW-1: Clipboard Race Condition

**File:** `src/main/text-replacer.ts:21-30`
**Severity:** LOW

During text replacement, the user's clipboard is temporarily overwritten with the expansion text, then restored after 200ms. If the user copies something during this window, their copied content will be lost. Also, another application reading the clipboard during this window would see the expansion text.

**Recommendation:** This is a known limitation of clipboard-based paste simulation. Consider documenting this behavior. The 200ms window is reasonably short.

**Status:** NOT FIXED (inherent to approach)

---

### LOW-2: Key Buffer in Memory

**File:** `src/main/keyboard-listener.ts:8`
**Severity:** LOW

The key buffer holds the last 100 typed characters in plaintext memory. While this is necessary for the app's function, it means recently typed text (potentially including passwords) is held in process memory.

**Recommendation:** Consider clearing the buffer more aggressively (e.g., after a timeout period of inactivity, or when the app detects password field focus if possible).

**Status:** NOT FIXED (inherent to approach — buffer is already bounded at 100 chars)

---

### LOW-3: Unused Dependency

**File:** `package.json`
**Severity:** LOW

`@nut-tree-fork/nut-js` was listed as a dependency but was never imported in any source file. It pulled in the entire `jimp` image processing library and `file-type`, which had known vulnerabilities (infinite loop in ASF parser).

**Recommendation:** Remove if not used.

**Status:** FIXED (confirmed unused via codebase grep; removed from dependencies)

---

### INFO-1: Global Keystroke Capture

**File:** `src/main/keyboard-listener.ts`
**Severity:** INFO

The application uses `uiohook-napi` to capture all system-wide keystrokes. This is inherent to the app's text expansion functionality but has privacy implications. Users should be informed that the app monitors all keyboard input.

**Status:** Noted (inherent to application design)

---

### INFO-2: Electron Fuses Properly Configured

**File:** `forge.config.ts:49-57`
**Severity:** INFO (Positive finding)

The application correctly configures Electron Fuses:
- `RunAsNode`: disabled
- `EnableCookieEncryption`: enabled
- `EnableNodeOptionsEnvironmentVariable`: disabled
- `EnableNodeCliInspectArguments`: disabled
- `EnableEmbeddedAsarIntegrityValidation`: enabled
- `OnlyLoadAppFromAsar`: enabled

This is a strong security posture for the packaged application.

---

### INFO-3: Remaining Build-Time Dependency Vulnerabilities (Accepted Risk)

**Severity:** INFO

After removing the unused `@nut-tree-fork/nut-js` dependency and adding npm overrides for `webpack-dev-server`, `yauzl`, and `@tootallnate/once`, 28 vulnerabilities remain — all in build-time tooling:

- **`tar` <=7.5.10** (24 high) — 6 CVEs including path traversal and symlink poisoning. Pulled in by `@electron/rebuild` → `@electron-forge/*`. Cannot be overridden to 7.5.11+ because tar changed its ESM exports, breaking `@electron/rebuild`. Waiting for upstream fix.
- **`tmp` <=0.2.3** (4 low) — symlink directory write. Pulled in by `@inquirer/prompts` → `@electron-forge/cli`. No fix available upstream.

**Risk Assessment:** These packages are only used during development builds (not shipped in the application). The `tar` vulnerabilities require extracting malicious tar archives during the build process, which is a very limited attack vector. None of these vulnerable packages are included in the production Electron application.

**Status:** Accepted risk — monitoring upstream for fixes

---

## Positive Security Observations

1. **contextIsolation is enabled** — renderer cannot access Node.js APIs directly
2. **nodeIntegration is disabled** — proper security boundary
3. **contextBridge used correctly** — preload exposes a well-defined API surface
4. **Electron Fuses properly configured** — hardened production build
5. **ASAR packaging enabled** — application code integrity
6. **Nesting depth limit** — prevents infinite recursion in expansion engine
7. **IPC uses invoke/handle pattern** — proper request/response instead of raw send
