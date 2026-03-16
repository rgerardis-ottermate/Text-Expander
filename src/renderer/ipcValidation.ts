/**
 * SEC-020: Lightweight runtime validation for IPC response data.
 *
 * The main process reads from a JSON store file.  If that file is
 * corrupted or tampered with the renderer should not blindly trust the
 * shape of the data it receives.  These helpers perform cheap structural
 * checks before the data is used to set React state.
 */

import { Shortcut, Category, AppSettings, ExpansionRecord } from '../shared/types';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function isObject(v: unknown): v is Record<string, unknown> {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

function hasStringProp(obj: Record<string, unknown>, key: string): boolean {
  return typeof obj[key] === 'string';
}

// ---------------------------------------------------------------------------
// Individual-item validators
// ---------------------------------------------------------------------------

export function isValidShortcut(v: unknown): v is Shortcut {
  if (!isObject(v)) return false;
  return (
    hasStringProp(v, 'id') &&
    hasStringProp(v, 'trigger') &&
    hasStringProp(v, 'expansion') &&
    typeof v.requiresPrefix === 'boolean' &&
    typeof v.caseSensitive === 'boolean'
  );
}

export function isValidCategory(v: unknown): v is Category {
  if (!isObject(v)) return false;
  return hasStringProp(v, 'id') && hasStringProp(v, 'name');
}

export function isValidSettings(v: unknown): v is AppSettings {
  if (!isObject(v)) return false;
  return (
    hasStringProp(v, 'prefix') &&
    hasStringProp(v, 'dateFormat') &&
    typeof v.maxNestingDepth === 'number' &&
    typeof v.launchOnStartup === 'boolean'
  );
}

export function isValidExpansionRecord(v: unknown): v is ExpansionRecord {
  if (!isObject(v)) return false;
  return (
    hasStringProp(v, 'shortcutId') &&
    hasStringProp(v, 'trigger') &&
    hasStringProp(v, 'expandedText') &&
    hasStringProp(v, 'timestamp')
  );
}

// ---------------------------------------------------------------------------
// Array validators
// ---------------------------------------------------------------------------

export function validateArray<T>(
  data: unknown,
  itemValidator: (v: unknown) => v is T,
  label: string,
): T[] {
  if (!Array.isArray(data)) {
    console.error(`IPC validation: expected ${label} to be an array, got`, typeof data);
    return [];
  }
  // Filter out any malformed entries rather than rejecting the whole list.
  const valid = data.filter((item) => {
    const ok = itemValidator(item);
    if (!ok) {
      console.warn(`IPC validation: dropping invalid ${label} item`, item);
    }
    return ok;
  });
  return valid;
}

// ---------------------------------------------------------------------------
// Single-item response validator (create / update)
// ---------------------------------------------------------------------------

export function validateSingleOrNull<T>(
  data: unknown,
  validator: (v: unknown) => v is T,
  label: string,
): T | null {
  if (data === null || data === undefined) return null;
  if (!validator(data)) {
    console.error(`IPC validation: invalid ${label} response`, data);
    return null;
  }
  return data;
}
