import { app, BrowserWindow, globalShortcut, ipcMain } from 'electron';
import { registerIpcHandlers, setMainWindowRef } from './ipc-handlers';
import { createTray, destroyTray } from './tray';
import {
  startKeyboardListener,
  stopKeyboardListener,
  setMainWindow,
  setEnabled,
  undoLastExpansion,
} from './keyboard-listener';
import { getSettings, getAllShortcuts } from './store';
import { resolveExpansion } from './expansion-engine';
import { replaceText } from './text-replacer';

declare const MAIN_WINDOW_WEBPACK_ENTRY: string;
declare const MAIN_WINDOW_PRELOAD_WEBPACK_ENTRY: string;

if (require('electron-squirrel-startup')) {
  app.quit();
}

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

  if (process.env.NODE_ENV === 'development') {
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
    if (!data || typeof data !== 'object') return;
    const d = data as Record<string, unknown>;
    if (typeof d.shortcutId !== 'string' || typeof d.values !== 'object' || !d.values) return;

    const shortcuts = getAllShortcuts();
    const settings = getSettings();
    const shortcut = shortcuts.find((s) => s.id === d.shortcutId);
    if (!shortcut || !shortcut.formFields) return;

    let expandedText = resolveExpansion(shortcut.expansion, shortcuts, settings);

    // Only substitute values for declared form fields
    const allowedFields = new Set(shortcut.formFields.map((f) => f.name));
    const values = d.values as Record<string, unknown>;
    for (const [name, value] of Object.entries(values)) {
      if (allowedFields.has(name) && typeof value === 'string' && value.length <= 10000) {
        expandedText = expandedText.split(`{{${name}}}`).join(value);
      }
    }

    replaceText(expandedText, 0);
  });
}

app.on('ready', () => {
  registerIpcHandlers();
  createWindow();

  if (mainWindow) {
    createTray(mainWindow);
  }

  // Start global keyboard listener
  startKeyboardListener();
  registerUndoHotkey();
  setupLaunchOnStartup();
  setupFormFieldHandler();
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
