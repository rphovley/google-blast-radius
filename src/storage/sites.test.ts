import { describe, expect, it } from 'vitest'
import { allSites, uniqueSites } from './sites'

describe('allSites', () => {
  it('counts the SSO list and the Gmail list together', () => {
    const store = { ssoSites: ['Notion', 'Figma', 'Zoom'], gmailSites: ['chase.com', 'namecheap.com'] }
    expect(allSites(store)).toEqual(['Notion', 'Figma', 'Zoom', 'chase.com', 'namecheap.com'])
    expect(allSites(store)).toHaveLength(5)
  })

  it('counts SSO sites even when nothing was matched in step 3', () => {
    expect(allSites({ ssoSites: ['Notion', 'Figma'], gmailSites: [] })).toEqual(['Notion', 'Figma'])
  })

  it('counts Gmail sites even when step 2 was skipped', () => {
    expect(allSites({ ssoSites: [], gmailSites: ['chase.com'] })).toEqual(['chase.com'])
  })

  it('is empty only when both lists are', () => {
    expect(allSites({ ssoSites: [], gmailSites: [] })).toEqual([])
  })

  it('keeps a site reached both ways only once', () => {
    expect(allSites({ ssoSites: ['notion.so'], gmailSites: ['notion.so'] })).toEqual(['notion.so'])
  })

  it('treats the same name in different cases as one site across the two lists', () => {
    expect(allSites({ ssoSites: ['Notion.so'], gmailSites: ['notion.so'] })).toEqual(['Notion.so'])
  })

  it('keeps the SSO spelling when the two lists disagree on case', () => {
    expect(allSites({ ssoSites: ['GitHub'], gmailSites: ['github'] })).toEqual(['GitHub'])
  })
})

describe('uniqueSites', () => {
  it('drops blank and whitespace-only entries', () => {
    expect(uniqueSites(['', '   ', 'chase.com'])).toEqual(['chase.com'])
  })

  it('trims surrounding whitespace before comparing', () => {
    expect(uniqueSites([' chase.com '], ['chase.com'])).toEqual(['chase.com'])
  })

  it('deduplicates within a single list as well as across lists', () => {
    expect(uniqueSites(['a.com', 'a.com'], ['a.com'])).toEqual(['a.com'])
  })
})
