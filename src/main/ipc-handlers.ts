import { ipcMain, BrowserWindow, IpcMainInvokeEvent } from 'electron';
import {
  getAllShortcuts,
  createShortcut,
  updateShortcut,
  deleteShortcut,
  getAllCategories,
  createCategory,
  updateCategory,
  deleteCategory,
  getSettings,
  updateSettings,
  getAllHistory,
  clearHistory,
} from './store';
import { Shortcut, Category, AppSettings } from '../shared/types';

let mainWindowRef: BrowserWindow | null = null;

export function setMainWindowRef(win: BrowserWindow | null): void {
  mainWindowRef = win;
}

function isValidSender(event: IpcMainInvokeEvent): boolean {
  return event.sender === mainWindowRef?.webContents;
}

const MAX_STRING_LENGTH = 10000;
const MAX_TRIGGER_LENGTH = 200;
const VALID_HOTKEY_PATTERN = /^(Ctrl|Alt|Shift|Meta|Super|Command|Cmd)(\+(Ctrl|Alt|Shift|Meta|Super|Command|Cmd))*\+[A-Za-z0-9]$/;

function isString(val: unknown): val is string {
  return typeof val === 'string';
}

function validateShortcutData(data: unknown): Omit<Shortcut, 'id' | 'createdAt' | 'updatedAt'> {
  if (!data || typeof data !== 'object') {
    throw new Error('Invalid shortcut data');
  }
  const d = data as Record<string, unknown>;

  if (!isString(d.trigger) || d.trigger.length === 0 || d.trigger.length > MAX_TRIGGER_LENGTH) {
    throw new Error('Invalid trigger');
  }
  if (!isString(d.expansion) || d.expansion.length > MAX_STRING_LENGTH) {
    throw new Error('Invalid expansion');
  }

  return {
    trigger: d.trigger,
    expansion: d.expansion,
    categoryId: isString(d.categoryId) ? d.categoryId : null,
    requiresPrefix: typeof d.requiresPrefix === 'boolean' ? d.requiresPrefix : true,
    caseSensitive: typeof d.caseSensitive === 'boolean' ? d.caseSensitive : false,
    formFields: Array.isArray(d.formFields) ? d.formFields.filter(
      (f: unknown) => f && typeof f === 'object' && isString((f as Record<string, unknown>).name) && isString((f as Record<string, unknown>).label)
    ) : undefined,
  };
}

function validateShortcutUpdate(data: unknown): Partial<Omit<Shortcut, 'id' | 'createdAt' | 'updatedAt'>> {
  if (!data || typeof data !== 'object') {
    throw new Error('Invalid update data');
  }
  const d = data as Record<string, unknown>;
  const result: Record<string, unknown> = {};

  // Only allow safe fields through
  if (d.trigger !== undefined) {
    if (!isString(d.trigger) || d.trigger.length === 0 || d.trigger.length > MAX_TRIGGER_LENGTH) {
      throw new Error('Invalid trigger');
    }
    result.trigger = d.trigger;
  }
  if (d.expansion !== undefined) {
    if (!isString(d.expansion) || d.expansion.length > MAX_STRING_LENGTH) {
      throw new Error('Invalid expansion');
    }
    result.expansion = d.expansion;
  }
  if (d.categoryId !== undefined) {
    result.categoryId = isString(d.categoryId) ? d.categoryId : null;
  }
  if (d.requiresPrefix !== undefined) {
    result.requiresPrefix = Boolean(d.requiresPrefix);
  }
  if (d.caseSensitive !== undefined) {
    result.caseSensitive = Boolean(d.caseSensitive);
  }
  if (d.formFields !== undefined) {
    result.formFields = Array.isArray(d.formFields) ? d.formFields.filter(
      (f: unknown) => f && typeof f === 'object' && isString((f as Record<string, unknown>).name) && isString((f as Record<string, unknown>).label)
    ) : undefined;
  }

  return result as Partial<Omit<Shortcut, 'id' | 'createdAt' | 'updatedAt'>>;
}

function validateCategoryData(data: unknown): Omit<Category, 'id'> {
  if (!data || typeof data !== 'object') {
    throw new Error('Invalid category data');
  }
  const d = data as Record<string, unknown>;
  if (!isString(d.name) || d.name.length === 0 || d.name.length > 200) {
    throw new Error('Invalid category name');
  }
  return {
    name: d.name,
    color: isString(d.color) ? d.color : undefined,
    parentId: isString(d.parentId) ? d.parentId : null,
  };
}

function validateCategoryUpdate(data: unknown): Partial<Omit<Category, 'id'>> {
  if (!data || typeof data !== 'object') {
    throw new Error('Invalid update data');
  }
  const d = data as Record<string, unknown>;
  const result: Record<string, unknown> = {};

  if (d.name !== undefined) {
    if (!isString(d.name) || d.name.length === 0 || d.name.length > 200) {
      throw new Error('Invalid category name');
    }
    result.name = d.name;
  }
  if (d.color !== undefined) {
    result.color = isString(d.color) ? d.color : undefined;
  }
  if (d.parentId !== undefined) {
    result.parentId = isString(d.parentId) ? d.parentId : null;
  }

  return result as Partial<Omit<Category, 'id'>>;
}

function validateSettingsUpdate(data: unknown): Partial<AppSettings> {
  if (!data || typeof data !== 'object') {
    throw new Error('Invalid settings data');
  }
  const d = data as Record<string, unknown>;
  const result: Record<string, unknown> = {};

  if (d.prefix !== undefined) {
    if (!isString(d.prefix) || d.prefix.length > 20) {
      throw new Error('Invalid prefix');
    }
    result.prefix = d.prefix;
  }
  if (d.dateFormat !== undefined) {
    if (!isString(d.dateFormat) || d.dateFormat.length > 50) {
      throw new Error('Invalid date format');
    }
    result.dateFormat = d.dateFormat;
  }
  if (d.maxNestingDepth !== undefined) {
    const depth = Number(d.maxNestingDepth);
    if (!Number.isInteger(depth) || depth < 1 || depth > 20) {
      throw new Error('maxNestingDepth must be an integer between 1 and 20');
    }
    result.maxNestingDepth = depth;
  }
  if (d.undoHotkey !== undefined) {
    if (!isString(d.undoHotkey) || !VALID_HOTKEY_PATTERN.test(d.undoHotkey)) {
      throw new Error('Invalid hotkey format');
    }
    result.undoHotkey = d.undoHotkey;
  }
  if (d.launchOnStartup !== undefined) {
    result.launchOnStartup = Boolean(d.launchOnStartup);
  }
  if (d.showTrayIcon !== undefined) {
    result.showTrayIcon = Boolean(d.showTrayIcon);
  }
  if (d.expansionDelay !== undefined) {
    const delay = Number(d.expansionDelay);
    if (!Number.isFinite(delay) || delay < 0 || delay > 5000) {
      throw new Error('Invalid expansion delay');
    }
    result.expansionDelay = delay;
  }

  return result as Partial<AppSettings>;
}

function validateId(id: unknown): string {
  if (!isString(id) || id.length === 0 || id.length > 100) {
    throw new Error('Invalid ID');
  }
  return id;
}

export function registerIpcHandlers(): void {
  // Shortcuts
  ipcMain.handle('shortcuts:getAll', (event) => {
    if (!isValidSender(event)) return;
    return getAllShortcuts();
  });
  ipcMain.handle('shortcuts:create', (event, data) => {
    if (!isValidSender(event)) return;
    return createShortcut(validateShortcutData(data));
  });
  ipcMain.handle('shortcuts:update', (event, id, data) => {
    if (!isValidSender(event)) return;
    return updateShortcut(validateId(id), validateShortcutUpdate(data));
  });
  ipcMain.handle('shortcuts:delete', (event, id) => {
    if (!isValidSender(event)) return;
    return deleteShortcut(validateId(id));
  });

  // Categories
  ipcMain.handle('categories:getAll', (event) => {
    if (!isValidSender(event)) return;
    return getAllCategories();
  });
  ipcMain.handle('categories:create', (event, data) => {
    if (!isValidSender(event)) return;
    return createCategory(validateCategoryData(data));
  });
  ipcMain.handle('categories:update', (event, id, data) => {
    if (!isValidSender(event)) return;
    return updateCategory(validateId(id), validateCategoryUpdate(data));
  });
  ipcMain.handle('categories:delete', (event, id) => {
    if (!isValidSender(event)) return;
    return deleteCategory(validateId(id));
  });

  // Settings
  ipcMain.handle('settings:get', (event) => {
    if (!isValidSender(event)) return;
    return getSettings();
  });
  ipcMain.handle('settings:update', (event, data) => {
    if (!isValidSender(event)) return;
    return updateSettings(validateSettingsUpdate(data));
  });

  // History
  ipcMain.handle('history:getAll', (event) => {
    if (!isValidSender(event)) return;
    return getAllHistory();
  });
  ipcMain.handle('history:clear', (event) => {
    if (!isValidSender(event)) return;
    return clearHistory();
  });
}
