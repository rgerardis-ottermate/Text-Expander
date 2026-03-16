import dayjs from 'dayjs';
import { clipboard } from 'electron';
import { Shortcut, AppSettings, getEffectiveTrigger, MAX_CONTENT_LENGTH } from '../shared/types';

// PERF-007: Hoist regex patterns as module-level constants
const DATE_REGEX = /\{\{date\}\}/gi;
const TIME_REGEX = /\{\{time\}\}/gi;
const DATETIME_REGEX = /\{\{datetime\}\}/gi;
const CLIPBOARD_REGEX = /\{\{clipboard\}\}/gi;

export function resolveExpansion(
  expansion: string,
  shortcuts: Shortcut[],
  settings: AppSettings,
  depth = 0
): string {
  if (depth >= settings.maxNestingDepth) {
    return expansion;
  }

  let result = expansion;

  result = result.replace(DATE_REGEX, () => dayjs().format(settings.dateFormat));
  result = result.replace(TIME_REGEX, () => dayjs().format('HH:mm:ss'));
  result = result.replace(DATETIME_REGEX, () => dayjs().format(`${settings.dateFormat} HH:mm:ss`));
  result = result.replace(CLIPBOARD_REGEX, () => {
    let clipboardText = clipboard.readText();
    // Limit clipboard content length and strip control characters (except newline/tab)
    const MAX_CLIPBOARD_LENGTH = MAX_CONTENT_LENGTH;
    if (clipboardText.length > MAX_CLIPBOARD_LENGTH) {
      clipboardText = clipboardText.slice(0, MAX_CLIPBOARD_LENGTH);
    }
    clipboardText = clipboardText.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');
    return clipboardText;
  });

  // Resolve nested shortcuts
  for (const shortcut of shortcuts) {
    const triggerPattern = shortcut.requiresPrefix
      ? `{{${settings.prefix}${shortcut.trigger}}}`
      : `{{${shortcut.trigger}}}`;

    if (result.includes(triggerPattern)) {
      const nestedExpansion = resolveExpansion(shortcut.expansion, shortcuts, settings, depth + 1);
      result = result.replaceAll(triggerPattern, nestedExpansion);
      if (result.length > 100000) {
        return result;
      }
    }
  }

  return result;
}

export function matchCase(original: string, expansion: string): string {
  if (original === original.toUpperCase() && original.length > 1) {
    return expansion.toUpperCase();
  }
  if (original[0] === original[0].toUpperCase() && original.slice(1) === original.slice(1).toLowerCase()) {
    return expansion.charAt(0).toUpperCase() + expansion.slice(1);
  }
  return expansion;
}

export function resolveFormFields(
  expandedText: string,
  values: Record<string, string>,
  allowedFields: Set<string>
): string {
  let result = expandedText;
  for (const [name, value] of Object.entries(values)) {
    if (allowedFields.has(name) && value.length <= MAX_CONTENT_LENGTH) {
      const sanitized = value.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');
      result = result.replaceAll(`{{${name}}}`, sanitized);
    }
  }
  return result;
}

// PERF-002: Cache sorted shortcuts to avoid re-sorting on every delimiter keystroke
let sortedShortcutsCache: Shortcut[] | null = null;
let sortedCacheLength = -1;
let sortedCacheFirstId = '';
let sortedCacheLastId = '';

function getSortedShortcuts(shortcuts: Shortcut[], settings: AppSettings): Shortcut[] {
  const firstId = shortcuts.length > 0 ? shortcuts[0].id : '';
  const lastId = shortcuts.length > 0 ? shortcuts[shortcuts.length - 1].id : '';
  if (
    sortedShortcutsCache !== null &&
    sortedCacheLength === shortcuts.length &&
    sortedCacheFirstId === firstId &&
    sortedCacheLastId === lastId
  ) {
    return sortedShortcutsCache;
  }
  sortedShortcutsCache = [...shortcuts].sort((a, b) =>
    getEffectiveTrigger(b, settings).length - getEffectiveTrigger(a, settings).length
  );
  sortedCacheLength = shortcuts.length;
  sortedCacheFirstId = firstId;
  sortedCacheLastId = lastId;
  return sortedShortcutsCache;
}

export function findMatchingShortcut(
  buffer: string,
  shortcuts: Shortcut[],
  settings: AppSettings
): { shortcut: Shortcut; matchedTrigger: string } | null {
  // Check shortcuts from longest trigger to shortest to avoid partial matches
  const sorted = getSortedShortcuts(shortcuts, settings);

  for (const shortcut of sorted) {
    const trigger = getEffectiveTrigger(shortcut, settings);
    const bufferEnd = buffer.slice(-trigger.length);
    const matches = shortcut.caseSensitive
      ? bufferEnd === trigger
      : bufferEnd.toLowerCase() === trigger.toLowerCase();

    if (matches) {
      return { shortcut, matchedTrigger: bufferEnd };
    }
  }

  return null;
}
