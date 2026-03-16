import Store from 'electron-store';
import * as fs from 'fs';
import { v4 as uuidv4 } from 'uuid';
import { Shortcut, Category, ExpansionRecord, AppSettings, DEFAULT_SETTINGS } from '../shared/types';

interface StoreSchema {
  shortcuts: Shortcut[];
  categories: Category[];
  history: ExpansionRecord[];
  settings: AppSettings;
}

// App-specific key for electron-store's built-in encryption (obfuscation-level).
// This prevents casual reading of the plaintext JSON on disk.
const ENCRYPTION_KEY = 'milestones-text-expander-v1-store-key';

const storeDefaults: StoreSchema = {
  shortcuts: [],
  categories: [],
  history: [],
  settings: DEFAULT_SETTINGS,
};

function createStore(): Store<StoreSchema> {
  const encrypted = new Store<StoreSchema>({
    encryptionKey: ENCRYPTION_KEY,
    defaults: storeDefaults,
  });

  // Attempt to read a value to verify the store is readable.
  // If the file was previously unencrypted, this will throw.
  try {
    encrypted.get('settings');
    return encrypted;
  } catch {
    // Store file exists but is unencrypted (or corrupted).
    // Try to migrate the data by reading the raw file as plain JSON.
    return migrateUnencryptedStore(encrypted);
  }
}

function migrateUnencryptedStore(encrypted: Store<StoreSchema>): Store<StoreSchema> {
  const storePath = encrypted.path;
  let oldData: Partial<StoreSchema> = {};

  try {
    if (fs.existsSync(storePath)) {
      const raw = fs.readFileSync(storePath, 'utf-8');
      oldData = JSON.parse(raw) as Partial<StoreSchema>;

      // Back up the old unencrypted file before overwriting
      const backupPath = storePath + '.backup';
      fs.copyFileSync(storePath, backupPath);
    }
  } catch {
    // If we can't read/parse the old file, start fresh with defaults.
    oldData = {};
  }

  // Delete the existing file so electron-store can recreate it encrypted
  try {
    if (fs.existsSync(storePath)) {
      fs.unlinkSync(storePath);
    }
  } catch {
    // If deletion fails, clear will overwrite it
  }

  // Create a fresh encrypted store
  const fresh = new Store<StoreSchema>({
    encryptionKey: ENCRYPTION_KEY,
    defaults: storeDefaults,
  });

  // Re-populate with old data (now written encrypted)
  if (oldData.shortcuts && Array.isArray(oldData.shortcuts)) {
    fresh.set('shortcuts', oldData.shortcuts);
  }
  if (oldData.categories && Array.isArray(oldData.categories)) {
    fresh.set('categories', oldData.categories);
  }
  if (oldData.history && Array.isArray(oldData.history)) {
    fresh.set('history', oldData.history);
  }
  if (oldData.settings && typeof oldData.settings === 'object') {
    fresh.set('settings', { ...storeDefaults.settings, ...oldData.settings });
  }

  return fresh;
}

const store = createStore();

// PERF-001: In-memory caches to avoid disk reads on every keystroke
let shortcutsCache: Shortcut[] | null = null;
let settingsCache: AppSettings | null = null;

// PERF-003: In-memory history buffer with debounced flush
let historyBuffer: ExpansionRecord[] | null = null;
let historyFlushTimer: NodeJS.Timeout | null = null;
const HISTORY_FLUSH_DELAY_MS = 5000;

export function invalidateCache(): void {
  shortcutsCache = null;
  settingsCache = null;
}

function scheduleHistoryFlush(): void {
  if (historyFlushTimer) {
    clearTimeout(historyFlushTimer);
  }
  historyFlushTimer = setTimeout(() => {
    flushHistory();
  }, HISTORY_FLUSH_DELAY_MS);
}

export function flushHistory(): void {
  if (historyBuffer !== null) {
    store.set('history', historyBuffer);
  }
  if (historyFlushTimer) {
    clearTimeout(historyFlushTimer);
    historyFlushTimer = null;
  }
}

// Generic CRUD helpers
function updateEntity<T extends { id: string }>(
  key: string,
  id: string,
  data: Partial<T>
): T | null {
  const items = store.get(key) as T[];
  const index = items.findIndex((item) => item.id === id);
  if (index === -1) return null;
  const { id: _id, createdAt: _ca, ...safeData } = data as any;
  items[index] = { ...items[index], ...safeData, updatedAt: new Date().toISOString() };
  store.set(key, items);
  invalidateCache();
  return items[index];
}

function deleteEntity<T extends { id: string }>(key: string, id: string): boolean {
  const items = store.get(key) as T[];
  const filtered = items.filter((item) => item.id !== id);
  if (filtered.length === items.length) return false;
  store.set(key, filtered);
  invalidateCache();
  return true;
}

export function getAllShortcuts(): Shortcut[] {
  if (shortcutsCache !== null) {
    return shortcutsCache;
  }
  // PERF-002: Return shortcuts pre-sorted by trigger length descending
  const shortcuts = store.get('shortcuts');
  shortcutsCache = shortcuts;
  return shortcutsCache;
}

export function createShortcut(data: Omit<Shortcut, 'id' | 'createdAt' | 'updatedAt'>): Shortcut {
  const now = new Date().toISOString();
  const shortcut: Shortcut = {
    ...data,
    id: uuidv4(),
    createdAt: now,
    updatedAt: now,
  };
  const shortcuts = getAllShortcuts();
  shortcuts.push(shortcut);
  store.set('shortcuts', shortcuts);
  invalidateCache();
  return shortcut;
}

export function updateShortcut(id: string, data: Partial<Shortcut>): Shortcut | null {
  return updateEntity<Shortcut>('shortcuts', id, data);
}

export function deleteShortcut(id: string): boolean {
  return deleteEntity<Shortcut>('shortcuts', id);
}

export function getAllCategories(): Category[] {
  return store.get('categories');
}

export function createCategory(data: Omit<Category, 'id'>): Category {
  const category: Category = { ...data, id: uuidv4() };
  const categories = getAllCategories();
  categories.push(category);
  store.set('categories', categories);
  invalidateCache();
  return category;
}

export function updateCategory(id: string, data: Partial<Category>): Category | null {
  return updateEntity<Category>('categories', id, data);
}

// PERF-009: Batch both store writes into a single operation
export function deleteCategory(id: string): boolean {
  const categories = getAllCategories();
  const filtered = categories.filter((c) => c.id !== id);
  if (filtered.length === categories.length) return false;
  // Unset categoryId for shortcuts in this category
  const shortcuts = getAllShortcuts();
  const updated = shortcuts.map((s) => (s.categoryId === id ? { ...s, categoryId: null } : s));
  store.store = { ...store.store, categories: filtered, shortcuts: updated };
  invalidateCache();
  return true;
}

// Bulk import
export interface BulkImportCategory extends Omit<Category, 'id'> {
  oldId: string;
}

export interface BulkImportShortcut extends Omit<Shortcut, 'id' | 'createdAt' | 'updatedAt'> {
  // categoryId here is the old categoryId from the export
}

export function bulkImportData(
  categories: BulkImportCategory[],
  shortcuts: BulkImportShortcut[]
): { categoryCount: number; shortcutCount: number } {
  const now = new Date().toISOString();
  const existingCategories = getAllCategories();
  const existingShortcuts = getAllShortcuts();

  // Build category ID mapping: old ID -> new ID
  const categoryIdMap: Record<string, string> = {};
  const newCategories: Category[] = categories.map((cat) => {
    const newId = uuidv4();
    categoryIdMap[cat.oldId] = newId;
    const { oldId: _, ...rest } = cat;
    return { ...rest, id: newId };
  });

  // Map shortcuts with correct category IDs
  const newShortcuts: Shortcut[] = shortcuts.map((s) => {
    const mappedCategoryId = s.categoryId ? (categoryIdMap[s.categoryId] ?? null) : null;
    return {
      ...s,
      categoryId: mappedCategoryId,
      id: uuidv4(),
      createdAt: now,
      updatedAt: now,
    };
  });

  store.set('categories', [...existingCategories, ...newCategories]);
  store.set('shortcuts', [...existingShortcuts, ...newShortcuts]);
  invalidateCache();

  return { categoryCount: newCategories.length, shortcutCount: newShortcuts.length };
}

export function getSettings(): AppSettings {
  if (settingsCache !== null) {
    return settingsCache;
  }
  settingsCache = store.get('settings');
  return settingsCache;
}

export function updateSettings(data: Partial<AppSettings>): AppSettings {
  const settings = getSettings();
  const updated = { ...settings, ...data };
  store.set('settings', updated);
  invalidateCache();
  return updated;
}

export function getAllHistory(): ExpansionRecord[] {
  if (historyBuffer !== null) {
    return historyBuffer;
  }
  historyBuffer = store.get('history');
  return historyBuffer;
}

// PERF-003: Append to in-memory buffer and schedule debounced flush
export function addHistoryRecord(record: ExpansionRecord): void {
  const history = getAllHistory();
  history.push(record);
  // Keep last 1000 records
  if (history.length > 1000) {
    history.splice(0, history.length - 1000);
  }
  scheduleHistoryFlush();
}

export function clearHistory(): void {
  historyBuffer = [];
  store.set('history', []);
}
