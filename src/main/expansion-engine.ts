import dayjs from 'dayjs';
import { clipboard } from 'electron';
import { Shortcut, AppSettings, FormField } from '../shared/types';

export interface ExpansionResult {
  expandedText: string;
  hasFormFields: boolean;
  formFields?: FormField[];
}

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

  // Resolve built-in placeholders
  result = result.replace(/\{\{date\}\}/gi, dayjs().format(settings.dateFormat));
  result = result.replace(/\{\{time\}\}/gi, dayjs().format('HH:mm:ss'));
  result = result.replace(/\{\{datetime\}\}/gi, dayjs().format(`${settings.dateFormat} HH:mm:ss`));
  result = result.replace(/\{\{clipboard\}\}/gi, clipboard.readText());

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
  const sorted = [...shortcuts].sort((a, b) => {
    const aTrigger = a.requiresPrefix ? settings.prefix + a.trigger : a.trigger;
    const bTrigger = b.requiresPrefix ? settings.prefix + b.trigger : b.trigger;
    return bTrigger.length - aTrigger.length;
  });

  for (const shortcut of sorted) {
    const trigger = shortcut.requiresPrefix
      ? settings.prefix + shortcut.trigger
      : shortcut.trigger;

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
