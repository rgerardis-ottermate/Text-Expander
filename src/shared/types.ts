export interface Shortcut {
  id: string;
  trigger: string;
  expansion: string;
  categoryId: string | null;
  requiresPrefix: boolean;
  caseSensitive: boolean;
  formFields?: FormField[];
  createdAt: string;
  updatedAt: string;
}

export interface FormField {
  name: string;
  label: string;
  defaultValue?: string;
}

export interface Category {
  id: string;
  name: string;
  color?: string;
  parentId?: string | null;
}

export interface ExpansionRecord {
  shortcutId: string;
  trigger: string;
  expandedText: string;
  timestamp: string;
  application?: string;
}

export interface AppSettings {
  prefix: string;
  dateFormat: string;
  maxNestingDepth: number;
  undoHotkey: string;
  launchOnStartup: boolean;
  showTrayIcon: boolean;
  expansionDelay: number;
}

export const DEFAULT_SETTINGS: AppSettings = {
  prefix: ';;',
  dateFormat: 'YYYY-MM-DD',
  maxNestingDepth: 10,
  undoHotkey: 'Ctrl+Shift+Z',
  launchOnStartup: false,
  showTrayIcon: true,
  expansionDelay: 0,
};

export function getEffectiveTrigger(shortcut: Shortcut, settings: AppSettings): string {
  return shortcut.requiresPrefix ? settings.prefix + shortcut.trigger : shortcut.trigger;
}

export type IpcChannel =
  | 'shortcuts:getAll'
  | 'shortcuts:create'
  | 'shortcuts:update'
  | 'shortcuts:delete'
  | 'categories:getAll'
  | 'categories:create'
  | 'categories:update'
  | 'categories:delete'
  | 'settings:get'
  | 'settings:update'
  | 'history:getAll'
  | 'history:clear';
