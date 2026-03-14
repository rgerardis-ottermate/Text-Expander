import { useState, useEffect, useCallback } from 'react';
import { Shortcut, Category, AppSettings } from '../../shared/types';

interface CrudApi<T, TCreate> {
  getAll: () => Promise<T[]>;
  create: (data: TCreate) => Promise<T>;
  update: (id: string, data: Partial<T>) => Promise<T | null>;
  delete: (id: string) => Promise<boolean>;
}

function useCrudResource<T, TCreate>(api: CrudApi<T, TCreate>) {
  const [items, setItems] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    const data = await api.getAll();
    setItems(data);
    setLoading(false);
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const create = async (data: TCreate) => {
    const created = await api.create(data);
    await refresh();
    return created;
  };

  const update = async (id: string, data: Partial<T>) => {
    const updated = await api.update(id, data);
    await refresh();
    return updated;
  };

  const remove = async (id: string) => {
    const deleted = await api.delete(id);
    await refresh();
    return deleted;
  };

  return { items, loading, refresh, create, update, remove };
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
  const { items: shortcuts, ...rest } = useCrudResource(shortcutsApi);
  return { shortcuts, ...rest };
}

export function useCategories() {
  const { items: categories, ...rest } = useCrudResource(categoriesApi);
  return { categories, ...rest };
}

export function useSettings() {
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    const data = await window.electronAPI.getSettings();
    setSettings(data);
    setLoading(false);
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const update = async (data: Partial<AppSettings>) => {
    const updated = await window.electronAPI.updateSettings(data);
    setSettings(updated);
    return updated;
  };

  return { settings, loading, refresh, update };
}
