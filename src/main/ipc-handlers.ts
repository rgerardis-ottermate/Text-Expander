import { ipcMain } from 'electron';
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

export function registerIpcHandlers(): void {
  // Shortcuts
  ipcMain.handle('shortcuts:getAll', () => getAllShortcuts());
  ipcMain.handle('shortcuts:create', (_event, data) => createShortcut(data));
  ipcMain.handle('shortcuts:update', (_event, id, data) => updateShortcut(id, data));
  ipcMain.handle('shortcuts:delete', (_event, id) => deleteShortcut(id));

  // Categories
  ipcMain.handle('categories:getAll', () => getAllCategories());
  ipcMain.handle('categories:create', (_event, data) => createCategory(data));
  ipcMain.handle('categories:update', (_event, id, data) => updateCategory(id, data));
  ipcMain.handle('categories:delete', (_event, id) => deleteCategory(id));

  // Settings
  ipcMain.handle('settings:get', () => getSettings());
  ipcMain.handle('settings:update', (_event, data) => updateSettings(data));

  // History
  ipcMain.handle('history:getAll', () => getAllHistory());
  ipcMain.handle('history:clear', () => clearHistory());
}
