import { describe, expect, it } from 'vitest'
import { buildPrompt, GMAIL_LINK, PREAMBLE, promptSites, SSO_LINK, type PromptSite } from './prompt'
import { countSiteLines, scanPrompt } from './scan'

const EMAILS = ['jane.smith@gmail.com', 'jane@smithdesign.co']

const SITES: PromptSite[] = [
  { site: 'notion.so', link: SSO_LINK },
  { site: 'chase.com', link: GMAIL_LINK },
  { site: 'amazon.com', link: GMAIL_LINK },
]

const CLEAN = buildPrompt(SITES)

describe('the prompt we actually built', () => {
  it('counts one site name per line of the table', () => {
    expect(scanPrompt(CLEAN, EMAILS).siteNames).toBe(3)
    expect(countSiteLines(CLEAN)).toBe(3)
  })

  it('finds no address and no username in it', () => {
    expect(scanPrompt(CLEAN, EMAILS)).toEqual({
      siteNames: 3,
      addresses: 0,
      usernames: 0,
      found: [],
    })
  })

  it('does not mistake the instructions for data', () => {
    expect(scanPrompt(PREAMBLE, EMAILS)).toEqual({ siteNames: 0, addresses: 0, usernames: 0, found: [] })
  })
})

describe('a prompt that did leak', () => {
  it('finds a stored address pasted into it', () => {
    const scan = scanPrompt(`${CLEAN}\nsigned in as jane.smith@gmail.com\n`, EMAILS)
    expect(scan.addresses).toBe(1)
    expect(scan.found).toContain('jane.smith@gmail.com')
  })

  it('finds a stored address written in a variant spelling', () => {
    for (const variant of ['janesmith@gmail.com', 'jane.smith+shopping@gmail.com', 'jane.smith@googlemail.com']) {
      const scan = scanPrompt(`${CLEAN}\n${variant}\n`, EMAILS)
      expect({ variant, addresses: scan.addresses > 0 }).toEqual({ variant, addresses: true })
    }
  })

  it('finds a bare username even with no address around it', () => {
    const scan = scanPrompt(`${CLEAN}\naccount owner: janesmith\n`, EMAILS)
    expect(scan.usernames).toBe(1)
    expect(scan.found).toContain('janesmith')
  })

  it('finds an address belonging to nobody we stored', () => {
    const scan = scanPrompt(`${CLEAN}\nsomeone.else@example.org\n`, EMAILS)
    expect(scan.addresses).toBe(1)
    expect(scan.found).toContain('someone.else@example.org')
  })

  it('counts each leaked value once however often it appears', () => {
    const scan = scanPrompt(`${CLEAN}\njane.smith@gmail.com jane.smith@gmail.com\n`, EMAILS)
    expect(scan.addresses).toBe(1)
  })
})

describe('what the scan must not cry wolf about', () => {
  it('does not read a site name that contains a username as a leaked username', () => {
    const sites: PromptSite[] = [{ site: 'janesmith.com', link: GMAIL_LINK }, ...SITES]
    const scan = scanPrompt(buildPrompt(sites), EMAILS)
    expect({ usernames: scan.usernames, found: scan.found }).toEqual({ usernames: 0, found: [] })
  })

  it('does not read a site name that shares a word with an address as a leak', () => {
    const sites: PromptSite[] = [{ site: 'smithdesign.co', link: GMAIL_LINK }]
    expect(scanPrompt(buildPrompt(sites), EMAILS)).toEqual({
      siteNames: 1,
      addresses: 0,
      usernames: 0,
      found: [],
    })
  })

  it('still finds the whole address when its domain is also one of the sites', () => {
    const sites: PromptSite[] = [{ site: 'smithdesign.co', link: GMAIL_LINK }]
    const scan = scanPrompt(`${buildPrompt(sites)}\njane@smithdesign.co\n`, EMAILS)
    expect(scan.addresses).toBe(1)
    expect(scan.found).toContain('jane@smithdesign.co')
  })

  it('does not read a word of the fixed instructions as a leaked username', () => {
    const instructionWords = [
      'work',
      'finance',
      'social',
      'shopping',
      'money',
      'reason',
      'action',
      'category',
      'migrate',
      'delete',
    ]
    for (const word of instructionWords) {
      const emails = [`${word}@gmail.com`]
      expect({ word, scan: scanPrompt(CLEAN, emails) }).toEqual({
        word,
        scan: { siteNames: 3, addresses: 0, usernames: 0, found: [] },
      })
    }
  })

  it('still finds that same word when it leaks into the site table', () => {
    const scan = scanPrompt(`${CLEAN}\naccount owner: work\n`, ['work@gmail.com'])
    expect(scan.usernames).toBe(1)
    expect(scan.found).toContain('work')
  })

  it('does not read a word of the link labels as a leaked username', () => {
    for (const word of ['gmail', 'login', 'google', 'sign']) {
      const emails = [`${word}@gmail.com`]
      expect({ word, scan: scanPrompt(CLEAN, emails) }).toEqual({
        word,
        scan: { siteNames: 3, addresses: 0, usernames: 0, found: [] },
      })
    }
  })

  it('counts one leaked address once even with a full stop after it', () => {
    const scan = scanPrompt(`${CLEAN}\nwritten to jane@smithdesign.co.\n`, EMAILS)
    expect(scan.addresses).toBe(1)
    expect(scan.found).toEqual(['jane@smithdesign.co'])
  })

  it('finds the username wherever it stands as a whole word in a site name', () => {
    for (const name of ['jane.smith', 'jane.smith (work)', 'my jane.smith account', 'JANE.SMITH']) {
      const sites = promptSites({ ssoSites: [name], gmailSites: [] })
      const scan = scanPrompt(buildPrompt(sites), ['jane.smith@gmail.com'])
      expect({ name, flagged: scan.usernames > 0 }).toEqual({ name, flagged: true })
    }
  })

  it('reports a bare word that is also the local part, which is deliberate over-reporting', () => {
    const sites = promptSites({ ssoSites: ['Chase'], gmailSites: [] })
    expect(scanPrompt(buildPrompt(sites), ['chase@gmail.com']).usernames).toBe(1)
  })

  it('finds a username that was itself pasted in as a site name', () => {
    const store = { ssoSites: ['Notion', 'jane.smith'], gmailSites: ['amazon.com'] }
    const sites = promptSites(store)
    const prompt = buildPrompt(sites)
    expect(prompt).toContain('jane.smith')
    const scan = scanPrompt(prompt, ['jane.smith@gmail.com'])
    expect({ usernames: scan.usernames, found: scan.found }).toEqual({ usernames: 1, found: ['jane.smith'] })
  })

  it('keeps finding it when the username is the only site on the list', () => {
    const sites = promptSites({ ssoSites: ['janesmith'], gmailSites: [] })
    const scan = scanPrompt(buildPrompt(sites), ['jane.smith@gmail.com'])
    expect(scan.usernames).toBe(1)
  })

  it('stays quiet for a real site name that merely contains the username', () => {
    for (const name of ['janesmithdesign.com', 'janesmith.com', 'jane.smithdesign.co', 'smithdesign.co']) {
      const sites = promptSites({ ssoSites: [], gmailSites: [name] })
      const scan = scanPrompt(buildPrompt(sites), EMAILS)
      expect({ name, usernames: scan.usernames, found: scan.found }).toEqual({ name, usernames: 0, found: [] })
    }
  })

  it('ignores a local part too short to mean anything, so ordinary words stay quiet', () => {
    const sites = promptSites({ ssoSites: ['Node JS forum'], gmailSites: [] })
    expect(scanPrompt(buildPrompt(sites), ['js@acme.com'])).toEqual({
      siteNames: 1,
      addresses: 0,
      usernames: 0,
      found: [],
    })
  })

  it('finds an address even when its domain has no dot', () => {
    const scan = scanPrompt(`${CLEAN}\nadmin@intranet\n`, EMAILS)
    expect(scan.addresses).toBe(1)
    expect(scan.found).toContain('admin@intranet')
  })

  it('finds nothing when no address was ever stored', () => {
    expect(scanPrompt(CLEAN, [])).toEqual({ siteNames: 3, addresses: 0, usernames: 0, found: [] })
  })
})
