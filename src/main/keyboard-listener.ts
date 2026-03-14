import { BrowserWindow } from 'electron';
import { getAllShortcuts, getSettings, addHistoryRecord } from './store';
import { findMatchingShortcut, resolveExpansion, matchCase } from './expansion-engine';

// Key buffer for tracking typed characters
let keyBuffer = '';
const MAX_BUFFER_LENGTH = 100;
let enabled = true;

// Delimiter keys that trigger expansion check
const DELIMITER_KEYS = new Set([' ', '\t', '\n', '.', ',', '!', '?', ';', ':', ')', ']', '}']);

export function setEnabled(value: boolean): void {
  enabled = value;
}

export function isEnabled(): boolean {
  return enabled;
}

export function clearBuffer(): void {
  keyBuffer = '';
}

export function processKeystroke(
  key: string,
  mainWindow: BrowserWindow | null
): { shouldExpand: boolean; expansion?: string; backspaceCount?: number } {
  if (!enabled) {
    return { shouldExpand: false };
  }

  // Handle backspace
  if (key === 'Backspace') {
    keyBuffer = keyBuffer.slice(0, -1);
    return { shouldExpand: false };
  }

  // Handle non-printable keys (reset buffer for navigation keys etc.)
  if (key.length > 1 && key !== 'Backspace') {
    keyBuffer = '';
    return { shouldExpand: false };
  }

  // Check if this is a delimiter key
  const isDelimiter = DELIMITER_KEYS.has(key);

  if (isDelimiter) {
    // Check for matching shortcut before adding the delimiter
    const shortcuts = getAllShortcuts();
    const settings = getSettings();
    const match = findMatchingShortcut(keyBuffer, shortcuts, settings);

    if (match) {
      const { shortcut, matchedTrigger } = match;

      // Check if shortcut has form fields
      if (shortcut.formFields && shortcut.formFields.length > 0) {
        // Send form field request to renderer
        if (mainWindow) {
          mainWindow.webContents.send('formField:request', {
            shortcut,
            matchedTrigger,
            delimiterKey: key,
          });
        }
        keyBuffer = '';
        return {
          shouldExpand: true,
          // +1 for the delimiter key
          backspaceCount: matchedTrigger.length + 1,
        };
      }

      let expandedText = resolveExpansion(shortcut.expansion, shortcuts, settings);

      // Apply case matching if not case sensitive
      if (!shortcut.caseSensitive) {
        expandedText = matchCase(matchedTrigger, expandedText);
      }

      // Record in history
      addHistoryRecord({
        shortcutId: shortcut.id,
        trigger: matchedTrigger,
        expandedText,
        timestamp: new Date().toISOString(),
      });

      keyBuffer = '';
      return {
        shouldExpand: true,
        expansion: expandedText,
        // +1 for the delimiter key
        backspaceCount: matchedTrigger.length + 1,
      };
    }

    // No match, reset buffer on space/enter
    if (key === ' ' || key === '\n') {
      keyBuffer = '';
    }
  } else {
    // Add character to buffer
    keyBuffer += key;
    if (keyBuffer.length > MAX_BUFFER_LENGTH) {
      keyBuffer = keyBuffer.slice(-MAX_BUFFER_LENGTH);
    }
  }

  return { shouldExpand: false };
}
