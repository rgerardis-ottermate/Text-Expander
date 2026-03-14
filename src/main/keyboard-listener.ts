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

export function isEnabled(): boolean {
  return enabled;
}

export function clearBuffer(): void {
  keyBuffer = '';
}

export function setMainWindow(window: BrowserWindow | null): void {
  mainWindow = window;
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
    return;
  }

  // Ignore if Ctrl or Alt is held (shortcuts, not typing)
  if (event.ctrlKey || event.altKey || event.metaKey) {
    keyBuffer = '';
    return;
  }

  const keycode = event.keycode;

  // Handle backspace
  if (keycode === UiohookKey.Backspace) {
    keyBuffer = keyBuffer.slice(0, -1);
    return;
  }

  // Reset buffer on navigation keys
  if (RESET_KEYCODES.has(keycode)) {
    keyBuffer = '';
    return;
  }

  // Check if this is a delimiter
  const isDelimiter = isDelimiterKeycode(keycode, event.shiftKey);

  if (isDelimiter) {
    // Check for a matching shortcut
    const shortcuts = getAllShortcuts();
    const settings = getSettings();
    const match = findMatchingShortcut(keyBuffer, shortcuts, settings);

    if (match) {
      const { shortcut, matchedTrigger } = match;

      // Form field shortcuts
      if (shortcut.formFields && shortcut.formFields.length > 0) {
        if (mainWindow) {
          mainWindow.webContents.send('formField:request', {
            shortcut,
            matchedTrigger,
          });
        }
        // Delete the trigger + delimiter, then wait for form response
        suppressNextKeystroke = true;
        setTimeout(() => { suppressNextKeystroke = false; }, 100);
        replaceText('', matchedTrigger.length + 1);
        keyBuffer = '';
        return;
      }

      let expandedText = resolveExpansion(shortcut.expansion, shortcuts, settings);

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

      // Store undo state
      setLastExpansion({
        originalTrigger: matchedTrigger,
        expandedText,
        backspaceCount: expandedText.length,
      });

      // Suppress our own keystrokes from being captured
      suppressNextKeystroke = true;
      setTimeout(() => { suppressNextKeystroke = false; }, 200);

      // Replace: delete trigger + delimiter, paste expansion
      replaceText(expandedText, matchedTrigger.length + 1);
      keyBuffer = '';
      return;
    }

    // No match found — add delimiter char to buffer or reset
    const char = keycodeToChar(keycode, event.shiftKey);
    if (char === ' ' || keycode === UiohookKey.Enter) {
      keyBuffer = '';
    } else if (char) {
      keyBuffer += char;
      if (keyBuffer.length > MAX_BUFFER_LENGTH) {
        keyBuffer = keyBuffer.slice(-MAX_BUFFER_LENGTH);
      }
    }
  } else {
    // Regular character — add to buffer
    const char = keycodeToChar(keycode, event.shiftKey);
    if (char) {
      keyBuffer += char;
      if (keyBuffer.length > MAX_BUFFER_LENGTH) {
        keyBuffer = keyBuffer.slice(-MAX_BUFFER_LENGTH);
      }
    }
  }
}

// Undo state
let lastExpansion: { originalTrigger: string; expandedText: string; backspaceCount: number } | null = null;

function setLastExpansion(state: typeof lastExpansion): void {
  lastExpansion = state;
}

export function undoLastExpansion(): void {
  if (!lastExpansion) return;
  // Delete the expansion and type back the original trigger
  replaceText(lastExpansion.originalTrigger, lastExpansion.backspaceCount);
  lastExpansion = null;
}

export function startKeyboardListener(): void {
  uIOhook.on('keydown', handleKeyDown);
  uIOhook.start();
  console.log('Global keyboard listener started');
}

export function stopKeyboardListener(): void {
  uIOhook.stop();
  console.log('Global keyboard listener stopped');
}
