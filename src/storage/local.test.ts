import { describe, expect, it } from 'vitest'
import type { Stored } from '../types'
import {
  type Backend,
  SCHEMA_VERSION,
  browserBackend,
  STORAGE_KEY,
  UNREADABLE_BACKUP_KEY,
  emptyStore,
  exportJson,
  isStorageAvailable,
  load,
  parseStored,
  preserveUnreadable,
  save,
} from './local'

function memoryBackend(seed: Record<string, string> = {}): Backend & { cells: Record<string, string> } {
  const cells: Record<string, string> = { ...seed }
  return {
    cells,
    getItem: (key) => (key in cells ? (cells[key] as string) : null),
    setItem: (key, value) => {
      cells[key] = value
    },
    removeItem: (key) => {
      delete cells[key]
    },
  }
}

function throwingBackend(): Backend {
  return {
    getItem() {
      throw new DOMException('denied', 'SecurityError')
    },
    setItem() {
      throw new DOMException('denied', 'SecurityError')
    },
    removeItem() {
      throw new DOMException('denied', 'SecurityError')
    },
  }
}

function populated(): Stored {
  return {
    v: SCHEMA_VERSION,
    emails: ['jane.smith@gmail.com', 'jane@smithdesign.co'],
    ssoSites: ['Notion', 'Figma'],
    gmailSites: ['amazon.com', 'chase.com'],
    rankings: {
      'chase.com': {
        site: 'chase.com',
        category: 'Finance',
        severity: 'critical',
        reason: 'Bank login and fraud alerts go to Gmail',
        action: 'migrate',
      },
    },
    progress: {
      'chase.com': { status: 'migrated', steps: { m1: true, m2: false } },
    },
  }
}

describe('round trip', () => {
  it('writes a store and reads back a deep-equal copy', () => {
    const backend = memoryBackend()
    const original = populated()

    expect(save(backend, original)).toBe(true)
    const result = load(backend)

    expect(result.status).toBe('loaded')
    expect(result.store).toEqual(original)
  })

  it('writes under the documented key', () => {
    const backend = memoryBackend()
    save(backend, emptyStore())
    expect(Object.keys(backend.cells)).toContain(STORAGE_KEY)
  })

  it('reports an empty store when nothing has been written yet', () => {
    const result = load(memoryBackend())
    expect(result.status).toBe('empty')
    expect(result.store).toEqual(emptyStore())
  })

  it('survives a round trip through exportJson', () => {
    const original = populated()
    const parsed = parseStored(exportJson(original))
    expect(parsed.ok).toBe(true)
    if (parsed.ok) expect(parsed.store).toEqual(original)
  })
})

describe('a schema version mismatch is rejected rather than half-applied', () => {
  it('rejects a newer version and hands back an empty store, not a partial one', () => {
    const stale = { ...populated(), v: 2 }
    const backend = memoryBackend({ [STORAGE_KEY]: JSON.stringify(stale) })

    const result = load(backend)

    expect(result.status).toBe('rejected')
    expect(result.store).toEqual(emptyStore())
    expect(result.store.emails).toEqual([])
  })

  it('rejects a missing version', () => {
    const { v: _v, ...noVersion } = populated()
    const backend = memoryBackend({ [STORAGE_KEY]: JSON.stringify(noVersion) })
    expect(load(backend).status).toBe('rejected')
  })

  it('leaves the stored text untouched when it rejects, so nothing is destroyed', () => {
    const text = JSON.stringify({ ...populated(), v: 99 })
    const backend = memoryBackend({ [STORAGE_KEY]: text })

    load(backend)

    expect(backend.cells[STORAGE_KEY]).toBe(text)
  })

  it.each([
    ['not valid JSON', 'this is not json'],
    ['an array rather than an object', '[1, 2, 3]'],
    ['emails holding a non-string', JSON.stringify({ ...populated(), emails: ['a', 7] })],
    ['gmailSites missing', JSON.stringify({ ...populated(), gmailSites: undefined })],
    ['rankings as a list', JSON.stringify({ ...populated(), rankings: [] })],
    ['progress as a string', JSON.stringify({ ...populated(), progress: 'none' })],
  ])('rejects %s', (_label, text) => {
    const result = parseStored(text)
    expect(result.ok).toBe(false)
  })

  it('explains why it rejected, so the reason can be surfaced', () => {
    const result = parseStored(JSON.stringify({ ...populated(), v: 2 }))
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.reason).toContain('schema version')
  })
})

describe('availability probe', () => {
  it('returns true for a working backend', () => {
    expect(isStorageAvailable(memoryBackend())).toBe(true)
  })

  it('returns false when the backend throws, without the throw escaping', () => {
    expect(() => isStorageAvailable(throwingBackend())).not.toThrow()
    expect(isStorageAvailable(throwingBackend())).toBe(false)
  })

  it('returns false when there is no backend at all', () => {
    expect(isStorageAvailable(null)).toBe(false)
  })

  it('leaves no probe key behind', () => {
    const backend = memoryBackend()
    isStorageAvailable(backend)
    expect(Object.keys(backend.cells)).toEqual([])
  })
})

describe('a failing backend never breaks the flow', () => {
  it('load reports unavailable and still hands back a usable empty store', () => {
    const result = load(throwingBackend())
    expect(result.status).toBe('unavailable')
    expect(result.store).toEqual(emptyStore())
  })

  it('load reports unavailable when there is no backend', () => {
    expect(load(null).status).toBe('unavailable')
  })

  it('save returns false rather than throwing when the write is refused', () => {
    expect(() => save(throwingBackend(), populated())).not.toThrow()
    expect(save(throwingBackend(), populated())).toBe(false)
  })

  it('save returns false when there is no backend', () => {
    expect(save(null, populated())).toBe(false)
  })
})

describe('browserBackend', () => {
  it('returns null when the global localStorage getter itself throws', () => {
    const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      get() {
        throw new DOMException('denied', 'SecurityError')
      },
    })
    try {
      expect(browserBackend()).toBeNull()
    } finally {
      if (original) Object.defineProperty(globalThis, 'localStorage', original)
      else Reflect.deleteProperty(globalThis, 'localStorage')
    }
  })

  it('returns null when there is no localStorage at all', () => {
    expect(browserBackend()).toBeNull()
  })
})

describe('record values are validated, not just their container', () => {
  it.each([
    ['a progress entry that is null', { ...populated(), progress: { 'chase.com': null } }],
    ['a progress entry with no steps', { ...populated(), progress: { 'chase.com': { status: 'todo' } } }],
    ['a progress entry with a non-boolean step', {
      ...populated(),
      progress: { 'chase.com': { status: 'todo', steps: { m1: 'yes' } } },
    }],
    ['a progress entry with an unknown status', {
      ...populated(),
      progress: { 'chase.com': { status: 'archived', steps: {} } },
    }],
    ['a progress entry with a bogus severity override', {
      ...populated(),
      progress: { 'chase.com': { status: 'todo', severityOverride: 'urgent', steps: {} } },
    }],
    ['a ranking that is a string', { ...populated(), rankings: { 'a.com': 'nope' } }],
    ['a ranking with an unknown severity', {
      ...populated(),
      rankings: { 'a.com': { site: 'a.com', category: 'X', severity: 'urgent', reason: 'r', action: 'migrate' } },
    }],
    ['a ranking with an unknown action', {
      ...populated(),
      rankings: { 'a.com': { site: 'a.com', category: 'X', severity: 'low', reason: 'r', action: 'ignore' } },
    }],
    ['an email that is not an address', { ...populated(), emails: ['jane.smith@gmail.com', 'not-an-address'] }],
  ])('rejects %s rather than handing back a value the types lie about', (_label, raw) => {
    const result = parseStored(JSON.stringify(raw))
    expect(result.ok).toBe(false)
  })

  it('accepts a progress entry carrying a valid severity override', () => {
    const raw = { ...populated(), progress: { 'chase.com': { status: 'todo', severityOverride: 'high', steps: {} } } }
    expect(parseStored(JSON.stringify(raw)).ok).toBe(true)
  })
})

describe('an unreadable store is preserved rather than destroyed', () => {
  it('copies the original text to the backup key', () => {
    const text = JSON.stringify({ ...populated(), v: 2 })
    const backend = memoryBackend({ [STORAGE_KEY]: text })

    expect(preserveUnreadable(backend)).toBe(true)

    expect(backend.cells[UNREADABLE_BACKUP_KEY]).toBe(text)
    expect(backend.cells[STORAGE_KEY]).toBe(text)
  })

  it('does nothing when there was never anything stored', () => {
    const backend = memoryBackend()
    expect(preserveUnreadable(backend)).toBe(false)
    expect(Object.keys(backend.cells)).toEqual([])
  })

  it('returns false rather than throwing on a failing backend', () => {
    expect(() => preserveUnreadable(throwingBackend())).not.toThrow()
    expect(preserveUnreadable(throwingBackend())).toBe(false)
    expect(preserveUnreadable(null)).toBe(false)
  })

  it('a later save replaces only the live key, leaving the backup intact', () => {
    const text = JSON.stringify({ ...populated(), v: 2 })
    const backend = memoryBackend({ [STORAGE_KEY]: text })

    preserveUnreadable(backend)
    save(backend, emptyStore())

    expect(backend.cells[UNREADABLE_BACKUP_KEY]).toBe(text)
    expect(backend.cells[STORAGE_KEY]).not.toBe(text)
  })
})
