import { BrowserWindow } from 'electron';
import { uIOhook, UiohookKey, UiohookKeyboardEvent } from 'uiohook-napi';
import { getAllShortcuts, getSettings, addHistoryRecord } from './store';
import { findMatchingShortcut, resolveExpansion, matchCase } from './expansion-engine';
import { replaceText } from './text-replacer';

// Key buffer for tracking typed characters
let keyBuffer = '';
const MAX_BUFFER_LENGTH = 100;
let enabled = true;
let mainWindow: BrowserWindow | null = null;
let suppressNextKeystroke = false;

// Buffer inactivity clear timer (SEC-005)
const BUFFER_CLEAR_INACTIVITY_MS = 5000;
let bufferClearTimer: NodeJS.Timeout | null = null;

// Suppression timeout constant (SEC-014)
const SUPPRESSION_TIMEOUT_MS = 200;

// Map uiohook keycodes to characters
const KEYCODE_TO_CHAR: Record<number, string> = {
  [UiohookKey.A]: 'a', [UiohookKey.B]: 'b', [UiohookKey.C]: 'c',
  [UiohookKey.D]: 'd', [UiohookKey.E]: 'e', [UiohookKey.F]: 'f',
  [UiohookKey.G]: 'g', [UiohookKey.H]: 'h', [UiohookKey.I]: 'i',
  [UiohookKey.J]: 'j', [UiohookKey.K]: 'k', [UiohookKey.L]: 'l',
  [UiohookKey.M]: 'm', [UiohookKey.N]: 'n', [UiohookKey.O]: 'o',
  [UiohookKey.P]: 'p', [UiohookKey.Q]: 'q', [UiohookKey.R]: 'r',
  [UiohookKey.S]: 's', [UiohookKey.T]: 't', [UiohookKey.U]: 'u',
  [UiohookKey.V]: 'v', [UiohookKey.W]: 'w', [UiohookKey.X]: 'x',
  [UiohookKey.Y]: 'y', [UiohookKey.Z]: 'z',
  [UiohookKey['0']]: '0', [UiohookKey['1']]: '1', [UiohookKey['2']]: '2',
  [UiohookKey['3']]: '3', [UiohookKey['4']]: '4', [UiohookKey['5']]: '5',
  [UiohookKey['6']]: '6', [UiohookKey['7']]: '7', [UiohookKey['8']]: '8',
  [UiohookKey['9']]: '9',
  [UiohookKey.Minus]: '-', [UiohookKey.Equal]: '=',
  [UiohookKey.BracketLeft]: '[', [UiohookKey.BracketRight]: ']',
  [UiohookKey.Backslash]: '\\', [UiohookKey.Semicolon]: ';',
  [UiohookKey.Quote]: "'", [UiohookKey.Backquote]: '`',
  [UiohookKey.Comma]: ',', [UiohookKey.Period]: '.',
  [UiohookKey.Slash]: '/',
};

// Shifted character mapping
const SHIFTED_CHARS: Record<string, string> = {
  '1': '!', '2': '@', '3': '#', '4': '$', '5': '%',
  '6': '^', '7': '&', '8': '*', '9': '(', '0': ')',
  '-': '_', '=': '+', '[': '{', ']': '}', '\\': '|',
  ';': ':', "'": '"', '`': '~', ',': '<', '.': '>',
  '/': '?',
};

// Delimiter keycodes that trigger expansion check
const DELIMITER_KEYCODES = new Set<number>([
  UiohookKey.Space,
  UiohookKey.Tab,
  UiohookKey.Enter,
  UiohookKey.Period,
  UiohookKey.Comma,
  UiohookKey.Semicolon,
  UiohookKey.Slash,
  UiohookKey.BracketRight,
]);

// Keys that should reset the buffer
const RESET_KEYCODES = new Set<number>([
  UiohookKey.Escape,
  UiohookKey.ArrowLeft,
  UiohookKey.ArrowRight,
  UiohookKey.ArrowUp,
  UiohookKey.ArrowDown,
  UiohookKey.Home,
  UiohookKey.End,
  UiohookKey.PageUp,
  UiohookKey.PageDown,
  UiohookKey.Delete,
]);

export function setEnabled(value: boolean): void {
  enabled = value;
}

export function setMainWindow(window: BrowserWindow | null): void {
  mainWindow = window;
}

function resetBufferClearTimer(): void {
  if (bufferClearTimer) {
    clearTimeout(bufferClearTimer);
  }
  bufferClearTimer = setTimeout(() => {
    if (keyBuffer.length > 0) {
      keyBuffer = '';
      console.debug('Buffer cleared due to inactivity');
    }
    bufferClearTimer = null;
  }, BUFFER_CLEAR_INACTIVITY_MS);
}

function keycodeToChar(keycode: number, shiftKey: boolean): string | null {
  const base = KEYCODE_TO_CHAR[keycode];
  if (!base) return null;

  if (shiftKey) {
    // Letters become uppercase
    if (base.length === 1 && base >= 'a' && base <= 'z') {
      return base.toUpperCase();
    }
    // Symbols get shifted
    return SHIFTED_CHARS[base] ?? base;
  }

  return base;
}

function appendToBuffer(char: string | null): void {
  if (!char) return;
  keyBuffer += char;
  if (keyBuffer.length > MAX_BUFFER_LENGTH) {
    keyBuffer = keyBuffer.slice(-MAX_BUFFER_LENGTH);
  }
}

function isDelimiterKeycode(keycode: number, shiftKey: boolean): boolean {
  // Shifted versions of keys that produce delimiters
  if (shiftKey) {
    const base = KEYCODE_TO_CHAR[keycode];
    if (base) {
      const shifted = SHIFTED_CHARS[base];
      if (shifted && ['!', '?', ')', '}', ':', '>', '"'].includes(shifted)) {
        return true;
      }
    }
  }
  return DELIMITER_KEYCODES.has(keycode);
}

function handleKeyDown(event: UiohookKeyboardEvent): void {
  if (!enabled || suppressNextKeystroke) {
    if (suppressNextKeystroke) {
      console.debug('Suppression active, keystroke skipped');
    }
    return;
  }

  resetBufferClearTimer();

  if (event.ctrlKey || event.altKey || event.metaKey) {
    keyBuffer = '';
    return;
  }

  const keycode = event.keycode;

  if (keycode === UiohookKey.Backspace) {
    keyBuffer = keyBuffer.slice(0, -1);
    return;
  }

  if (RESET_KEYCODES.has(keycode)) {
    keyBuffer = '';
    console.debug('Buffer cleared due to navigation key');
    return;
  }

  const isDelimiter = isDelimiterKeycode(keycode, event.shiftKey);

  if (isDelimiter) {
    const shortcuts = getAllShortcuts();
    const settings = getSettings();
    const match = findMatchingShortcut(keyBuffer, shortcuts, settings);

    if (match) {
      const { shortcut, matchedTrigger } = match;
      console.debug('Shortcut matched:', matchedTrigger);

      if (shortcut.formFields && shortcut.formFields.length > 0) {
        if (mainWindow) {
          mainWindow.webContents.send('formField:request', {
            shortcut,
            matchedTrigger,
          });
        }
        // Delete the trigger + delimiter, then wait for form response
        suppressNextKeystroke = true;
        setTimeout(() => { suppressNextKeystroke = false; }, SUPPRESSION_TIMEOUT_MS);
        replaceText('', matchedTrigger.length + 1)
          .catch(err => console.error('Text replacement failed:', err));
        keyBuffer = '';
        return;
      }

      let expandedText = resolveExpansion(shortcut.expansion, shortcuts, settings);

      if (!shortcut.caseSensitive) {
        expandedText = matchCase(matchedTrigger, expandedText);
      }

      // Record in history — redact clipboard content for privacy
      const historyExpandedText = /\{\{clipboard\}\}/i.test(shortcut.expansion)
        ? '[contains clipboard content]'
        : expandedText;
      addHistoryRecord({
        shortcutId: shortcut.id,
        trigger: matchedTrigger,
        expandedText: historyExpandedText,
        timestamp: new Date().toISOString(),
      });

      // Store undo state
      setLastExpansion({
        originalTrigger: matchedTrigger,
        expandedText,
        backspaceCount: expandedText.length,
      });

      // Suppress our own keystrokes from being captured
      suppressNextKeystroke = true;
      setTimeout(() => { suppressNextKeystroke = false; }, SUPPRESSION_TIMEOUT_MS);

      // Replace: delete trigger + delimiter, paste expansion
      replaceText(expandedText, matchedTrigger.length + 1, settings.expansionDelay || undefined)
        .catch(err => console.error('Text replacement failed:', err));
      keyBuffer = '';
      return;
    }

    const char = keycodeToChar(keycode, event.shiftKey);
    if (char === ' ' || keycode === UiohookKey.Enter) {
      keyBuffer = '';
    } else {
      appendToBuffer(keycodeToChar(keycode, event.shiftKey));
    }
  } else {
    appendToBuffer(keycodeToChar(keycode, event.shiftKey));
  }
}

let lastExpansion: { originalTrigger: string; expandedText: string; backspaceCount: number } | null = null;

function setLastExpansion(state: typeof lastExpansion): void {
  lastExpansion = state;
}

export function undoLastExpansion(): void {
  if (!lastExpansion) return;
  // Delete the expansion and type back the original trigger
  replaceText(lastExpansion.originalTrigger, lastExpansion.backspaceCount)
    .catch(err => console.error('Text replacement failed:', err));
  lastExpansion = null;
}

let listenerStarted = false;

export function startKeyboardListener(): void {
  if (listenerStarted) return;
  uIOhook.on('keydown', handleKeyDown);
  try {
    uIOhook.start();
    listenerStarted = true;
    console.log('Global keyboard listener started');
  } catch (err) {
    uIOhook.off('keydown', handleKeyDown);
    console.error('Failed to start global keyboard listener:', err);
  }
}

export function stopKeyboardListener(): void {
  if (bufferClearTimer) {
    clearTimeout(bufferClearTimer);
    bufferClearTimer = null;
  }
  keyBuffer = '';
  suppressNextKeystroke = false;
  uIOhook.off('keydown', handleKeyDown);
  if (listenerStarted) {
    try {
      uIOhook.stop();
    } catch (err) {
      console.error('Error stopping global keyboard listener:', err);
    }
    listenerStarted = false;
  }
  console.log('Global keyboard listener stopped');
}

// Restart the native hook after events that can invalidate it
// (system suspend/resume, screen lock/unlock). Without this, uIOhook
// can silently stop delivering keydown events after the machine wakes.
export function restartKeyboardListener(): void {
  stopKeyboardListener();
  startKeyboardListener();
}
