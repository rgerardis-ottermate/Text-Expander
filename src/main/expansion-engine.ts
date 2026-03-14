import dayjs from 'dayjs';
import { clipboard } from 'electron';
import { Shortcut, AppSettings, FormField, getEffectiveTrigger } from '../shared/types';

export interface ExpansionResult {
  expandedText: string;
  hasFormFields: boolean;
  formFields?: FormField[];
}

export { getEffectiveTrigger };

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

  // Resolve built-in placeholders (only when present)
  if (/\{\{date\}\}/i.test(result)) {
    result = result.replace(/\{\{date\}\}/gi, dayjs().format(settings.dateFormat));
  }
  if (/\{\{time\}\}/i.test(result)) {
    result = result.replace(/\{\{time\}\}/gi, dayjs().format('HH:mm:ss'));
  }
  if (/\{\{datetime\}\}/i.test(result)) {
    result = result.replace(/\{\{datetime\}\}/gi, dayjs().format(`${settings.dateFormat} HH:mm:ss`));
  }
  if (/\{\{clipboard\}\}/i.test(result)) {
    let clipboardText = clipboard.readText();
    // Limit clipboard content length and strip control characters (except newline/tab)
    const MAX_CLIPBOARD_LENGTH = 10000;
    if (clipboardText.length > MAX_CLIPBOARD_LENGTH) {
      clipboardText = clipboardText.slice(0, MAX_CLIPBOARD_LENGTH);
    }
    clipboardText = clipboardText.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');
    result = result.replace(/\{\{clipboard\}\}/gi, clipboardText);
  }

  // Resolve nested shortcuts
  for (const shortcut of shortcuts) {
    const triggerPattern = shortcut.requiresPrefix
      ? `{{${settings.prefix}${shortcut.trigger}}}`
      : `{{${shortcut.trigger}}}`;

    if (result.includes(triggerPattern)) {
      const nestedExpansion = resolveExpansion(shortcut.expansion, shortcuts, settings, depth + 1);
      result = result.split(triggerPattern).join(nestedExpansion);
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

export function findMatchingShortcut(
  buffer: string,
  shortcuts: Shortcut[],
  settings: AppSettings
): { shortcut: Shortcut; matchedTrigger: string } | null {
  // Check shortcuts from longest trigger to shortest to avoid partial matches
  const sorted = [...shortcuts].sort((a, b) =>
    getEffectiveTrigger(b, settings).length - getEffectiveTrigger(a, settings).length
  );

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
