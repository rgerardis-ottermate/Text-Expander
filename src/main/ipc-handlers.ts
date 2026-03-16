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
  bulkImportData,
  BulkImportCategory,
  BulkImportShortcut,
} from './store';
import { Shortcut, Category, AppSettings, FormField, MAX_CONTENT_LENGTH } from '../shared/types';

const MAX_IMPORT_CATEGORIES = 100;
const MAX_IMPORT_SHORTCUTS = 500;

let mainWindowRef: BrowserWindow | null = null;

export function setMainWindowRef(win: BrowserWindow | null): void {
  mainWindowRef = win;
}

function isValidSender(event: IpcMainInvokeEvent): boolean {
  return event.sender === mainWindowRef?.webContents;
}
const MAX_TRIGGER_LENGTH = 200;
const VALID_HOTKEY_PATTERN = /^(Ctrl|Alt|Shift|Meta|Super|Command|Cmd)(\+(Ctrl|Alt|Shift|Meta|Super|Command|Cmd))*\+[A-Za-z0-9]$/;
const VALID_COLOR_PATTERN = /^#[0-9a-fA-F]{3,8}$/;

function isString(val: unknown): val is string {
  return typeof val === 'string';
}

export function assertObject(data: unknown, label: string): Record<string, unknown> {
  if (!data || typeof data !== 'object') {
    throw new Error(`Invalid ${label} data`);
  }
  return data as Record<string, unknown>;
}

function validateFormFields(raw: unknown): FormField[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const result: FormField[] = [];
  for (const f of raw) {
    if (!f || typeof f !== 'object') continue;
    const obj = f as Record<string, unknown>;
    if (!isString(obj.name) || obj.name.length === 0 || obj.name.length > 100) continue;
    if (!isString(obj.label) || obj.label.length === 0 || obj.label.length > 200) continue;
    const field: FormField = { name: obj.name, label: obj.label };
    if (obj.defaultValue !== undefined) {
      if (isString(obj.defaultValue) && obj.defaultValue.length <= MAX_CONTENT_LENGTH) {
        field.defaultValue = obj.defaultValue;
      }
    }
    result.push(field);
  }
  return result.length > 0 ? result : undefined;
}

function validateShortcutData(data: unknown): Omit<Shortcut, 'id' | 'createdAt' | 'updatedAt'> {
  const d = assertObject(data, 'shortcut');

  if (!isString(d.trigger) || d.trigger.length === 0 || d.trigger.length > MAX_TRIGGER_LENGTH) {
    throw new Error('Invalid trigger');
  }
  if (!isString(d.expansion) || d.expansion.length > MAX_CONTENT_LENGTH) {
    throw new Error('Invalid expansion');
  }

  return {
    trigger: d.trigger,
    expansion: d.expansion,
    categoryId: isString(d.categoryId) ? d.categoryId : null,
    requiresPrefix: typeof d.requiresPrefix === 'boolean' ? d.requiresPrefix : true,
    caseSensitive: typeof d.caseSensitive === 'boolean' ? d.caseSensitive : false,
    formFields: validateFormFields(d.formFields),
  };
}

function validateShortcutUpdate(data: unknown): Partial<Omit<Shortcut, 'id' | 'createdAt' | 'updatedAt'>> {
  const d = assertObject(data, 'update');
  const result: Record<string, unknown> = {};

  // Only allow safe fields through
  if (d.trigger !== undefined) {
    if (!isString(d.trigger) || d.trigger.length === 0 || d.trigger.length > MAX_TRIGGER_LENGTH) {
      throw new Error('Invalid trigger');
    }
    result.trigger = d.trigger;
  }
  if (d.expansion !== undefined) {
    if (!isString(d.expansion) || d.expansion.length > MAX_CONTENT_LENGTH) {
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
    result.formFields = validateFormFields(d.formFields);
  }

  return result as Partial<Omit<Shortcut, 'id' | 'createdAt' | 'updatedAt'>>;
}

function validateColor(color: unknown): string | undefined {
  if (!isString(color)) return undefined;
  if (!VALID_COLOR_PATTERN.test(color)) {
    throw new Error('Invalid color format');
  }
  return color;
}

function validateCategoryData(data: unknown): Omit<Category, 'id'> {
  const d = assertObject(data, 'category');
  if (!isString(d.name) || d.name.length === 0 || d.name.length > 200) {
    throw new Error('Invalid category name');
  }
  return {
    name: d.name,
    color: validateColor(d.color),
    parentId: isString(d.parentId) ? d.parentId : null,
  };
}

function validateCategoryUpdate(data: unknown): Partial<Omit<Category, 'id'>> {
  const d = assertObject(data, 'update');
  const result: Record<string, unknown> = {};

  if (d.name !== undefined) {
    if (!isString(d.name) || d.name.length === 0 || d.name.length > 200) {
      throw new Error('Invalid category name');
    }
    result.name = d.name;
  }
  if (d.color !== undefined) {
    result.color = validateColor(d.color);
  }
  if (d.parentId !== undefined) {
    result.parentId = isString(d.parentId) ? d.parentId : null;
  }

  return result as Partial<Omit<Category, 'id'>>;
}

function validateSettingsUpdate(data: unknown): Partial<AppSettings> {
  const d = assertObject(data, 'settings');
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

  // Bulk import
  ipcMain.handle('data:importBulk', (event, data: unknown) => {
    if (!isValidSender(event)) return;
    const d = assertObject(data, 'import');

    if (!Array.isArray(d.categories) || !Array.isArray(d.shortcuts)) {
      throw new Error('Invalid import data: categories and shortcuts must be arrays');
    }

    if (d.categories.length > MAX_IMPORT_CATEGORIES) {
      throw new Error(`Too many categories: max ${MAX_IMPORT_CATEGORIES}`);
    }
    if (d.shortcuts.length > MAX_IMPORT_SHORTCUTS) {
      throw new Error(`Too many shortcuts: max ${MAX_IMPORT_SHORTCUTS}`);
    }

    // Validate and build category list with old IDs for mapping
    const validatedCategories: BulkImportCategory[] = [];
    for (const raw of d.categories) {
      const cat = assertObject(raw, 'category');
      const oldId = isString(cat.id) ? cat.id : '';
      const validated = validateCategoryData(raw);
      validatedCategories.push({ ...validated, oldId });
    }

    // Validate shortcuts, preserving original categoryId for mapping
    const validatedShortcuts: BulkImportShortcut[] = [];
    for (const raw of d.shortcuts) {
      const obj = assertObject(raw, 'shortcut');
      const originalCategoryId = isString(obj.categoryId) ? obj.categoryId : null;
      const validated = validateShortcutData(raw);
      validatedShortcuts.push({ ...validated, categoryId: originalCategoryId });
    }

    return bulkImportData(validatedCategories, validatedShortcuts);
  });
}
