import { useState, useEffect, useCallback } from 'react';
import { Shortcut, Category, AppSettings, ExpansionRecord } from '../../shared/types';

interface CrudApi<T, TCreate> {
  getAll: () => Promise<T[]>;
  create: (data: TCreate) => Promise<T>;
  update: (id: string, data: Partial<T>) => Promise<T | null>;
  delete: (id: string) => Promise<boolean>;
}

function useCrudResource<T extends { id: string }, TCreate>(api: CrudApi<T, TCreate>, resourceName: string) {
  const [items, setItems] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const data = await api.getAll();
      setItems(data);
      setLoading(false);
    } catch (err) {
      console.error(`Failed to fetch ${resourceName}:`, err);
      setLoading(false);
      throw err;
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const create = async (data: TCreate) => {
    try {
      const created = await api.create(data);
      setItems(prev => [...prev, created]);
      return created;
    } catch (err) {
      console.error(`Failed to create ${resourceName}:`, err);
      await refresh().catch(() => {});
      throw err;
    }
  };

  const update = async (id: string, data: Partial<T>) => {
    try {
      const updated = await api.update(id, data);
      if (updated) {
        setItems(prev => prev.map(item => item.id === id ? updated : item));
      }
      return updated;
    } catch (err) {
      console.error(`Failed to update ${resourceName}:`, err);
      await refresh().catch(() => {});
      throw err;
    }
  };

  const deleteItem = async (id: string) => {
    try {
      const deleted = await api.delete(id);
      if (deleted) {
        setItems(prev => prev.filter(item => item.id !== id));
      }
      return deleted;
    } catch (err) {
      console.error(`Failed to delete ${resourceName}:`, err);
      await refresh().catch(() => {});
      throw err;
    }
  };

  return { items, loading, refresh, create, update, deleteItem };
}

const shortcutsApi: CrudApi<Shortcut, Omit<Shortcut, 'id' | 'createdAt' | 'updatedAt'>> = {
  getAll: () => window.electronAPI.getShortcuts(),
  create: (data) => window.electronAPI.createShortcut(data),
  update: (id, data) => window.electronAPI.updateShortcut(id, data),
  delete: (id) => window.electronAPI.deleteShortcut(id),
};

const categoriesApi: CrudApi<Category, Omit<Category, 'id'>> = {
  getAll: () => window.electronAPI.getCategories(),
  create: (data) => window.electronAPI.createCategory(data),
  update: (id, data) => window.electronAPI.updateCategory(id, data),
  delete: (id) => window.electronAPI.deleteCategory(id),
};

export function useShortcuts() {
  const { items: shortcuts, ...rest } = useCrudResource(shortcutsApi, 'shortcut');
  return { shortcuts, ...rest };
}

export function useCategories() {
  const { items: categories, ...rest } = useCrudResource(categoriesApi, 'category');
  return { categories, ...rest };
}

export function useSettings() {
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const data = await window.electronAPI.getSettings();
      setSettings(data);
      setLoading(false);
    } catch (err) {
      console.error('Failed to fetch settings:', err);
      setLoading(false);
      throw err;
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const update = async (data: Partial<AppSettings>) => {
    try {
      const updated = await window.electronAPI.updateSettings(data);
      setSettings(updated);
      return updated;
    } catch (err) {
      console.error('Failed to update settings:', err);
      throw err;
    }
  };

  return { settings, loading, refresh, update };
}

export function useHistory() {
  const [history, setHistory] = useState<ExpansionRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const data = await window.electronAPI.getHistory();
      setHistory([...data].reverse());
      setLoading(false);
    } catch (err) {
      console.error('Failed to fetch history:', err);
      setLoading(false);
      throw err;
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const clear = async () => {
    try {
      await window.electronAPI.clearHistory();
      setHistory([]);
    } catch (err) {
      console.error('Failed to clear history:', err);
      throw err;
    }
  };

  return { history, loading, refresh, clear };
}
