import type { Stored } from '../types'
import { uniqueSites } from '../storage/sites'

export const SSO_LINK = 'google sign-in'
export const GMAIL_LINK = 'gmail login'

export type SiteLink = typeof SSO_LINK | typeof GMAIL_LINK

export type PromptSite = { site: string; link: SiteLink }

export const PREAMBLE = `I am auditing which online accounts would become
unreachable if my Google account were suspended.

For each site below, return one JSON object with:
  site     - echo the name exactly as given
  category - e.g. Finance, Work, Shopping, Social
  severity - critical | high | medium | low
  reason   - one sentence, under 90 characters
  action   - migrate | delete

"google sign-in" means the only way in is Sign in with
Google. "gmail login" means the account is registered to
a Gmail address, so password resets and 2FA codes go
there.

Rank on how much real harm losing access would cause:
money, identity, irreplaceable data, or control of other
accounts. Reply with a JSON array and nothing else.
`

const COLUMN_GAP = 4

export function promptSites(store: Pick<Stored, 'ssoSites' | 'gmailSites'>): PromptSite[] {
  const sso = new Set(uniqueSites(store.ssoSites).map((name) => name.toLowerCase()))
  return uniqueSites(store.ssoSites, store.gmailSites).map((site) => ({
    site,
    link: sso.has(site.toLowerCase()) ? SSO_LINK : GMAIL_LINK,
  }))
}

export function siteTable(sites: readonly PromptSite[]): string {
  const width = sites.reduce((widest, entry) => Math.max(widest, entry.site.length), 0) + COLUMN_GAP
  return sites.map((entry) => `${entry.site.padEnd(width)}${entry.link}`).join('\n')
}

export function buildPrompt(sites: readonly PromptSite[]): string {
  if (sites.length === 0) return PREAMBLE
  return `${PREAMBLE}\n${siteTable(sites)}\n`
}

export function estimateTokens(prompt: string): number {
  return Math.round(prompt.length / 4)
}
