# Text Expander

A system-wide text expander for Windows. Type a short trigger anywhere and have it replaced with a longer snippet — boilerplate replies, email signatures, code templates, addresses, whatever you type often.

Built with Electron, React, and TypeScript. Runs in the system tray and listens for keystrokes globally via a native keyboard hook.

## Features

- **System-wide expansion** — works in any Windows application, not just the editor window
- **Customizable prefix** — default trigger prefix is `;;` (e.g. `;;addr`), configurable or disabled per shortcut
- **Dynamic placeholders** — `{{date}}`, `{{time}}`, `{{datetime}}`, `{{clipboard}}`
- **Form fields** — prompt for values at expansion time with `{{fieldName}}` placeholders
- **Nested shortcuts** — reference one shortcut from inside another with `{{trigger}}`
- **Categories** — organize shortcuts into groups
- **Case matching** — optionally mirror the casing of the typed trigger (`HELLO` → `HOWDY`)
- **Expansion history** — review recent expansions
- **Import / export** — move shortcut libraries between machines as JSON
- **Undo hotkey** — revert the last expansion (default `Ctrl+Shift+Z`)
- **Launch on startup** — optional
- **Auto-update** — production builds check for new releases via `update.electronjs.org`
- **System tray** — hide to tray and keep running in the background

## Install

Download the latest `TextExpanderSetup.exe` from the [Releases](https://github.com/rgerardis-ottermate/Text-Expander/releases) page and run it. The app registers itself with Squirrel and will auto-update on future launches.

## Usage

1. Launch Text Expander — it minimizes to the system tray.
2. Open the main window from the tray icon.
3. Create a shortcut: set a trigger (e.g. `addr`), write the expansion text, optionally add form fields or a category.
4. Type `;;addr` in any application. The trigger is replaced with your expansion.

### Placeholders

| Placeholder | Resolves to |
| --- | --- |
| `{{date}}` | Current date (format configurable in settings) |
| `{{time}}` | Current time, `HH:mm:ss` |
| `{{datetime}}` | Date and time combined |
| `{{clipboard}}` | Current clipboard text (trimmed to 10 000 chars, control chars stripped) |
| `{{trigger}}` | Expansion of another shortcut with that trigger (nested — use `{{;;trigger}}` if the referenced shortcut requires the prefix) |
| `{{fieldName}}` | Value from a form field defined on the shortcut |

## Development

Requires Node.js 20 (matches CI — see `.github/workflows/release.yml`) and Windows (the native keyboard hook is Windows-only in practice).

```bash
npm install
npm start       # launch in dev mode with DevTools
npm run lint    # ESLint
npm run make    # produce an installer in ./out
npm run publish # build and publish a release to GitHub
```

### Project layout

```
src/
  main/                  Electron main process
    index.ts             App entry, window + lifecycle
    keyboard-listener.ts Native uiohook-based listener
    expansion-engine.ts  Trigger matching + placeholder resolution
    text-replacer.ts     Sends backspaces + types replacement
    store.ts             electron-store persistence
    ipc-handlers.ts      Validated IPC handlers
    tray.ts              System tray menu
  renderer/              React UI (shortcut editor, settings, history)
  shared/types.ts        Shared types between main and renderer
  preload.ts             Context-isolated preload bridge
```

The keyboard listener runs entirely in the main process. The renderer talks to it only over a locked-down IPC surface declared in `src/shared/types.ts`.

## Building a release

Tag a new version and push — the `Release` GitHub Actions workflow (`.github/workflows/release.yml`) builds the installer and uploads it to a GitHub Release. Installed clients pick up the update on next launch via `update-electron-app`.

## License

MIT
