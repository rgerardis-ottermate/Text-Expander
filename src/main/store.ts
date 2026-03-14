import Store from 'electron-store';
import { v4 as uuidv4 } from 'uuid';
import { Shortcut, Category, ExpansionRecord, AppSettings, DEFAULT_SETTINGS } from '../shared/types';

interface StoreSchema {
  shortcuts: Shortcut[];
  categories: Category[];
  history: ExpansionRecord[];
  settings: AppSettings;
}

const store = new Store<StoreSchema>({
  defaults: {
    shortcuts: [],
    categories: [],
    history: [],
    settings: DEFAULT_SETTINGS,
  },
});

// Shortcuts
export function getAllShortcuts(): Shortcut[] {
  return store.get('shortcuts');
}

export function createShortcut(data: Omit<Shortcut, 'id' | 'createdAt' | 'updatedAt'>): Shortcut {
  const shortcut: Shortcut = {
    ...data,
    id: uuidv4(),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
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
