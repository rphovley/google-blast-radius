import { describe, expect, it } from 'vitest'
import { emptyStore } from '../storage/local'
import { variantsOf } from '../parsers/gmail'
import type { Stored } from '../types'
import { batchesOf } from './batch'
import { scanPrompt } from './scan'
import { buildPrompt, estimateTokens, GMAIL_LINK, PREAMBLE, promptSites, siteTable, SSO_LINK } from './prompt'

const EMAILS = ['jane.smith@gmail.com', 'jane@smithdesign.co']
const SSO_SITES = ['Notion', 'coinbase.com', 'Figma']
const GMAIL_SITES = ['chase.com', 'namecheap.com', 'amazon.com']

function storeWith(overrides: Partial<Stored> = {}): Stored {
  return { ...emptyStore(), emails: EMAILS, ssoSites: SSO_SITES, gmailSites: GMAIL_SITES, ...overrides }
}

function everyString(value: unknown): string[] {
  if (typeof value === 'string') return [value]
  if (Array.isArray(value)) return value.flatMap(everyString)
  if (typeof value === 'object' && value !== null) return Object.values(value).flatMap(everyString)
  return []
}

describe('promptSites', () => {
  it('labels SSO sites google sign-in and Gmail sites gmail login', () => {
    expect(promptSites(storeWith())).toEqual([
      { site: 'Notion', link: SSO_LINK },
      { site: 'coinbase.com', link: SSO_LINK },
      { site: 'Figma', link: SSO_LINK },
      { site: 'chase.com', link: GMAIL_LINK },
      { site: 'namecheap.com', link: GMAIL_LINK },
      { site: 'amazon.com', link: GMAIL_LINK },
    ])
  })

  it('sends a site reached both ways once, as google sign-in', () => {
    const sites = promptSites(storeWith({ ssoSites: ['notion.so'], gmailSites: ['Notion.so'] }))
    expect(sites).toEqual([{ site: 'notion.so', link: SSO_LINK }])
  })

  it('carries no field other than the site name and its link', () => {
    for (const entry of promptSites(storeWith())) {
      expect(Object.keys(entry).sort()).toEqual(['link', 'site'])
    }
  })

  it('is empty when nothing was collected', () => {
    expect(promptSites(emptyStore())).toEqual([])
  })
})

describe('buildPrompt', () => {
  it('writes one line per site, naming the site and its link', () => {
    const sites = promptSites(storeWith())
    const table = siteTable(sites).split('\n')
    expect(table).toHaveLength(sites.length)
    for (const [index, entry] of sites.entries()) {
      expect(table[index]).toMatch(new RegExp(`^${entry.site} +${entry.link}$`))
    }
  })

  it('contains every site name and both link labels', () => {
    const prompt = buildPrompt(promptSites(storeWith()))
    for (const site of [...SSO_SITES, ...GMAIL_SITES]) expect(prompt).toContain(site)
    expect(prompt).toContain(SSO_LINK)
    expect(prompt).toContain(GMAIL_LINK)
  })

  it('keeps the instructions even with no sites to rank', () => {
    expect(buildPrompt([])).toBe(PREAMBLE)
  })

  it('estimates tokens from the length of the text it would send', () => {
    const prompt = buildPrompt(promptSites(storeWith()))
    expect(estimateTokens(prompt)).toBe(Math.round(prompt.length / 4))
  })
})

describe('nothing but site names and link types leaves the browser', () => {
  const store = storeWith({
    gmailSites: [...GMAIL_SITES, 'old-photo-forum.example'],
    rankings: {
      'chase.com': {
        site: 'chase.com',
        category: 'Finance',
        severity: 'critical',
        reason: 'Bank login and fraud alerts go to Gmail',
        action: 'migrate',
      },
    },
    progress: { 'chase.com': { status: 'migrated', steps: { 'change-email': true } } },
  })

  const secrets = [
    ...store.emails,
    ...store.emails.flatMap(variantsOf),
    ...store.emails.map((email) => email.split('@')[0] ?? ''),
    ...store.emails.map((email) => (email.split('@')[0] ?? '').replaceAll('.', '')),
  ].filter((secret) => secret !== '')

  const batches = batchesOf(promptSites(store), 3)

  it('derives its secret list from the stored addresses rather than a typed one', () => {
    expect(secrets).toContain('jane.smith@gmail.com')
    expect(secrets).toContain('janesmith@gmail.com')
    expect(secrets).toContain('jane.smith')
    expect(secrets).toContain('janesmith')
    expect(secrets).toContain('jane')
  })

  it('finds none of them anywhere in any batch it would send', () => {
    expect(batches.length).toBeGreaterThan(1)
    for (const batch of batches) {
      const payload = buildPrompt(batch).toLowerCase()
      for (const secret of secrets) {
        expect({ secret, found: payload.includes(secret.toLowerCase()) }).toEqual({ secret, found: false })
      }
    }
  })

  it('serializes nothing from the store but the site names and the two link labels', () => {
    for (const batch of batches) {
      const sent = new Set(everyString(batch))
      for (const value of sent) {
        expect([...store.ssoSites, ...store.gmailSites, SSO_LINK, GMAIL_LINK]).toContain(value)
      }
    }
  })

  it('reports zero addresses and zero usernames when it scans the built text', () => {
    for (const batch of batches) {
      const prompt = buildPrompt(batch)
      expect(scanPrompt(prompt, batch, store.emails)).toEqual({
        siteNames: batch.length,
        addresses: 0,
        usernames: 0,
        found: [],
      })
    }
  })
})
