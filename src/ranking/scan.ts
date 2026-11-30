import { normalizeAddress, parseAddress, variantsOf } from '../parsers/gmail'
import { GMAIL_LINK, PREAMBLE, SSO_LINK, type PromptSite } from './prompt'

const EMAIL_SHAPED = /[^\s@]+@[^\s@]+\.[^\s@]+/g
const WORD_EDGE = '[\\p{L}\\p{N}._+-]'

export type PromptScan = {
  siteNames: number
  addresses: number
  usernames: number
  found: string[]
}

function standsAlone(word: string): RegExp {
  return new RegExp(`(?<!${WORD_EDGE})${escapeRegex(word)}(?!${WORD_EDGE})`, 'u')
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function tableOf(prompt: string): string {
  return prompt.startsWith(PREAMBLE) ? prompt.slice(PREAMBLE.length) : prompt
}

function withoutOurOwnWords(prompt: string, sites: readonly PromptSite[]): string {
  const known = [...sites.map((entry) => entry.site), SSO_LINK, GMAIL_LINK]
    .filter((word) => word !== '')
    .sort((a, b) => b.length - a.length)
  return prompt.replace(new RegExp(known.map(escapeRegex).join('|'), 'giu'), ' ')
}

function withoutAddressesAlreadyCounted(text: string, addresses: ReadonlySet<string>): string {
  return [...addresses].reduce((rest, address) => rest.replaceAll(address, ' '), text)
}

function addressForms(emails: readonly string[]): string[] {
  const forms = new Set<string>()
  for (const email of emails) {
    const trimmed = email.trim()
    if (trimmed === '') continue
    forms.add(trimmed.toLowerCase())
    const normalized = normalizeAddress(trimmed)
    if (normalized !== null) forms.add(normalized)
    for (const variant of variantsOf(trimmed)) forms.add(variant)
  }
  return [...forms]
}

function localForms(emails: readonly string[]): string[] {
  const forms = new Set<string>()
  for (const email of emails) {
    const parsed = parseAddress(email)
    if (parsed === null) continue
    const untagged = parsed.local.split('+')[0] ?? ''
    for (const form of [parsed.local, untagged, untagged.replaceAll('.', '')]) {
      if (form !== '') forms.add(form)
    }
  }
  return [...forms]
}

export function countSiteLines(prompt: string): number {
  return tableOf(prompt)
    .split('\n')
    .filter((line) => line.endsWith(SSO_LINK) || line.endsWith(GMAIL_LINK)).length
}

export function scanPrompt(prompt: string, sites: readonly PromptSite[], emails: readonly string[]): PromptScan {
  const lowered = prompt.toLowerCase()
  const found = new Set<string>()

  for (const form of addressForms(emails)) {
    if (standsAlone(form).test(lowered)) found.add(form)
  }
  const addresses = new Set(found)
  for (const shaped of prompt.matchAll(EMAIL_SHAPED)) {
    const token = shaped[0].toLowerCase().replace(/[.,;:!?)\]'"]+$/, '')
    if (token === '') continue
    addresses.add(token)
    found.add(token)
  }

  const bare = withoutAddressesAlreadyCounted(withoutOurOwnWords(tableOf(prompt), sites).toLowerCase(), addresses)
  const usernames = new Set<string>()
  for (const form of localForms(emails)) {
    if (standsAlone(form).test(bare)) {
      usernames.add(form)
      found.add(form)
    }
  }

  return {
    siteNames: countSiteLines(prompt),
    addresses: addresses.size,
    usernames: usernames.size,
    found: [...found].sort(),
  }
}
