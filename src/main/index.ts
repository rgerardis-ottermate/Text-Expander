import { app, BrowserWindow, globalShortcut, ipcMain, powerMonitor, session } from 'electron';
import { updateElectronApp, UpdateSourceType } from 'update-electron-app';
import { registerIpcHandlers, assertObject, setMainWindowRef } from './ipc-handlers';
import { createTray, destroyTray } from './tray';
import {
  startKeyboardListener,
  stopKeyboardListener,
  restartKeyboardListener,
  setMainWindow,
  setEnabled,
  undoLastExpansion,
} from './keyboard-listener';
import { getSettings, getAllShortcuts, flushHistory } from './store';
import { resolveExpansion, resolveFormFields } from './expansion-engine';
import { replaceText } from './text-replacer';
import * as path from 'path';
import { spawn } from 'child_process';

declare const MAIN_WINDOW_WEBPACK_ENTRY: string;
declare const MAIN_WINDOW_PRELOAD_WEBPACK_ENTRY: string;

// Handle Squirrel.Windows installer events (inlined from electron-squirrel-startup).
// During install/update/uninstall, Squirrel passes a command-line flag and the app
// should create/remove shortcuts via Update.exe, then quit immediately.
if (process.platform === 'win32') {
  const squirrelCommand = process.argv[1];
  const target = path.basename(process.execPath);
  const updateExe = path.resolve(path.dirname(process.execPath), '..', 'Update.exe');

  const spawnUpdate = (args: string[]): void => {
    spawn(updateExe, args, { detached: true }).on('close', () => app.quit());
  };

  if (squirrelCommand === '--squirrel-install' || squirrelCommand === '--squirrel-updated') {
    spawnUpdate([`--createShortcut=${target}`]);
  } else if (squirrelCommand === '--squirrel-uninstall') {
    spawnUpdate([`--removeShortcut=${target}`]);
  } else if (squirrelCommand === '--squirrel-obsolete') {
    app.quit();
  }
}

const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  process.exit(0);
}

app.on('second-instance', () => {
  // A second launch was attempted — surface the existing window
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.show();
    mainWindow.focus();
  }
});

let mainWindow: BrowserWindow | null = null;

const createWindow = (): void => {
  mainWindow = new BrowserWindow({
    height: 700,
    width: 1000,
    minWidth: 800,
    minHeight: 600,
    title: 'Text Expander',
    webPreferences: {
      preload: MAIN_WINDOW_PRELOAD_WEBPACK_ENTRY,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  mainWindow.loadURL(MAIN_WINDOW_WEBPACK_ENTRY);

  if (!app.isPackaged) {
    mainWindow.webContents.openDevTools();
  }

  mainWindow.on('close', (event) => {
    event.preventDefault();
    mainWindow?.hide();
  });

  setMainWindow(mainWindow);
  setMainWindowRef(mainWindow);
};

function registerUndoHotkey(): void {
  const settings = getSettings();
  const hotkeyStr = settings.undoHotkey;

  // Convert our format (Ctrl+Shift+Z) to Electron accelerator format
  try {
    globalShortcut.register(hotkeyStr, () => {
      undoLastExpansion();
    });
  } catch (e) {
    console.error('Failed to register undo hotkey:', hotkeyStr, e);
  }
}

function setupLaunchOnStartup(): void {
  const settings = getSettings();
  app.setLoginItemSettings({
    openAtLogin: settings.launchOnStartup,
  });
}

// Handle form field responses from renderer
function setupFormFieldHandler(): void {
  ipcMain.on('formField:response', (event, data: unknown) => {
    // Validate sender
    if (event.sender !== mainWindow?.webContents) return;
    // Validate incoming data
    let d: Record<string, unknown>;
    try {
      d = assertObject(data, 'formField response');
    } catch {
      return;
    }
    if (typeof d.shortcutId !== 'string' || typeof d.values !== 'object' || !d.values) return;

    const shortcuts = getAllShortcuts();
    const settings = getSettings();
    const shortcut = shortcuts.find((s) => s.id === d.shortcutId);
    if (!shortcut || !shortcut.formFields) return;

    const expandedText = resolveExpansion(shortcut.expansion, shortcuts, settings);

    // Only substitute values for declared form fields
    const allowedFields = new Set(shortcut.formFields.map((f) => f.name));
    const values = d.values as Record<string, unknown>;
    // Filter to only string values before passing to resolveFormFields
    const stringValues: Record<string, string> = {};
    for (const [name, value] of Object.entries(values)) {
      if (typeof value === 'string') {
        stringValues[name] = value;
      }
    }
    const finalText = resolveFormFields(expandedText, stringValues, allowedFields);

    replaceText(finalText, 0)
      .catch(err => console.error('Text replacement failed:', err));
  });
}

app.on('ready', () => {
  registerIpcHandlers();
  createWindow();

  session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
    callback({
      responseHeaders: {
        ...details.responseHeaders,
        'X-Content-Type-Options': ['nosniff'],
        'X-Frame-Options': ['DENY'],
      },
    });
  });

  if (mainWindow) {
    createTray(mainWindow);
  }

  // Start global keyboard listener
  startKeyboardListener();
  registerUndoHotkey();
  setupLaunchOnStartup();
  setupFormFieldHandler();

  // Re-arm the native keyboard hook after system sleep or screen lock.
  // uiohook-napi can lose its hook across these events, leaving the app
  // running but deaf to keystrokes until manually restarted.
  powerMonitor.on('resume', restartKeyboardListener);
  powerMonitor.on('unlock-screen', restartKeyboardListener);

  // Check for updates (only in production builds). update-electron-app
  // uses Electron's built-in Squirrel.Windows-compatible autoUpdater and
  // pulls release manifests from update.electronjs.org, which mirrors the
  // GitHub Releases for this repo.
  if (app.isPackaged) {
    const updateLogger = {
      log: (m: string) => console.log('[updater]', m),
      info: (m: string) => console.info('[updater]', m),
      warn: (m: string) => console.warn('[updater]', m),
      error: (m: string) => console.error('[updater]', m),
    };
    updateElectronApp({
      updateSource: {
        type: UpdateSourceType.ElectronPublicUpdateService,
        repo: 'rgerardis-ottermate/Text-Expander',
      },
      logger: updateLogger,
    });
  }
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});

app.on('before-quit', () => {
  flushHistory();
  stopKeyboardListener();
  globalShortcut.unregisterAll();
  destroyTray();
  if (mainWindow) {
    mainWindow.removeAllListeners('close');
    mainWindow.close();
  }
});

// Re-register hotkey and update startup settings when settings change
ipcMain.on('settings:changed', (event) => {
  if (event.sender !== mainWindow?.webContents) return;
  globalShortcut.unregisterAll();
  registerUndoHotkey();
  setupLaunchOnStartup();
});
