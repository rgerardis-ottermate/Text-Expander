import { useState, useEffect, useCallback } from 'react';
import { Shortcut, Category, AppSettings } from '../../shared/types';

export function useShortcuts() {
  const [shortcuts, setShortcuts] = useState<Shortcut[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    const data = await window.electronAPI.getShortcuts();
    setShortcuts(data);
    setLoading(false);
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const create = async (data: Omit<Shortcut, 'id' | 'createdAt' | 'updatedAt'>) => {
    const created = await window.electronAPI.createShortcut(data);
    await refresh();
    return created;
  };

  const update = async (id: string, data: Partial<Shortcut>) => {
    const updated = await window.electronAPI.updateShortcut(id, data);
    await refresh();
    return updated;
  };

  const remove = async (id: string) => {
    const deleted = await window.electronAPI.deleteShortcut(id);
    await refresh();
    return deleted;
  };

  return { shortcuts, loading, refresh, create, update, remove };
}

export function useCategories() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    const data = await window.electronAPI.getCategories();
    setCategories(data);
    setLoading(false);
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const create = async (data: Omit<Category, 'id'>) => {
    const created = await window.electronAPI.createCategory(data);
    await refresh();
    return created;
  };

  const update = async (id: string, data: Partial<Category>) => {
    const updated = await window.electronAPI.updateCategory(id, data);
    await refresh();
    return updated;
  };

  const remove = async (id: string) => {
    const deleted = await window.electronAPI.deleteCategory(id);
    await refresh();
    return deleted;
  };

  return { categories, loading, refresh, create, update, remove };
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
