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

// Shortcuts
export function getAllShortcuts(): Shortcut[] {
  return store.get('shortcuts');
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
  return shortcut;
}

export function updateShortcut(id: string, data: Partial<Shortcut>): Shortcut | null {
  const shortcuts = getAllShortcuts();
  const index = shortcuts.findIndex((s) => s.id === id);
  if (index === -1) return null;
  shortcuts[index] = { ...shortcuts[index], ...data, updatedAt: new Date().toISOString() };
  store.set('shortcuts', shortcuts);
  return shortcuts[index];
}

export function deleteShortcut(id: string): boolean {
  const shortcuts = getAllShortcuts();
  const filtered = shortcuts.filter((s) => s.id !== id);
  if (filtered.length === shortcuts.length) return false;
  store.set('shortcuts', filtered);
  return true;
}

// Categories
export function getAllCategories(): Category[] {
  return store.get('categories');
}

export function createCategory(data: Omit<Category, 'id'>): Category {
  const category: Category = { ...data, id: uuidv4() };
  const categories = getAllCategories();
  categories.push(category);
  store.set('categories', categories);
  return category;
}

export function updateCategory(id: string, data: Partial<Category>): Category | null {
  const categories = getAllCategories();
  const index = categories.findIndex((c) => c.id === id);
  if (index === -1) return null;
  categories[index] = { ...categories[index], ...data };
  store.set('categories', categories);
  return categories[index];
}

export function deleteCategory(id: string): boolean {
  const categories = getAllCategories();
  const filtered = categories.filter((c) => c.id !== id);
  if (filtered.length === categories.length) return false;
  store.set('categories', filtered);
  // Unset categoryId for shortcuts in this category
  const shortcuts = getAllShortcuts();
  const updated = shortcuts.map((s) => (s.categoryId === id ? { ...s, categoryId: null } : s));
  store.set('shortcuts', updated);
  return true;
}

// Settings
export function getSettings(): AppSettings {
  return store.get('settings');
}

export function updateSettings(data: Partial<AppSettings>): AppSettings {
  const settings = getSettings();
  const updated = { ...settings, ...data };
  store.set('settings', updated);
  return updated;
}

// History
export function getAllHistory(): ExpansionRecord[] {
  return store.get('history');
}

export function addHistoryRecord(record: ExpansionRecord): void {
  const history = getAllHistory();
  history.push(record);
  // Keep last 1000 records
  if (history.length > 1000) {
    history.splice(0, history.length - 1000);
  }
  store.set('history', history);
}

export function clearHistory(): void {
  store.set('history', []);
}

export { store };
