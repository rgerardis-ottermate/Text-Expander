# Code Review Report — Text Expander

**Date:** 2026-03-16
**Reviewer:** Claude Code (Automated Multi-Pass Review)
**Previous Report:** None — initial review
**Scope:** Full review (Security, Tech Debt, Performance)

---

## Executive Summary

- **Critical:** 0
- **High:** 3
- **Medium:** 16
- **Low:** 23
- **Total Findings:** 42
- **Resolved:** 33 ✅
- **Skipped:** 9 ⏭️
- **Remaining:** 0 ⬜

## Codebase Summary

### Project Overview
**Name:** Text Expander (milestones-text-expander)
**Version:** 1.0.0
**Description:** A system-wide text expander for Windows, built with Electron.
**License:** MIT

### Tech Stack
- **Runtime:** Electron 41.0.2
- **Language:** TypeScript ~5.4
- **Frontend:** React 19.2.4, React DOM 19.2.4
- **Build:** Electron Forge 7.11.1 with Webpack
- **Package Manager:** npm (package-lock.json)
- **Native Modules:** uiohook-napi 1.5.4 (global keyboard listener)
- **Storage:** electron-store 8.2.0 (JSON file on disk)
- **Utilities:** dayjs 1.11.20 (date formatting), uuid 13.0.0

### Directory Structure
```
src/
├── main/                        # Electron main process
│   ├── index.ts                 # App entry point, window creation, lifecycle
│   ├── store.ts                 # Data persistence via electron-store
│   ├── keyboard-listener.ts     # Global keyboard hook via uiohook-napi
│   ├── expansion-engine.ts      # Text expansion logic, placeholder resolution
│   ├── text-replacer.ts         # Simulates backspaces + clipboard paste
│   ├── tray.ts                  # System tray icon and menu
│   └── ipc-handlers.ts          # IPC handler registration with validation
├── preload.ts                   # Preload script exposing contextBridge API
├── shared/
│   └── types.ts                 # Shared TypeScript interfaces and defaults
└── renderer/
    ├── index.tsx                # React entry point
    ├── index.html               # HTML shell with CSP
    ├── App.tsx                  # Root component, routing between views
    ├── styles/
    │   └── global.css           # All application styles
    ├── hooks/
    │   └── useStore.ts          # Generic CRUD hook + settings hook
    └── components/
        ├── CategorySidebar.tsx   # Category navigation sidebar
        ├── ShortcutList.tsx      # Grid display of shortcuts
        ├── ShortcutEditor.tsx    # Create/edit shortcut modal
        ├── SettingsPanel.tsx     # App settings form
        ├── HistoryView.tsx       # Expansion history table
        ├── ImportExportModal.tsx  # JSON import/export
        └── FormFieldDialog.tsx   # Dynamic form field dialog
resources/
├── icon.ico, icon.png           # App icons
├── tray-icon.png, tray-icon@2x.png  # Tray icons
└── text-white.png               # Branding asset
```

### Configuration Files
- **forge.config.ts** — Electron Forge config: Squirrel + ZIP makers, Webpack plugin, Fuses plugin (RunAsNode=false, CookieEncryption=true, NodeOptions=false, NodeCLI=false, AsarIntegrity=true, OnlyLoadFromAsar=true)
- **tsconfig.json** — Target ES6, CommonJS modules, JSX react-jsx
- **webpack.*.config.ts** — Separate configs for main, renderer, preload
- **eslint.config.mjs** — ESLint with TypeScript plugin
- **package.json** — Has `overrides` for webpack-dev-server >=5.2.1, yauzl >=3.2.1
- **.gitignore** — Standard Node + Electron ignores, includes .env

### Entry Points & Data Flows

**Main Process Entry (src/main/index.ts)**
1. App ready -> registers IPC handlers, creates BrowserWindow, creates tray, starts keyboard listener, registers undo hotkey, sets up launch-on-startup, sets up form field handler
2. Window close -> hides window (stays in tray)
3. Before quit -> stops keyboard listener, unregisters shortcuts, destroys tray

**Global Keyboard Listener (src/main/keyboard-listener.ts)**
- Uses uiohook-napi to capture ALL keystrokes system-wide
- Maintains a key buffer (max 100 chars)
- On delimiter key (space, tab, enter, punctuation): checks buffer against all shortcuts
- If match found: deletes trigger text via backspaces, pastes expansion via clipboard
- Handles Shift for uppercase/symbols, modifier keys reset buffer
- Suppression mechanism prevents re-capturing own keystrokes (100-200ms timeout)

**Text Replacement (src/main/text-replacer.ts)**
- Simulates backspaces to delete trigger text
- Saves current clipboard, writes expansion to clipboard, simulates Ctrl+V, restores clipboard after 200ms

**Expansion Engine (src/main/expansion-engine.ts)**
- Resolves placeholders: {{date}}, {{time}}, {{datetime}}, {{clipboard}}
- Resolves nested shortcuts (recursive with maxNestingDepth limit)
- Case matching: ALL CAPS -> expand to all caps, Title Case -> expand with first letter capitalized

**Data Storage (src/main/store.ts)**
- electron-store writes JSON to user's app data directory
- Stores: shortcuts[], categories[], history[], settings
- History capped at 1000 records

**IPC Communication (src/main/ipc-handlers.ts)**
- All IPC handlers have input validation
- Validates string lengths, types, hotkey format
- Channels: shortcuts CRUD, categories CRUD, settings get/update, history get/clear

**Preload Script (src/preload.ts)**
- contextBridge.exposeInMainWorld('electronAPI', ...)
- Exposes: CRUD for shortcuts/categories, settings, history
- Event listeners: expansion toggle, form field requests
- Event emitters: form field responses, settings changed

**Renderer (src/renderer/)**
- React SPA with three views: shortcuts, settings, history
- Category sidebar for filtering
- ShortcutEditor modal for create/edit
- ImportExportModal for JSON backup/restore
- FormFieldDialog for dynamic form shortcuts

### Auth/AuthZ Boundaries
- **None.** This is a local desktop app with no authentication. All data is stored locally via electron-store.
- The app runs with user-level privileges but captures ALL keystrokes system-wide via uiohook-napi.

### External Integrations
- **None.** No network calls, no external APIs, no telemetry.
- The only external interaction is the global keyboard hook and clipboard access.

### Security Features Already Present
- contextIsolation: true, nodeIntegration: false, sandbox: true
- CSP: `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'`
- Electron Fuses: RunAsNode disabled, NodeOptions disabled, ASAR integrity validation
- IPC input validation with length limits and type checks
- Clipboard content length capped at 10,000 chars
- Control character stripping from clipboard
- Form field value length validation (10,000 char limit)
- Hotkey format validation via regex

### Key Files by Risk Level
- **HIGH RISK:** keyboard-listener.ts (system-wide keystroke capture, buffer management), text-replacer.ts (clipboard manipulation), expansion-engine.ts (nested expansion, clipboard access)
- **MEDIUM RISK:** ipc-handlers.ts (IPC validation boundary), store.ts (data persistence), index.ts (app lifecycle), preload.ts (API surface)
- **LOWER RISK:** Renderer components (sandboxed, no direct system access)

---

## Prioritised Fix Order

**Ordering:** Dependency-aware phased sequence. Items within the same phase are independent and can be fixed in any order; items in later phases depend on earlier phases being complete. Within each phase, findings are ordered by severity (CRITICAL first) then effort (quick fixes first).

**Status column:** For manual tracking between sessions. Use: ⬜ Open · 🔧 In Progress · ✅ Resolved · ⏭️ Skipped.

### Phase Summary

| Phase | Name | Rationale |
|-------|------|-----------|
| 1 | Critical Security & Supply Chain | Address the highest-severity vulnerability (npm audit) and critical resource exhaustion risk. No dependencies on other fixes. |
| 2 | Shared Foundations | Extract shared constants, helpers, and utilities that later phases depend on (assertObject, validateFormFields, MAX_CONTENT_LENGTH, Modal component). |
| 3 | Input Validation & Data Integrity | Harden IPC validation, import logic, and form field handling. Depends on shared helpers from Phase 2. |
| 4 | Core Engine Reliability | Fix race conditions, suppression mechanism, error handling in the hot path (keyboard listener, text replacer, expansion engine). |
| 5 | Performance Optimisations | Cache store reads, pre-sort shortcuts, batch writes, add memoisation. Depends on Phase 4 stabilising the core engine. |
| 6 | Renderer Quality & UX | Fix renderer-side error handling, confirmation dialogs, UI consistency, dead code. Independent of engine changes. |
| 7 | Structural Refactoring & Cleanup | CSS split, dead exports removal, naming consistency, comments cleanup. Do last to avoid merge conflicts with earlier phases. |

### Full Findings Table

| # | Phase | Finding ID | Finding | Severity | Effort | Category | Status |
|---|-------|-----------|---------|----------|--------|----------|--------|
| 1 | 1 | SEC-017 | 28 Known Vulnerabilities in npm Dependencies | HIGH | Moderate | Security | ⏭️ |
| 2 | 1 | SEC-015 (absorbs SEC-016, DEBT-017) | Recursive Nested Shortcut Expansion Can Cause Exponential Blowup | MEDIUM | Quick fix | Security | ✅ |
| 3 | 2 | DEBT-001 | Duplicated Validation Pattern for Object Type Guards | MEDIUM | Quick fix | Tech Debt | ✅ |
| 4 | 2 | DEBT-002 | Duplicated formFields Validation Logic | MEDIUM | Quick fix | Tech Debt | ✅ |
| 5 | 2 | DEBT-005 | Magic Number 10000 Repeated for Content Length Limits | LOW | Quick fix | Tech Debt | ✅ |
| 6 | 2 | DEBT-004 | Duplicated Modal Overlay Pattern | LOW | Quick fix | Tech Debt | ✅ |
| 7 | 3 | DEBT-019 | Import Creates Items Without Rollback on Partial Failure | HIGH | Moderate | Tech Debt | ✅ |
| 8 | 3 | SEC-001 | Unsanitised Form Field Values Injected Into Expansion Text | MEDIUM | Quick fix | Security | ✅ |
| 9 | 3 | SEC-006 | Expansion History Stores Sensitive Expanded Content in Plaintext | MEDIUM | Moderate | Security | ✅ |
| 10 | 3 | DEBT-020 | Import Discards Category Associations | MEDIUM | Moderate | Tech Debt | ✅ |
| 11 | 3 | SEC-002 (absorbs DEBT-013) | Import File Parsing Lacks Structural Validation | LOW | Quick fix | Security | ✅ |
| 12 | 3 | SEC-003 | Category Color Field Not Validated Against Safe Values | LOW | Quick fix | Security | ✅ |
| 13 | 3 | SEC-021 | FormField Object Validation Incomplete in IPC Handler | LOW | Quick fix | Security | ✅ |
| 14 | 3 | SEC-022 | Mass Assignment Risk in Store Update Functions | LOW | Quick fix | Security | ✅ |
| 15 | 3 | PERF-004 | Import Creates Items One at a Time With Sequential IPC Round-Trips | LOW | Moderate | Performance | ✅ |
| 16 | 4 | SEC-005 | Global Keystroke Buffer Stores Sensitive Input in Memory | MEDIUM | Moderate | Security | ✅ |
| 17 | 4 | SEC-012 (absorbs DEBT-023) | Clipboard Race Condition During Text Replacement | MEDIUM | Moderate | Security | ✅ |
| 18 | 4 | DEBT-007 | Business Logic in Main Process Entry Point (index.ts) | MEDIUM | Moderate | Tech Debt | ✅ |
| 19 | 4 | DEBT-012 | No Error Handling on replaceText Calls | MEDIUM | Quick fix | Tech Debt | ✅ |
| 20 | 4 | DEBT-024 | `expansionDelay` Setting Exists But Is Never Used | MEDIUM | Quick fix | Tech Debt | ✅ |
| 21 | 4 | SEC-014 (absorbs DEBT-021) | Keystroke Suppression Uses Fixed Timeout Instead of Event-Based Guard | LOW | Significant | Security | ✅ |
| 22 | 4 | DEBT-014 | No Logging on Critical Keyboard Listener Paths | LOW | Quick fix | Tech Debt | ✅ |
| 23 | 5 | PERF-001 | Shortcuts and Settings Fetched From Disk on Every Keystroke | MEDIUM | Moderate | Performance | ✅ |
| 24 | 5 | PERF-002 | Shortcuts Sorted on Every Delimiter Keystroke | MEDIUM | Moderate | Performance | ✅ |
| 25 | 5 | PERF-003 | Full Store Rewrite on Every History Record Addition | MEDIUM | Moderate | Performance | ✅ |
| 26 | 5 | PERF-007 | Duplicate Regex Test and Replace for Each Placeholder | LOW | Quick fix | Performance | ✅ |
| 27 | 5 | PERF-008 | string.split().join() Used Instead of replaceAll | LOW | Quick fix | Performance | ✅ |
| 28 | 5 | PERF-009 | deleteCategory Performs Two Separate Store Writes | LOW | Quick fix | Performance | ✅ |
| 29 | 6 | DEBT-010 | No Error Handling on IPC Calls in Renderer Components | HIGH | Moderate | Tech Debt | ✅ |
| 30 | 6 | DEBT-009 | HistoryView Bypasses useStore Hook Pattern | MEDIUM | Quick fix | Tech Debt | ✅ |
| 31 | 6 | DEBT-011 | Swallowed Error in Tray Icon Loading | MEDIUM | Quick fix | Tech Debt | ✅ |
| 32 | 6 | SEC-004 | No IPC Sender Validation on Incoming Messages | LOW | Quick fix | Security | ⏭️ |
| 33 | 6 | SEC-009 | DevTools Opened via NODE_ENV Check Instead of app.isPackaged | LOW | Quick fix | Security | ✅ |
| 34 | 6 | SEC-010 | Source Maps Enabled in Renderer Webpack Config | LOW | Quick fix | Security | ✅ |
| 35 | 6 | SEC-011 | Missing Security Headers | LOW | Quick fix | Security | ✅ |
| 36 | 6 | SEC-013 (absorbs DEBT-026) | No Confirmation Dialog for Destructive Operations | LOW | Quick fix | Security | ✅ |
| 37 | 6 | SEC-020 | IPC Response Data Not Validated in Renderer | LOW | Moderate | Security | ⏭️ |
| 38 | 6 | SEC-007 | Electron-Store Data File Has No Encryption | LOW | Quick fix | Security | ⏭️ |
| 39 | 6 | DEBT-008 | Settings State Not Synced Between SettingsPanel and Props | LOW | Quick fix | Tech Debt | ✅ |
| 40 | 6 | PERF-005 | useCrudResource Re-fetches Entire Collection After Every Mutation | LOW | Moderate | Performance | ⏭️ |
| 41 | 6 | PERF-006 | History View Renders All 1000 Records Without Virtualisation | LOW | Moderate | Performance | ✅ |
| 42 | 6 | PERF-010 | Filtering Shortcuts Re-runs on Every Render Without Memoisation | LOW | Quick fix | Performance | ✅ |
| 43 | 6 | PERF-011 | getCategoryName Performs Linear Search for Every Shortcut Card | LOW | Quick fix | Performance | ✅ |
| 44 | 7 | DEBT-003 | Duplicated CRUD Pattern in store.ts | MEDIUM | Moderate | Tech Debt | ✅ |
| 45 | 7 | SEC-008 | CSP Allows 'unsafe-inline' for Styles | MEDIUM | Moderate | Security | ⏭️ |
| 46 | 7 | DEBT-006 | global.css Is a Single 397-line Monolithic Stylesheet | LOW | Moderate | Tech Debt | ⏭️ |
| 47 | 7 | DEBT-015 | Inconsistent Naming: `remove` vs `delete` vs `onDelete` | LOW | Quick fix | Tech Debt | ✅ |
| 48 | 7 | DEBT-016 | Hardcoded Inline Styles Throughout Components | LOW | Moderate | Tech Debt | ⏭️ |
| 49 | 7 | DEBT-018 | Dead/Unused Exports | LOW | Quick fix | Tech Debt | ✅ |
| 50 | 7 | DEBT-022 | Comments That Restate Code | LOW | Quick fix | Tech Debt | ✅ |
| 51 | 7 | DEBT-025 | `showTrayIcon` Setting Validated But Never Used | LOW | Quick fix | Tech Debt | ✅ |
| 52 | 7 | SEC-018 | Floating Version Ranges in Dependencies | LOW | Quick fix | Security | ✅ |
| 53 | 7 | SEC-019 | electron-squirrel-startup Is Minimally Maintained | LOW | Quick fix | Security | ⏭️ |

Note: Merged findings show absorbed IDs in parentheses.

---

## CRITICAL Findings (Fix Immediately)

No critical findings.

## HIGH Findings (Fix Before Next Release)

---

### [HIGH] SEC-017 — 28 Known Vulnerabilities in npm Dependencies [NEW]
- **Phase:** 1
- **File(s):** `package.json`, `package-lock.json`
- **Code:**
  ```
  npm audit output:
  28 vulnerabilities (4 low, 24 high)
  ```
- **Issue:** `npm audit` reports 28 vulnerabilities. Key issues include `cacache` cache integrity issues, `tmp` (<=0.2.3) arbitrary file write via symlink, and multiple `@electron-forge/*` transitive vulnerabilities. These are primarily in devDependencies affecting the build pipeline.
- **Impact:** Build pipeline compromise. The `tmp` vulnerability allows arbitrary file writes during builds, usable for privilege escalation. Supply chain attack vector.
- **Effort:** Moderate (1-4 hrs)
- **Fix:** Run `npm audit fix` for non-breaking fixes. Evaluate `@electron-forge/cli` updates. Add overrides for vulnerable transitive dependencies (similar to existing `webpack-dev-server` and `yauzl` overrides).
- **Fix Impact:** 🟡 Caution
- **Fix Notes:** Updating transitive dependencies via overrides may cause build failures. Test a full `npm run make` build cycle after changes. Verify packaged app launches and all features work.
- **References:** CWE-1104 (Use of Unmaintained Third-Party Components), OWASP A06:2021 Vulnerable and Outdated Components
- **History:** New finding.

---

### [HIGH] DEBT-010 — No Error Handling on IPC Calls in Renderer Components [NEW]
- **Phase:** 6
- **File(s):** `src/renderer/hooks/useStore.ts` lines 25-43; `src/renderer/components/HistoryView.tsx` lines 8-12, 18-21; `src/renderer/App.tsx` lines 59-67, 69-71, 73-81
- **Code:**
  ```typescript
  const create = async (data: TCreate) => {
    const created = await api.create(data);
    await refresh();
    return created;
  };
  ```
- **Issue:** None of the renderer's async IPC calls have error handling. If the main process throws (e.g., validation error), the promise rejection is unhandled. The user sees no feedback and the UI may enter an inconsistent state.
- **Impact:** Silent failures; poor UX; unhandled promise rejections; loading spinners that never clear.
- **Effort:** Moderate (1-4 hrs)
- **Fix:** Add try/catch blocks with user-facing error feedback. At minimum, wrap `useCrudResource` operations with console.error and re-throw.
- **Fix Impact:** 🟢 Safe
- **History:** New finding.

---

### [HIGH] DEBT-019 — Import Creates Items Without Rollback on Partial Failure [NEW]
- **Phase:** 3
- **File(s):** `src/renderer/components/ImportExportModal.tsx` lines 60-73
- **Code:**
  ```typescript
  for (const category of data.categories) {
    const { id, ...rest } = category;
    await window.electronAPI.createCategory(rest);
  }
  for (const shortcut of data.shortcuts) {
    const { id, createdAt, updatedAt, categoryId, ...rest } = shortcut;
    await window.electronAPI.createShortcut({ ...rest, categoryId: null });
  }
  ```
- **Issue:** If import fails midway, categories are created but only some shortcuts exist. No rollback, no per-item error handling. User ends up with partial import and no indication of which items succeeded.
- **Impact:** Data integrity risk; confusing partial imports; no undo capability.
- **Effort:** Moderate (1-4 hrs)
- **Fix:** Wrap each item creation in try/catch, track failures, report to user: "Imported 8/10 shortcuts (2 failed: ...)". For full safety, implement batch import as a single IPC call.
- **Fix Impact:** 🟡 Caution
- **Fix Notes:** Changing to batch import requires a new IPC handler and changes to the preload API surface. If keeping sequential approach, test with malformed import files to verify per-item error handling. The fix interacts with DEBT-020 (category ID mapping) -- implement both together.
- **History:** New finding.

## MEDIUM Findings (Plan to Fix Soon)

---

### [MEDIUM] SEC-015 — Recursive Nested Shortcut Expansion Can Cause Exponential Blowup [NEW]
- **Phase:** 1
- **File(s):** `src/main/expansion-engine.ts` lines 13-58; `src/renderer/components/SettingsPanel.tsx` line 69; `src/main/ipc-handlers.ts` line 148
- **Code:**
  ```typescript
  if (depth >= settings.maxNestingDepth) {
    return expansion;
  }
  // ... no limit on total expanded text size
  // SettingsPanel: max={50}  vs  ipc-handlers: depth > 20
  ```
- **Issue:** The nested expansion algorithm allows exponential text growth: O(N^depth) where N is the number of shortcut references per expansion. With maxNestingDepth=20 and N=3, this is 3.5 billion copies. No total text size limit exists. Additionally, the UI allows selecting depth up to 50 but the IPC validator caps at 20, causing silent save failures.
- **Impact:** Denial of service via CPU/memory exhaustion. User confusion from mismatched UI/backend limits.
- **Effort:** Quick fix (< 30 min)
- **Fix:** (1) Add `if (result.length > 100000) return result;` inside `resolveExpansion`. (2) Change SettingsPanel `max={50}` to `max={20}`.
- **Fix Impact:** 🟢 Safe
- **References:** CWE-400 (Uncontrolled Resource Consumption), CWE-674 (Uncontrolled Recursion), CWE-20 (Improper Input Validation)
- **History:** New finding.
- **Consolidated from:** SEC-015, SEC-016, and DEBT-017. Addresses security (resource exhaustion) and tech debt (UI/backend mismatch) concerns.

---

### [MEDIUM] SEC-012 — Clipboard Race Condition During Text Replacement [NEW]
- **Phase:** 4
- **File(s):** `src/main/text-replacer.ts` lines 11-31
- **Code:**
  ```typescript
  const previousClipboard = clipboard.readText();
  clipboard.writeText(newText);
  await sleep(PASTE_DELAY_MS);
  uIOhook.keyTap(UiohookKey.V, [UiohookKey.Ctrl]);
  await sleep(200);
  clipboard.writeText(previousClipboard);
  ```
- **Issue:** A ~250ms race window exists during which the user's clipboard contains expansion text. No concurrency guard prevents concurrent `replaceText` calls from clobbering each other. The 200ms restore delay is a hardcoded magic number with no guarantee the paste operation has completed. The `expansionDelay` setting exists but is never wired up (see DEBT-024).
- **Impact:** (1) Sensitive expanded content exposed to clipboard-monitoring software. (2) User clipboard corruption during expansion. (3) Concurrent expansions cause data loss. (4) Intermittent paste failures in slow applications.
- **Effort:** Moderate (1-4 hrs)
- **Fix:** (1) Add a mutex to prevent concurrent `replaceText` calls. (2) Extract timing constants as named values. (3) Wire up `expansionDelay` setting as the paste delay. (4) Consider checking clipboard before restoring to detect user-initiated copies.
  ```typescript
  let isReplacing = false;
  export async function replaceText(newText: string, backspaceCount: number): Promise<void> {
    if (isReplacing) return;
    isReplacing = true;
    try { /* ... existing logic ... */ }
    finally { isReplacing = false; }
  }
  ```
- **Fix Impact:** 🟡 Caution
- **Fix Notes:** The mutex means concurrent expansions are silently dropped. Test rapid-fire shortcut triggers. Test that clipboard restore works correctly after the change. Verify `undoLastExpansion` still works.
- **References:** CWE-362 (Race Condition), CWE-367 (TOCTOU)
- **History:** New finding.
- **Consolidated from:** SEC-012 and DEBT-023. Addresses both security (race condition) and tech debt (magic numbers, dead setting) concerns.

---

### [MEDIUM] SEC-005 — Global Keystroke Buffer Stores Sensitive Input in Memory [NEW]
- **Phase:** 4
- **File(s):** `src/main/keyboard-listener.ts` lines 8, 104-109
- **Code:**
  ```typescript
  let keyBuffer = '';
  const MAX_BUFFER_LENGTH = 100;
  function appendToBuffer(char: string | null): void {
    if (!char) return;
    keyBuffer += char;
    if (keyBuffer.length > MAX_BUFFER_LENGTH) {
      keyBuffer = keyBuffer.slice(-MAX_BUFFER_LENGTH);
    }
  }
  ```
- **Issue:** The key buffer captures ALL system-wide keystrokes (up to 100 chars), including passwords, banking details, and private messages. The buffer is never cleared on a timer; it only clears on delimiter/modifier keys. A 100-character password typed without spaces is fully captured.
- **Impact:** If process memory is dumped (crash dump, malware, debugging), sensitive user input could be extracted.
- **Effort:** Moderate (1-4 hrs)
- **Fix:** Implement a periodic buffer clear (e.g., every 5 seconds of no shortcut match). Document this privacy implication to users.
- **Fix Impact:** 🟡 Caution
- **Fix Notes:** A periodic clear could cause missed expansions if the user types slowly. The timer should reset on each keystroke, only clearing after 5s of inactivity.
- **References:** CWE-312 (Cleartext Storage of Sensitive Information), CWE-200 (Exposure of Sensitive Information)
- **History:** New finding.

---

### [MEDIUM] SEC-006 — Expansion History Stores Sensitive Expanded Content in Plaintext [NEW]
- **Phase:** 3
- **File(s):** `src/main/store.ts` lines 108-116; `src/main/keyboard-listener.ts` lines 186-191
- **Code:**
  ```typescript
  addHistoryRecord({
    shortcutId: shortcut.id,
    trigger: matchedTrigger,
    expandedText,
    timestamp: new Date().toISOString(),
  });
  ```
- **Issue:** Expansion history stores full expanded text, which may include clipboard contents (via `{{clipboard}}`) or form field values containing sensitive data. Stored in plaintext JSON on disk, accessible to any process running as the same user. Up to 1,000 records with no auto-expiry.
- **Impact:** Passwords, API keys, personal information pasted via `{{clipboard}}` are permanently written to an unencrypted JSON file.
- **Effort:** Moderate (1-4 hrs)
- **Fix:** (1) Redact clipboard-derived content in history records (replace with `[clipboard]`). (2) Add configurable auto-expiry (e.g., 30 days). (3) Consider not recording `expandedText` when expansion contains `{{clipboard}}`.
- **Fix Impact:** 🟡 Caution
- **Fix Notes:** Redacting clipboard content changes the history display. Users who rely on reviewing full expansion history will see less information. Test that HistoryView renders correctly with redacted content.
- **References:** CWE-312 (Cleartext Storage of Sensitive Information), CWE-922 (Insecure Storage of Sensitive Information)
- **History:** New finding.

---

### [MEDIUM] SEC-008 — CSP Allows 'unsafe-inline' for Styles [NEW]
- **Phase:** 7
- **File(s):** `src/renderer/index.html` line 5
- **Code:**
  ```html
  <meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'">
  ```
- **Issue:** The CSP allows `'unsafe-inline'` for styles. While inline scripts are blocked, inline styles enable CSS-based data exfiltration if an attacker can inject HTML. Required because the app uses React inline styles extensively.
- **Impact:** Low actual risk given sandboxed renderer and context isolation. Would become relevant if app loads any remote content.
- **Effort:** Moderate (1-4 hrs)
- **Fix:** Move all inline styles to CSS classes in `global.css` and remove `'unsafe-inline'`. Alternatively, use nonce-based CSP.
- **Fix Impact:** 🟡 Caution
- **Fix Notes:** This requires moving all inline `style={{}}` props to CSS classes across CategorySidebar, HistoryView, ShortcutEditor, SettingsPanel, and FormFieldDialog. Must be done after DEBT-016 (inline styles cleanup) to avoid double work. Test all components visually after migration.
- **References:** CWE-1021 (Improper Restriction of Rendered UI Layers), OWASP A05:2021 Security Misconfiguration
- **History:** New finding.

---

### [MEDIUM] SEC-001 — Unsanitised Form Field Values Injected Into Expansion Text [NEW]
- **Phase:** 3
- **File(s):** `src/main/index.ts` lines 92-95
- **Code:**
  ```typescript
  for (const [name, value] of Object.entries(values)) {
    if (allowedFields.has(name) && typeof value === 'string' && value.length <= 10000) {
      expandedText = expandedText.split(`{{${name}}}`).join(value);
    }
  }
  ```
- **Issue:** Form field values are substituted directly into expansion text without sanitisation of control characters. A malicious import file could define shortcuts whose form fields paste attacker-controlled content into sensitive applications.
- **Impact:** User could be tricked into pasting malicious content into terminals, browser URL bars, etc.
- **Effort:** Quick fix (< 30 min)
- **Fix:** Strip control characters: `value.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '')` on each form field value before substitution.
- **Fix Impact:** 🟢 Safe
- **References:** CWE-79 (XSS), CWE-74 (Injection), OWASP A03:2021 Injection
- **History:** New finding.

---

### [MEDIUM] DEBT-001 — Duplicated Validation Pattern for Object Type Guards [NEW]
- **Phase:** 2
- **File(s):** `src/main/ipc-handlers.ts` lines 27-30, 51-55, 89-92, 104-108, 127-130; `src/main/index.ts` lines 77-80
- **Code:**
  ```typescript
  if (!data || typeof data !== 'object') {
    throw new Error('Invalid ...');
  }
  const d = data as Record<string, unknown>;
  ```
- **Issue:** Same guard pattern copy-pasted across 6 locations. Any change requires updating all 6.
- **Impact:** Maintenance burden; easy to miss locations.
- **Effort:** Quick fix (< 30 min)
- **Fix:** Extract `assertObject(data, label): Record<string, unknown>` helper.
- **Fix Impact:** 🟢 Safe
- **History:** New finding.

---

### [MEDIUM] DEBT-002 — Duplicated formFields Validation Logic [NEW]
- **Phase:** 2
- **File(s):** `src/main/ipc-handlers.ts` lines 45-47 and 81-83
- **Code:**
  ```typescript
  formFields: Array.isArray(d.formFields) ? d.formFields.filter(
    (f: unknown) => f && typeof f === 'object' && isString((f as Record<string, unknown>).name) && isString((f as Record<string, unknown>).label)
  ) : undefined,
  ```
- **Issue:** Identical formFields validation duplicated verbatim in two functions.
- **Impact:** Bug risk from divergence.
- **Effort:** Quick fix (< 30 min)
- **Fix:** Extract `validateFormFields(raw): FormField[] | undefined` helper.
- **Fix Impact:** 🟢 Safe
- **History:** New finding.

---

### [MEDIUM] DEBT-003 — Duplicated CRUD Pattern in store.ts [NEW]
- **Phase:** 7
- **File(s):** `src/main/store.ts` lines 40-47, 70-77, 49-55, 79-83
- **Code:**
  ```typescript
  const shortcuts = getAllShortcuts();
  const index = shortcuts.findIndex((s) => s.id === id);
  if (index === -1) return null;
  // ...identical pattern for categories
  ```
- **Issue:** Update and delete patterns for shortcuts and categories are structurally identical.
- **Impact:** Moderate maintenance cost; pattern divergence risk.
- **Effort:** Moderate (1-4 hrs)
- **Fix:** Create generic `updateEntity<T>` and `deleteEntity<T>` helpers.
- **Fix Impact:** 🟡 Caution
- **Fix Notes:** The generic helper changes the store's internal API. Ensure all callers (ipc-handlers.ts) continue to work. Test all CRUD operations.
- **History:** New finding.

---

### [MEDIUM] DEBT-007 — Business Logic in Main Process Entry Point (index.ts) [NEW]
- **Phase:** 4
- **File(s):** `src/main/index.ts` lines 75-99
- **Code:**
  ```typescript
  function setupFormFieldHandler(): void {
    ipcMain.on('formField:response', (_event, data: unknown) => {
      // ...validation, shortcut lookup, placeholder substitution, replaceText
    });
  }
  ```
- **Issue:** Form field expansion logic (validation, lookup, substitution, replacement) is embedded in the app entry point instead of `ipc-handlers.ts` or `expansion-engine.ts`.
- **Impact:** Harder to test; violates established IPC handler pattern.
- **Effort:** Moderate (1-4 hrs)
- **Fix:** Move form field substitution to `expansion-engine.ts` (e.g., `resolveFormFields()`) and register IPC listener in `ipc-handlers.ts`.
- **Fix Impact:** 🟡 Caution
- **Fix Notes:** Moving the handler changes where it's registered. Ensure `mainWindow` reference is passed correctly if the handler needs to send messages back. Test form field shortcuts end-to-end.
- **History:** New finding.

---

### [MEDIUM] DEBT-009 — HistoryView Bypasses useStore Hook Pattern [NEW]
- **Phase:** 6
- **File(s):** `src/renderer/components/HistoryView.tsx` lines 8-11, 18-21
- **Code:**
  ```typescript
  const data = await window.electronAPI.getHistory();
  ```
- **Issue:** HistoryView directly calls `window.electronAPI` instead of using the `useStore` hook pattern that all other data access follows.
- **Impact:** Inconsistent data access; will be missed if middleware/caching/error handling is added to the hook layer.
- **Effort:** Quick fix (< 30 min)
- **Fix:** Create a `useHistory()` hook in `useStore.ts`.
- **Fix Impact:** 🟢 Safe
- **History:** New finding.

---

### [MEDIUM] DEBT-011 — Swallowed Error in Tray Icon Loading [NEW]
- **Phase:** 6
- **File(s):** `src/main/tray.ts` lines 22-25
- **Code:**
  ```typescript
  } catch {
    icon = nativeImage.createEmpty();
  }
  ```
- **Issue:** Error silently swallowed with no logging.
- **Impact:** Hard to diagnose tray icon issues in production.
- **Effort:** Quick fix (< 30 min)
- **Fix:** Add `console.warn('Failed to load tray icon:', error);`
- **Fix Impact:** 🟢 Safe
- **History:** New finding.

---

### [MEDIUM] DEBT-012 — No Error Handling on replaceText Calls [NEW]
- **Phase:** 4
- **File(s):** `src/main/keyboard-listener.ts` lines 174, 205; `src/main/index.ts` line 98
- **Code:**
  ```typescript
  replaceText(expandedText, matchedTrigger.length + 1);  // no await, no .catch()
  ```
- **Issue:** `replaceText` is async but called without `await` or `.catch()`. Errors are silently lost. Clipboard could be left in corrupted state.
- **Impact:** Failed expansions produce no error output; clipboard corruption.
- **Effort:** Quick fix (< 30 min)
- **Fix:** Add `.catch(err => console.error('Text replacement failed:', err))` to each call site.
- **Fix Impact:** 🟢 Safe
- **History:** New finding.

---

### [MEDIUM] DEBT-020 — Import Discards Category Associations [NEW]
- **Phase:** 3
- **File(s):** `src/renderer/components/ImportExportModal.tsx` lines 67-72
- **Code:**
  ```typescript
  await window.electronAPI.createShortcut({
    ...rest,
    categoryId: null,  // <-- always null
  });
  ```
- **Issue:** Import always sets `categoryId: null`, permanently losing all category associations. No attempt to map old category IDs to newly created categories.
- **Impact:** Users who export and re-import lose all organizational structure. Data loss.
- **Effort:** Moderate (1-4 hrs)
- **Fix:** Build an ID mapping during category import:
  ```typescript
  const categoryIdMap = new Map<string, string>();
  for (const category of data.categories) {
    const { id: oldId, ...rest } = category;
    const created = await window.electronAPI.createCategory(rest);
    categoryIdMap.set(oldId, created.id);
  }
  // Then: categoryId: categoryIdMap.get(categoryId) ?? null
  ```
- **Fix Impact:** 🟢 Safe
- **History:** New finding.

---

### [MEDIUM] DEBT-024 — `expansionDelay` Setting Exists But Is Never Used [NEW]
- **Phase:** 4
- **File(s):** `src/shared/types.ts` line 41; `src/main/ipc-handlers.ts` lines 165-170; `src/main/text-replacer.ts`
- **Code:**
  ```typescript
  expansionDelay: number;  // defined, defaulted, validated, but never read
  ```
- **Issue:** `expansionDelay` has full infrastructure (type, default, validation) but is never wired into the expansion logic or exposed in the UI.
- **Impact:** Dead functionality; confusing dead code.
- **Effort:** Quick fix (< 30 min) to remove; Moderate (1-4 hrs) to implement
- **Fix:** Either remove from AppSettings/DEFAULT_SETTINGS/validator, or wire it up in `text-replacer.ts` as paste delay and add to SettingsPanel.
- **Fix Impact:** 🟢 Safe
- **History:** New finding.

---

### [MEDIUM] PERF-001 — Shortcuts and Settings Fetched From Disk on Every Keystroke [NEW]
- **Phase:** 5
- **File(s):** `src/main/keyboard-listener.ts` lines 156-157
- **Code:**
  ```typescript
  const shortcuts = getAllShortcuts();
  const settings = getSettings();
  ```
- **Issue:** Every delimiter keystroke calls `store.get()`, reading and deserialising the entire JSON store from disk. Synchronous disk I/O in the hot path.
- **Impact:** Typing lag, especially with large shortcut lists or slow disks. Blocks the main process event loop.
- **Effort:** Moderate (1-4 hrs)
- **Fix:** Cache in memory; invalidate on mutations.
- **Fix Impact:** 🟡 Caution
- **Fix Notes:** Cache invalidation must be triggered from all mutation paths (create, update, delete, import, settings update). Missing an invalidation path will cause stale data. Test that changes to shortcuts/settings take effect immediately.
- **History:** New finding.

---

### [MEDIUM] PERF-002 — Shortcuts Sorted on Every Delimiter Keystroke [NEW]
- **Phase:** 5
- **File(s):** `src/main/expansion-engine.ts` lines 77-79
- **Code:**
  ```typescript
  const sorted = [...shortcuts].sort((a, b) =>
    getEffectiveTrigger(b, settings).length - getEffectiveTrigger(a, settings).length
  );
  ```
- **Issue:** Copies and sorts the entire shortcuts array on every delimiter keystroke. O(n log n) with string allocations per comparison.
- **Impact:** Unnecessary CPU and GC pressure. Contributes to typing lag.
- **Effort:** Moderate (1-4 hrs)
- **Fix:** Pre-sort when shortcuts list changes (on cache invalidation from PERF-001). Or build a trie for O(1) lookup.
- **Fix Impact:** 🟢 Safe
- **History:** New finding.

---

### [MEDIUM] PERF-003 — Full Store Rewrite on Every History Record Addition [NEW]
- **Phase:** 5
- **File(s):** `src/main/store.ts` lines 108-116
- **Code:**
  ```typescript
  export function addHistoryRecord(record: ExpansionRecord): void {
    const history = getAllHistory();
    history.push(record);
    if (history.length > 1000) { history.splice(0, history.length - 1000); }
    store.set('history', history);
  }
  ```
- **Issue:** Every expansion triggers full read + serialize + write of entire history array. With 1000 records containing large expandedText strings, this is a heavy synchronous disk write.
- **Impact:** Adds latency to every expansion. Blocks main process event loop.
- **Effort:** Moderate (1-4 hrs)
- **Fix:** Batch writes with debounced flush (accumulate in memory, write every 5s or on quit).
- **Fix Impact:** 🟡 Caution
- **Fix Notes:** If app crashes between flushes, recent history records are lost. Ensure flush-on-quit is reliable. Test that history is preserved through normal app lifecycle.
- **History:** New finding.

## LOW Findings (Fix When Convenient)

---

### [LOW] SEC-002 — Import File Parsing Lacks Structural Validation [NEW]
- **Phase:** 3
- **File(s):** `src/renderer/components/ImportExportModal.tsx` lines 52-74
- **Code:**
  ```typescript
  const data: ExportData = JSON.parse(text);
  if (data.version !== 1) { setStatus('Unsupported file version'); return; }
  for (const category of data.categories) { ... }
  ```
- **Issue:** Imported JSON is parsed without verifying that `data.categories` and `data.shortcuts` are actually arrays. Malformed JSON will cause runtime errors. The spread operator passes through all properties including unexpected ones (though IPC validators strip them).
- **Impact:** DoS via import of malformed file causing unhandled exceptions. Fragile error handling.
- **Effort:** Quick fix (< 30 min)
- **Fix:** Add validation: `if (!Array.isArray(data.categories) || !Array.isArray(data.shortcuts)) { setStatus('Invalid file format'); return; }`. Limit number of imported items.
- **Fix Impact:** 🟢 Safe
- **References:** CWE-20 (Improper Input Validation), OWASP A03:2021 Injection
- **History:** New finding.
- **Consolidated from:** SEC-002 and DEBT-013. Addresses both security (input validation) and tech debt (error handling) concerns.

---

### [LOW] SEC-003 — Category Color Field Not Validated Against Safe Values [NEW]
- **Phase:** 3
- **File(s):** `src/main/ipc-handlers.ts` lines 99, 118-119
- **Code:**
  ```typescript
  color: isString(d.color) ? d.color : undefined,
  ```
- **Issue:** The `color` field accepts any string without length or format validation. Used directly as CSS `backgroundColor`.
- **Impact:** Malicious import could store very long strings, causing display issues or storage bloat.
- **Effort:** Quick fix (< 30 min)
- **Fix:** Validate against `/^#[0-9a-fA-F]{3,8}$/` or limit to 20 characters.
- **Fix Impact:** 🟢 Safe
- **References:** CWE-20 (Improper Input Validation)
- **History:** New finding.

---

### [LOW] SEC-004 — No IPC Sender Validation on Incoming Messages [NEW]
- **Phase:** 6
- **File(s):** `src/main/index.ts` lines 76, 140; `src/main/ipc-handlers.ts` lines 183-205
- **Code:**
  ```typescript
  ipcMain.handle('shortcuts:create', (_event, data) => createShortcut(validateShortcutData(data)));
  ```
- **Issue:** No IPC handlers verify message origin. Low risk in single-window app with sandbox and context isolation, but becomes a risk if webviews or additional windows are added.
- **Impact:** Minimal currently. Future risk if architecture evolves.
- **Effort:** Quick fix (< 30 min)
- **Fix:** Validate sender: `if (event.sender !== mainWindow?.webContents) return;`
- **Fix Impact:** 🟡 Caution
- **Fix Notes:** Must ensure `mainWindow` reference is accessible from `ipc-handlers.ts`. If the window is recreated (e.g., after close/reopen), the reference must be updated.
- **References:** CWE-284 (Improper Access Control), OWASP A01:2021 Broken Access Control
- **History:** New finding.

---

### [LOW] SEC-007 — Electron-Store Data File Has No Encryption [NEW]
- **Phase:** 6
- **File(s):** `src/main/store.ts` lines 12-19
- **Code:**
  ```typescript
  const store = new Store<StoreSchema>({ defaults: { ... } });
  ```
- **Issue:** `electron-store` writes data as plaintext JSON. The keystroke-related nature of this app makes the data more sensitive than typical preferences.
- **Impact:** Any same-user process can read/modify app data.
- **Effort:** Quick fix (< 30 min)
- **Fix:** Use `encryptionKey` option or Electron's `safeStorage` API for sensitive fields.
- **Fix Impact:** 🟡 Caution
- **Fix Notes:** Adding `encryptionKey` will make existing store files unreadable. Requires migration logic or a first-run import. Test with existing user data.
- **References:** CWE-311 (Missing Encryption of Sensitive Data)
- **History:** New finding.

---

### [LOW] SEC-009 — DevTools Opened via NODE_ENV Check Instead of app.isPackaged [NEW]
- **Phase:** 6
- **File(s):** `src/main/index.ts` lines 41-43
- **Code:**
  ```typescript
  if (process.env.NODE_ENV === 'development') {
    mainWindow.webContents.openDevTools();
  }
  ```
- **Issue:** Uses `NODE_ENV` instead of `app.isPackaged`. Mitigated by Electron fuses (RunAsNode disabled, NodeOptions disabled).
- **Impact:** Minimal due to fuses.
- **Effort:** Quick fix (< 30 min)
- **Fix:** Use `if (!app.isPackaged) { mainWindow.webContents.openDevTools(); }`
- **Fix Impact:** 🟢 Safe
- **References:** CWE-489 (Active Debug Code), OWASP A05:2021 Security Misconfiguration
- **History:** New finding.

---

### [LOW] SEC-010 — Source Maps Enabled in Renderer Webpack Config [NEW]
- **Phase:** 6
- **File(s):** `webpack.renderer.config.ts` line 6
- **Code:**
  ```typescript
  devtool: 'source-map',
  ```
- **Issue:** Source maps bundled in ASAR make reverse engineering trivially easy.
- **Impact:** Low. Source code is accessible anyway in Electron, but source maps lower the barrier.
- **Effort:** Quick fix (< 30 min)
- **Fix:** `devtool: process.env.NODE_ENV === 'development' ? 'source-map' : false`
- **Fix Impact:** 🟢 Safe
- **References:** CWE-540 (Inclusion of Sensitive Information in Source Code)
- **History:** New finding.

---

### [LOW] SEC-011 — Missing Security Headers [NEW]
- **Phase:** 6
- **File(s):** `src/main/index.ts` (window creation)
- **Code:** No `session.defaultSession.webRequest.onHeadersReceived` configured.
- **Issue:** No additional security headers set (X-Content-Type-Options, X-Frame-Options). Low risk for local-only app.
- **Impact:** Minimal. Relevant if remote content loading is added.
- **Effort:** Quick fix (< 30 min)
- **Fix:** Add headers via `session.defaultSession.webRequest.onHeadersReceived`.
- **Fix Impact:** 🟢 Safe
- **References:** CWE-693 (Protection Mechanism Failure), OWASP A05:2021 Security Misconfiguration
- **History:** New finding.

---

### [LOW] SEC-014 — Keystroke Suppression Uses Fixed Timeout Instead of Event-Based Guard [NEW]
- **Phase:** 4
- **File(s):** `src/main/keyboard-listener.ts` lines 172-173, 201-202
- **Code:**
  ```typescript
  suppressNextKeystroke = true;
  setTimeout(() => { suppressNextKeystroke = false; }, 200);
  ```
- **Issue:** Fixed 100-200ms timeouts for keystroke suppression are unreliable. On slow systems, simulated keystrokes take longer and get re-captured. On fast systems, legitimate user input is suppressed. Two different timeout values (100 vs 200) are unexplained.
- **Impact:** Recursive expansion loops or missed keystrokes on slow systems. Dropped user input on fast systems.
- **Effort:** Significant (4+ hrs)
- **Fix:** Replace with event-driven approach: set flag before `replaceText`, clear on completion. At minimum, extract magic numbers as named constants.
- **Fix Impact:** 🟡 Caution
- **Fix Notes:** Changing suppression logic affects the core typing experience. Test with rapid typing, rapid shortcut triggers, and on systems with varying load. Ensure undo functionality still works.
- **References:** CWE-362 (Race Condition)
- **History:** New finding.
- **Consolidated from:** SEC-014 and DEBT-021. Addresses both security (race condition) and tech debt (magic numbers, cargo-culted timing) concerns.

---

### [LOW] SEC-013 — No Confirmation Dialog for Destructive Operations [NEW]
- **Phase:** 6
- **File(s):** `src/renderer/components/ShortcutList.tsx` line 53; `src/renderer/components/HistoryView.tsx` line 19; `src/renderer/components/CategorySidebar.tsx` line 126
- **Code:**
  ```typescript
  <button className="danger" onClick={() => onDelete(shortcut.id)}>Delete</button>
  ```
- **Issue:** Delete shortcut, clear history, and delete category all execute immediately without confirmation. Accidental click causes irreversible data loss.
- **Impact:** Accidental data loss. "Clear History" deletes all 1,000 records with one misclick.
- **Effort:** Quick fix (< 30 min)
- **Fix:** Add `if (!confirm('Are you sure?')) return;` before destructive operations, or implement a custom confirmation modal (leveraging the Modal component from DEBT-004).
- **Fix Impact:** 🟢 Safe
- **References:** CWE-356 (Product UI does not Warn User of Unsafe Actions)
- **History:** New finding.
- **Consolidated from:** SEC-013 and DEBT-026. Addresses both security (unsafe actions) and UX concerns.

---

### [LOW] SEC-018 — Floating Version Ranges in Dependencies [NEW]
- **Phase:** 7
- **File(s):** `package.json` lines 55-63
- **Code:**
  ```json
  "dependencies": {
    "dayjs": "^1.11.20",
    "uiohook-napi": "^1.5.4",
    ...
  }
  ```
- **Issue:** All dependencies use caret ranges. Mitigated by lockfile.
- **Impact:** Low. Risk if lockfile is regenerated.
- **Effort:** Quick fix (< 30 min)
- **Fix:** Pin exact versions for production dependencies, especially `uiohook-napi` (native module).
- **Fix Impact:** 🟢 Safe
- **References:** CWE-1104 (Use of Unmaintained Third-Party Components)
- **History:** New finding.

---

### [LOW] SEC-019 — electron-squirrel-startup Is Minimally Maintained [NEW]
- **Phase:** 7
- **File(s):** `package.json` line 57
- **Code:**
  ```json
  "electron-squirrel-startup": "^1.0.1",
  ```
- **Issue:** Published 2018, minimal updates. Depends on old `debug` 2.x.
- **Impact:** Low. Simple functionality, risk is in transitive dependencies.
- **Effort:** Quick fix (< 30 min)
- **Fix:** Inline the ~10 lines of Squirrel startup handling and remove the dependency.
- **Fix Impact:** 🟡 Caution
- **Fix Notes:** Test Windows installer (Squirrel) create/update/uninstall lifecycle events after inlining.
- **References:** CWE-1104 (Use of Unmaintained Third-Party Components)
- **History:** New finding.

---

### [LOW] SEC-020 — IPC Response Data Not Validated in Renderer [NEW]
- **Phase:** 6
- **File(s):** `src/renderer/hooks/useStore.ts` lines 15-18; `src/renderer/components/ImportExportModal.tsx` lines 21-23
- **Code:**
  ```typescript
  const data = await api.getAll();
  setItems(data);
  ```
- **Issue:** Data from IPC calls is used directly without shape validation. If the store file is corrupted or tampered with, malformed data propagates to the renderer.
- **Impact:** Renderer crash or unpredictable behaviour from corrupted store data.
- **Effort:** Moderate (1-4 hrs)
- **Fix:** Add runtime type validation on IPC responses before setting state.
- **Fix Impact:** 🟢 Safe
- **References:** CWE-20 (Improper Input Validation)
- **History:** New finding.

---

### [LOW] SEC-021 — FormField Object Validation Incomplete in IPC Handler [NEW]
- **Phase:** 3
- **File(s):** `src/main/ipc-handlers.ts` lines 45-48, 81-83
- **Code:**
  ```typescript
  formFields: Array.isArray(d.formFields) ? d.formFields.filter(
    (f: unknown) => f && typeof f === 'object' && isString((f as Record<string, unknown>).name) && isString((f as Record<string, unknown>).label)
  ) : undefined,
  ```
- **Issue:** No length limits on `name`/`label`. `defaultValue` not validated. Unexpected properties pass through.
- **Impact:** Oversized or unexpected data in form fields.
- **Effort:** Quick fix (< 30 min)
- **Fix:** Add length limits, validate `defaultValue`, explicitly construct objects instead of passing through originals.
- **Fix Impact:** 🟢 Safe
- **References:** CWE-20 (Improper Input Validation)
- **History:** New finding.

---

### [LOW] SEC-022 — Mass Assignment Risk in Store Update Functions [NEW]
- **Phase:** 3
- **File(s):** `src/main/store.ts` lines 43-46
- **Code:**
  ```typescript
  shortcuts[index] = { ...shortcuts[index], ...data, updatedAt: new Date().toISOString() };
  ```
- **Issue:** `data` is spread directly without defensive field stripping. If IPC validation regresses, `id` or `createdAt` could be overwritten.
- **Impact:** Low currently due to proper IPC validation. Defence-in-depth concern.
- **Effort:** Quick fix (< 30 min)
- **Fix:** Strip protected fields: `const { id: _id, createdAt: _ca, ...safeData } = data;`
- **Fix Impact:** 🟢 Safe
- **References:** CWE-915 (Improperly Controlled Modification), OWASP A08:2021 Software and Data Integrity Failures
- **History:** New finding.

---

### [LOW] DEBT-004 — Duplicated Modal Overlay Pattern [NEW]
- **Phase:** 2
- **File(s):** `src/renderer/components/ShortcutEditor.tsx` lines 56-57; `src/renderer/components/ImportExportModal.tsx` lines 83-84; `src/renderer/components/FormFieldDialog.tsx` lines 24-26
- **Code:**
  ```tsx
  <div className="modal-overlay" onClick={onCancel}>
    <div className="modal" onClick={(e) => e.stopPropagation()}>
  ```
- **Issue:** Three components repeat modal overlay boilerplate. FormFieldDialog is inconsistent (lacks backdrop-click-to-close).
- **Impact:** Inconsistent UX; duplicated DOM structure.
- **Effort:** Quick fix (< 30 min)
- **Fix:** Extract a reusable `<Modal>` wrapper component.
- **Fix Impact:** 🟢 Safe
- **History:** New finding.

---

### [LOW] DEBT-005 — Magic Number 10000 Repeated for Content Length Limits [NEW]
- **Phase:** 2
- **File(s):** `src/main/expansion-engine.ts` line 39; `src/main/ipc-handlers.ts` line 18; `src/main/index.ts` line 93
- **Code:**
  ```typescript
  const MAX_CLIPBOARD_LENGTH = 10000;
  const MAX_STRING_LENGTH = 10000;
  typeof value === 'string' && value.length <= 10000  // inline, unnamed
  ```
- **Issue:** The value 10000 defined independently in three files.
- **Impact:** Three locations to update if limit changes.
- **Effort:** Quick fix (< 30 min)
- **Fix:** Define `MAX_CONTENT_LENGTH = 10000` in `src/shared/types.ts` and import everywhere.
- **Fix Impact:** 🟢 Safe
- **History:** New finding.

---

### [LOW] DEBT-006 — global.css Is a Single 397-line Monolithic Stylesheet [NEW]
- **Phase:** 7
- **File(s):** `src/renderer/styles/global.css` (397 lines)
- **Code:** Entire file.
- **Issue:** All styles in one file with no modularity.
- **Impact:** Developer friction; risk of unintended cascade effects.
- **Effort:** Moderate (1-4 hrs)
- **Fix:** Split into `reset.css`, `tokens.css`, and component-level CSS files. Or adopt CSS modules.
- **Fix Impact:** 🟡 Caution
- **Fix Notes:** Splitting CSS requires updating webpack config and all component imports. Verify no style regressions visually across all views.
- **History:** New finding.

---

### [LOW] DEBT-008 — Settings State Not Synced Between SettingsPanel and Props [NEW]
- **Phase:** 6
- **File(s):** `src/renderer/components/SettingsPanel.tsx` lines 10-14
- **Code:**
  ```typescript
  const [prefix, setPrefix] = useState(settings.prefix);
  // ...initialized from props, never re-synced
  ```
- **Issue:** Settings copied into local state from props once; never re-synced if parent's `settings` prop changes.
- **Impact:** Potential data staleness.
- **Effort:** Quick fix (< 30 min)
- **Fix:** Add `useEffect` to sync on prop change, or use `key={JSON.stringify(settings)}` to force remount.
- **Fix Impact:** 🟢 Safe
- **History:** New finding.

---

### [LOW] DEBT-014 — No Logging on Critical Keyboard Listener Paths [NEW]
- **Phase:** 4
- **File(s):** `src/main/keyboard-listener.ts` lines 126-221
- **Code:** `handleKeyDown` has no logging.
- **Issue:** Zero observability in the core functionality. Impossible to diagnose expansion failures without ad-hoc logging.
- **Impact:** Very difficult to debug user-reported expansion failures.
- **Effort:** Quick fix (< 30 min)
- **Fix:** Add debug-level logging behind a settings flag.
- **Fix Impact:** 🟢 Safe
- **History:** New finding.

---

### [LOW] DEBT-015 — Inconsistent Naming: `remove` vs `delete` vs `onDelete` [NEW]
- **Phase:** 7
- **File(s):** `src/renderer/hooks/useStore.ts`, `src/renderer/App.tsx`, `src/renderer/components/ShortcutList.tsx`, `src/main/store.ts`
- **Code:**
  ```typescript
  // useStore.ts: remove()
  // App.tsx: handleDeleteShortcut()
  // ShortcutList.tsx: onDelete()
  // store.ts: deleteShortcut()
  ```
- **Issue:** Same operation uses three different naming conventions.
- **Impact:** Minor developer friction.
- **Effort:** Quick fix (< 30 min)
- **Fix:** Standardize on `delete` throughout.
- **Fix Impact:** 🟡 Caution
- **Fix Notes:** Renaming `remove` to `delete` in `useCrudResource` is a keyword conflict in strict mode. Use `deleteItem` or `del` as alias. Search for all references before renaming.
- **History:** New finding.

---

### [LOW] DEBT-016 — Hardcoded Inline Styles Throughout Components [NEW]
- **Phase:** 7
- **File(s):** `src/renderer/components/CategorySidebar.tsx`, `SettingsPanel.tsx`, `HistoryView.tsx`, `ShortcutEditor.tsx` (dozens of inline `style={{}}`)
- **Code:**
  ```tsx
  style={{ width: '100%', padding: '4px 8px' }}
  style={{ fontSize: 12, opacity: 0.5, cursor: 'pointer' }}
  ```
- **Issue:** Dozens of inline style objects recreated on every render instead of CSS classes.
- **Impact:** Maintenance overhead; inconsistent styling; minor perf concern.
- **Effort:** Moderate (1-4 hrs)
- **Fix:** Move to CSS classes. This is a prerequisite for removing `'unsafe-inline'` from CSP (SEC-008).
- **Fix Impact:** 🟢 Safe
- **History:** New finding.

---

### [LOW] DEBT-018 — Dead/Unused Exports [NEW]
- **Phase:** 7
- **File(s):** `src/main/expansion-engine.ts` (ExpansionResult, getEffectiveTrigger re-export); `src/main/keyboard-listener.ts` (isEnabled, clearBuffer); `src/main/store.ts` (export { store })
- **Code:**
  ```typescript
  export interface ExpansionResult { ... }  // never used
  export function isEnabled(): boolean { ... }  // never called
  export { store };  // never imported
  ```
- **Issue:** Multiple exports never consumed. Raw `store` export bypasses accessor pattern.
- **Impact:** Code clutter; misleading API surface; encapsulation leak.
- **Effort:** Quick fix (< 30 min)
- **Fix:** Remove unused exports.
- **Fix Impact:** 🟢 Safe
- **History:** New finding.

---

### [LOW] DEBT-022 — Comments That Restate Code [NEW]
- **Phase:** 7
- **File(s):** `src/main/store.ts` lines 21, 57, 91, 103; `src/main/keyboard-listener.ts` lines 139, 145; `src/main/expansion-engine.ts` line 25
- **Code:**
  ```typescript
  // Handle backspace  <- next line: if (keycode === UiohookKey.Backspace)
  ```
- **Issue:** Several comments merely restate the code, adding no information.
- **Impact:** Lower signal-to-noise ratio.
- **Effort:** Quick fix (< 30 min)
- **Fix:** Remove or replace with meaningful comments.
- **Fix Impact:** 🟢 Safe
- **History:** New finding.

---

### [LOW] DEBT-025 — `showTrayIcon` Setting Validated But Never Used [NEW]
- **Phase:** 7
- **File(s):** `src/shared/types.ts` line 40; `src/main/ipc-handlers.ts` lines 163-164; `src/main/tray.ts`
- **Code:**
  ```typescript
  showTrayIcon: boolean;  // defined, validated, but tray always created
  ```
- **Issue:** Setting defined and validated but has no effect; tray is always created.
- **Impact:** Dead feature; misleading settings field.
- **Effort:** Quick fix (< 30 min)
- **Fix:** Either implement tray visibility toggle or remove the setting.
- **Fix Impact:** 🟢 Safe
- **History:** New finding.

---

### [LOW] PERF-004 — Import Creates Items One at a Time With Sequential IPC Round-Trips [NEW]
- **Phase:** 3
- **File(s):** `src/renderer/components/ImportExportModal.tsx` lines 61-74
- **Code:**
  ```typescript
  for (const category of data.categories) { await window.electronAPI.createCategory(rest); }
  for (const shortcut of data.shortcuts) { await window.electronAPI.createShortcut({...}); }
  ```
- **Issue:** Each item requires a separate IPC round-trip and full store rewrite. 100 shortcuts = 100 IPC calls + 100 disk writes.
- **Impact:** Slow imports; UI appears frozen.
- **Effort:** Moderate (1-4 hrs)
- **Fix:** Add `shortcuts:importBulk` IPC handler for single store write.
- **Fix Impact:** 🟡 Caution
- **Fix Notes:** New IPC handler requires adding to preload API surface. Changes ImportExportModal's calling pattern. Test with various import file sizes.
- **History:** New finding.

---

### [LOW] PERF-005 — useCrudResource Re-fetches Entire Collection After Every Mutation [NEW]
- **Phase:** 6
- **File(s):** `src/renderer/hooks/useStore.ts` lines 25-43
- **Code:**
  ```typescript
  const create = async (data: TCreate) => {
    const created = await api.create(data);
    await refresh();  // Full re-fetch
    return created;
  };
  ```
- **Issue:** Full `getAll` IPC round-trip after every mutation, despite the response containing the created/updated item.
- **Impact:** Extra IPC + deserialization latency after each CRUD op.
- **Effort:** Moderate (1-4 hrs)
- **Fix:** Optimistic local state updates; only full refresh on error.
- **Fix Impact:** 🟡 Caution
- **Fix Notes:** Optimistic updates can show stale data if the mutation partially fails server-side. Test create/update/delete and verify local state matches store state.
- **History:** New finding.

---

### [LOW] PERF-006 — History View Renders All 1000 Records Without Virtualisation [NEW]
- **Phase:** 6
- **File(s):** `src/renderer/components/HistoryView.tsx` lines 57-67
- **Code:**
  ```typescript
  {history.map((record, index) => (
    <tr key={index}>...</tr>
  ))}
  ```
- **Issue:** All records (up to 1000) rendered as DOM nodes. `new Date().toLocaleString()` called per row.
- **Impact:** Slow initial render; high memory with 1000 records.
- **Effort:** Moderate (1-4 hrs)
- **Fix:** Add pagination or virtual scrolling. Pre-format timestamps on load.
- **Fix Impact:** 🟢 Safe
- **History:** New finding.

---

### [LOW] PERF-007 — Duplicate Regex Test and Replace for Each Placeholder [NEW]
- **Phase:** 5
- **File(s):** `src/main/expansion-engine.ts` lines 26-44
- **Code:**
  ```typescript
  if (/\{\{date\}\}/i.test(result)) {
    result = result.replace(/\{\{date\}\}/gi, dayjs().format(settings.dateFormat));
  }
  ```
- **Issue:** Each placeholder scanned twice (test + replace). Regex objects recreated on every call.
- **Impact:** Minor. Doubles regex work per placeholder.
- **Effort:** Quick fix (< 30 min)
- **Fix:** Remove `.test()` guard; use `.replace()` with lazy callback: `result = result.replace(/\{\{date\}\}/gi, () => dayjs().format(settings.dateFormat));`
- **Fix Impact:** 🟢 Safe
- **History:** New finding.

---

### [LOW] PERF-008 — string.split().join() Used Instead of replaceAll [NEW]
- **Phase:** 5
- **File(s):** `src/main/expansion-engine.ts` line 54; `src/main/index.ts` line 95
- **Code:**
  ```typescript
  result = result.split(triggerPattern).join(nestedExpansion);
  ```
- **Issue:** `split().join()` creates intermediate arrays. `replaceAll()` is available in Electron 41's V8.
- **Impact:** Minor. Unnecessary array allocations.
- **Effort:** Quick fix (< 30 min)
- **Fix:** Replace with `result.replaceAll(triggerPattern, nestedExpansion);`
- **Fix Impact:** 🟢 Safe
- **History:** New finding.

---

### [LOW] PERF-009 — deleteCategory Performs Two Separate Store Writes [NEW]
- **Phase:** 5
- **File(s):** `src/main/store.ts` lines 79-88
- **Code:**
  ```typescript
  store.set('categories', filtered);    // Write 1
  store.set('shortcuts', updated);      // Write 2
  ```
- **Issue:** Two separate `store.set()` calls. Crash between writes leaves inconsistent state.
- **Impact:** Two disk writes where one suffices. Minor data integrity risk.
- **Effort:** Quick fix (< 30 min)
- **Fix:** Batch: `store.set({ categories: filtered, shortcuts: updated });`
- **Fix Impact:** 🟢 Safe
- **History:** New finding.

---

### [LOW] PERF-010 — Filtering Shortcuts Re-runs on Every Render Without Memoisation [NEW]
- **Phase:** 6
- **File(s):** `src/renderer/App.tsx` lines 40-47
- **Code:**
  ```typescript
  const filteredShortcuts = shortcuts.filter((s) => { ... });
  ```
- **Issue:** Filter runs on every render. `toLowerCase()` called on searchQuery inside loop.
- **Impact:** Minor unnecessary recomputation.
- **Effort:** Quick fix (< 30 min)
- **Fix:** Wrap in `useMemo`, hoist `toLowerCase()`.
- **Fix Impact:** 🟢 Safe
- **History:** New finding.

---

### [LOW] PERF-011 — getCategoryName Performs Linear Search for Every Shortcut Card [NEW]
- **Phase:** 6
- **File(s):** `src/renderer/components/ShortcutList.tsx` lines 21-25, 33
- **Code:**
  ```typescript
  const category = categories.find((c) => c.id === categoryId);
  ```
- **Issue:** O(N*M) linear search for each shortcut card.
- **Impact:** Minor for typical usage; scales poorly.
- **Effort:** Quick fix (< 30 min)
- **Fix:** Build `Map<string, string>` with `useMemo` for O(1) lookup.
- **Fix Impact:** 🟢 Safe
- **History:** New finding.

---

## Machine-Readable Summary

```json
{
  "report_date": "2026-03-16",
  "project": "Text Expander",
  "version": "1.0.0",
  "reviewer": "Claude Code (Automated Multi-Pass Review)",
  "previous_report": null,
  "scope": "Full review (Security, Tech Debt, Performance)",
  "findings": {
    "critical": 0,
    "high": 3,
    "medium": 16,
    "low": 23,
    "total": 42
  },
  "by_category": {
    "security": 20,
    "tech_debt": 16,
    "performance": 11,
    "note": "Some findings span multiple categories due to merging. Totals reflect deduplicated count."
  },
  "fix_impact": {
    "safe_green": 27,
    "caution_yellow": 15,
    "breaking_red": 0
  },
  "fix_effort": {
    "quick_fix": 26,
    "moderate": 15,
    "significant": 1
  },
  "fix_phases": 7,
  "recurring": 0,
  "resolved_since_last": 0,
  "new_findings": 42,
  "duplicates_merged": 7,
  "findings_before_dedup": 49
}
```
