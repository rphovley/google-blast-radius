import type { Progress, Ranking, Severity, Stored } from '../types'
import { isValidAddress } from '../parsers/gmail'

export const STORAGE_KEY = 'blastRadius.v1'
export const UNREADABLE_BACKUP_KEY = 'blastRadius.v1.unreadable'
export const SCHEMA_VERSION = 1

export type Backend = {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

export type LoadResult =
  | { status: 'loaded'; store: Stored }
  | { status: 'empty'; store: Stored }
  | { status: 'unavailable'; store: Stored }
  | { status: 'rejected'; store: Stored; reason: string }

export function emptyStore(): Stored {
  return { v: SCHEMA_VERSION, emails: [], ssoSites: [], gmailSites: [], rankings: {}, progress: {} }
}

export function browserBackend(): Backend | null {
  let candidate: Backend | null
  try {
    candidate = globalThis.localStorage ?? null
  } catch {
    return null
  }
  return isStorageAvailable(candidate) ? candidate : null
}

export function isStorageAvailable(backend: Backend | null): boolean {
  if (backend === null) return false
  try {
    const key = `${STORAGE_KEY}.probe`
    backend.setItem(key, '1')
    backend.removeItem(key)
    return true
  } catch {
    return false
  }
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((entry) => typeof entry === 'string')
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

const SEVERITIES: readonly Severity[] = ['critical', 'high', 'medium', 'low']

function isSeverity(value: unknown): value is Severity {
  return typeof value === 'string' && (SEVERITIES as readonly string[]).includes(value)
}

function isRanking(value: unknown): value is Ranking {
  if (!isPlainRecord(value)) return false
  return (
    typeof value['site'] === 'string' &&
    typeof value['category'] === 'string' &&
    typeof value['reason'] === 'string' &&
    isSeverity(value['severity']) &&
    (value['action'] === 'migrate' || value['action'] === 'delete')
  )
}

function isProgress(value: unknown): value is Progress {
  if (!isPlainRecord(value)) return false
  const status = value['status']
  if (status !== 'todo' && status !== 'migrated' && status !== 'deleted' && status !== 'not-needed') return false
  if (value['severityOverride'] !== undefined && !isSeverity(value['severityOverride'])) return false
  const steps = value['steps']
  if (!isPlainRecord(steps)) return false
  return Object.values(steps).every((done) => typeof done === 'boolean')
}

function everyValue<T>(
  record: Record<string, unknown>,
  guard: (value: unknown) => value is T,
): record is Record<string, T> {
  return Object.values(record).every(guard)
}

export function parseStored(text: string): { ok: true; store: Stored } | { ok: false; reason: string } {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return { ok: false, reason: 'not valid JSON' }
  }

  if (!isPlainRecord(raw)) return { ok: false, reason: 'not an object' }
  if (raw['v'] !== SCHEMA_VERSION) {
    return { ok: false, reason: `schema version ${String(raw['v'])} is not ${SCHEMA_VERSION}` }
  }
  if (!isStringArray(raw['emails'])) return { ok: false, reason: 'emails is not a list of strings' }
  if (!isStringArray(raw['ssoSites'])) return { ok: false, reason: 'ssoSites is not a list of strings' }
  if (!isStringArray(raw['gmailSites'])) return { ok: false, reason: 'gmailSites is not a list of strings' }
  if (!raw['emails'].every(isValidAddress)) return { ok: false, reason: 'emails holds something that is not an address' }

  const rankings = raw['rankings']
  const progress = raw['progress']
  if (!isPlainRecord(rankings)) return { ok: false, reason: 'rankings is not an object' }
  if (!isPlainRecord(progress)) return { ok: false, reason: 'progress is not an object' }
  if (!everyValue(rankings, isRanking)) return { ok: false, reason: 'rankings holds a malformed entry' }
  if (!everyValue(progress, isProgress)) return { ok: false, reason: 'progress holds a malformed entry' }

  return {
    ok: true,
    store: {
      v: SCHEMA_VERSION,
      emails: raw['emails'],
      ssoSites: raw['ssoSites'],
      gmailSites: raw['gmailSites'],
      rankings,
      progress,
    },
  }
}

export function load(backend: Backend | null): LoadResult {
  if (backend === null) return { status: 'unavailable', store: emptyStore() }

  let text: string | null
  try {
    text = backend.getItem(STORAGE_KEY)
  } catch {
    return { status: 'unavailable', store: emptyStore() }
  }
  if (text === null) return { status: 'empty', store: emptyStore() }

  const parsed = parseStored(text)
  if (!parsed.ok) return { status: 'rejected', store: emptyStore(), reason: parsed.reason }
  return { status: 'loaded', store: parsed.store }
}

export function preserveUnreadable(backend: Backend | null): boolean {
  if (backend === null) return false
  try {
    const text = backend.getItem(STORAGE_KEY)
    if (text === null) return false
    backend.setItem(UNREADABLE_BACKUP_KEY, text)
    return true
  } catch {
    return false
  }
}

export function save(backend: Backend | null, store: Stored): boolean {
  if (backend === null) return false
  try {
    backend.setItem(STORAGE_KEY, JSON.stringify(store))
    return true
  } catch {
    return false
  }
}

export function exportJson(store: Stored): string {
  return JSON.stringify(store, null, 2)
}
