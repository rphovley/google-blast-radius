import { describe, expect, it } from 'vitest'
import type { Ranking } from '../types'
import { isRanked, unranked } from './cache'

function ranking(site: string): Ranking {
  return { site, category: 'Finance', severity: 'critical', reason: 'Money moves through it', action: 'migrate' }
}

const CACHED: Record<string, Ranking> = {
  'chase.com': ranking('chase.com'),
  'coinbase.com': ranking('coinbase.com'),
}

describe('unranked', () => {
  it('returns only the sites with no cached ranking', () => {
    const mixed = [{ site: 'chase.com' }, { site: 'notion.so' }, { site: 'coinbase.com' }, { site: 'amazon.com' }]
    expect(unranked(mixed, CACHED)).toEqual([{ site: 'notion.so' }, { site: 'amazon.com' }])
  })

  it('sends nothing when every site is already ranked', () => {
    expect(unranked([{ site: 'chase.com' }, { site: 'coinbase.com' }], CACHED)).toEqual([])
  })

  it('sends everything when the cache is empty', () => {
    const all = [{ site: 'chase.com' }, { site: 'notion.so' }]
    expect(unranked(all, {})).toEqual(all)
  })

  it('treats a cached site as ranked whatever case or padding it was stored under', () => {
    expect(unranked([{ site: 'Chase.com' }, { site: ' coinbase.com ' }], CACHED)).toEqual([])
  })

  it('keeps the fields the caller passed in rather than rebuilding them', () => {
    const entry = { site: 'notion.so', link: 'google sign-in' } as const
    expect(unranked([entry], CACHED)[0]).toBe(entry)
  })
})

describe('isRanked', () => {
  it('is true only for a site the cache holds', () => {
    expect(isRanked('chase.com', CACHED)).toBe(true)
    expect(isRanked('notion.so', CACHED)).toBe(false)
  })
})
