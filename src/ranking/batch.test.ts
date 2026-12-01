import { describe, expect, it } from 'vitest'
import { emptyStore } from '../storage/local'
import { BATCH_SIZE, batchesOf } from './batch'
import { promptSites, type PromptSite } from './prompt'

function sites(count: number): PromptSite[] {
  return promptSites({
    ...emptyStore(),
    ssoSites: [],
    gmailSites: Array.from({ length: count }, (_unused, index) => `site-${index}.example`),
  })
}

describe('batchesOf', () => {
  it('splits 212 sites into 150 and 62 at the configured size', () => {
    const batches = batchesOf(sites(212))
    expect(BATCH_SIZE).toBe(150)
    expect(batches.map((batch) => batch.length)).toEqual([150, 62])
  })

  it('never splits a site across two batches', () => {
    const all = sites(212)
    const batches = batchesOf(all)
    expect(batches.flat()).toEqual(all)
    const seen = new Set(batches.flat().map((entry) => entry.site))
    expect(seen.size).toBe(all.length)
    for (const batch of batches) {
      for (const entry of batch) {
        expect(all).toContainEqual(entry)
      }
    }
  })

  it('keeps a list that fits in one batch whole', () => {
    expect(batchesOf(sites(BATCH_SIZE)).map((batch) => batch.length)).toEqual([BATCH_SIZE])
  })

  it('returns no batches for an empty list', () => {
    expect(batchesOf([])).toEqual([])
  })

  it('splits at a size the caller chooses', () => {
    expect(batchesOf([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]])
  })

  it('refuses a size that would never finish', () => {
    expect(() => batchesOf([1, 2], 0)).toThrow(/at least 1/)
  })
})
