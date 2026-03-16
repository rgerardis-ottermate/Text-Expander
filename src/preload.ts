import { contextBridge, ipcRenderer } from 'electron';
import { Shortcut, Category, AppSettings, ExpansionRecord } from './shared/types';

const api = {
  // Shortcuts
  getShortcuts: (): Promise<Shortcut[]> => ipcRenderer.invoke('shortcuts:getAll'),
  createShortcut: (data: Omit<Shortcut, 'id' | 'createdAt' | 'updatedAt'>): Promise<Shortcut> =>
    ipcRenderer.invoke('shortcuts:create', data),
  updateShortcut: (id: string, data: Partial<Shortcut>): Promise<Shortcut | null> =>
    ipcRenderer.invoke('shortcuts:update', id, data),
  deleteShortcut: (id: string): Promise<boolean> => ipcRenderer.invoke('shortcuts:delete', id),

  // Categories
  getCategories: (): Promise<Category[]> => ipcRenderer.invoke('categories:getAll'),
  createCategory: (data: Omit<Category, 'id'>): Promise<Category> =>
    ipcRenderer.invoke('categories:create', data),
  updateCategory: (id: string, data: Partial<Category>): Promise<Category | null> =>
    ipcRenderer.invoke('categories:update', id, data),
  deleteCategory: (id: string): Promise<boolean> => ipcRenderer.invoke('categories:delete', id),

  // Settings
  getSettings: (): Promise<AppSettings> => ipcRenderer.invoke('settings:get'),
  updateSettings: (data: Partial<AppSettings>): Promise<AppSettings> =>
    ipcRenderer.invoke('settings:update', data),

  // History
  getHistory: (): Promise<ExpansionRecord[]> => ipcRenderer.invoke('history:getAll'),
  clearHistory: (): Promise<void> => ipcRenderer.invoke('history:clear'),

  // Bulk import
  importBulk: (data: { categories: unknown[]; shortcuts: unknown[] }): Promise<{ categoryCount: number; shortcutCount: number }> =>
    ipcRenderer.invoke('data:importBulk', data),

  // Events from main process
  onExpansionToggle: (callback: (enabled: boolean) => void) => {
    const handler = (_event: Electron.IpcRendererEvent, enabled: boolean) => callback(enabled);
    ipcRenderer.on('expansion:toggle', handler);
    return () => { ipcRenderer.removeListener('expansion:toggle', handler); };
  },
  onFormFieldRequest: (callback: (data: { shortcut: Shortcut; matchedTrigger: string }) => void) => {
    const handler = (_event: Electron.IpcRendererEvent, data: { shortcut: Shortcut; matchedTrigger: string }) => callback(data);
    ipcRenderer.on('formField:request', handler);
    return () => { ipcRenderer.removeListener('formField:request', handler); };
  },

  // Events to main process
  sendFormFieldResponse: (data: { shortcutId: string; values: Record<string, string>; matchedTrigger: string }) => {
    ipcRenderer.send('formField:response', data);
  },
  notifySettingsChanged: () => {
    ipcRenderer.send('settings:changed');
  },
};

export type ElectronAPI = typeof api;

contextBridge.exposeInMainWorld('electronAPI', api);
