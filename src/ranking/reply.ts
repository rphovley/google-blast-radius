import type { Ranking, RankingAction, Severity, Stored } from '../types'
import { siteKey } from './cache'

export const FALLBACK_SEVERITY: Severity = 'low'
export const FALLBACK_ACTION: RankingAction = 'migrate'
export const FALLBACK_CATEGORY = 'Other'
export const EXCERPT_LENGTH = 160
const MAX_CANDIDATES = 24

const SEVERITIES: readonly Severity[] = ['critical', 'high', 'medium', 'low']
const FENCE = /```[\w+-]*\r?\n([\s\S]*?)\r?\n?```/g

export class ReplyParseError extends Error {
  readonly excerpt: string

  constructor(excerpt: string) {
    super('that reply was not a JSON array of rankings')
    this.name = 'ReplyParseError'
    this.excerpt = excerpt
  }
}

export type ReplyOutcome = {
  rankings: Ranking[]
  sent: number
  matched: number
  unsent: number
  elsewhere: number
  later: number
  duplicates: number
  malformed: number
  unmatched: string[]
}

export function replyExcerpt(text: string): string {
  const collapsed = text.trim().replace(/\s+/g, ' ')
  if (collapsed.length <= EXCERPT_LENGTH) return collapsed
  return `${collapsed.slice(0, EXCERPT_LENGTH).trimEnd()}…`
}

function balancedSpans(text: string, limit: number): string[] {
  const spans: string[] = []
  let starts = 0
  for (let start = 0; start < text.length && spans.length < limit && starts < limit; start += 1) {
    if (text[start] !== '[') continue
    starts += 1
    let depth = 0
    let quoted = false
    for (let index = start; index < text.length; index += 1) {
      const char = text[index]
      if (quoted) {
        if (char === '\\') index += 1
        else if (char === '"') quoted = false
        continue
      }
      if (char === '"') quoted = true
      else if (char === '[') depth += 1
      else if (char === ']') {
        depth -= 1
        if (depth === 0) {
          spans.push(text.slice(start, index + 1))
          break
        }
      }
    }
  }
  return spans
}

export function replyCandidates(text: string): string[] {
  const trimmed = text.trim()
  const candidates = [...trimmed.matchAll(FENCE)].map((fenced) => (fenced[1] ?? '').trim())
  candidates.push(trimmed)
  candidates.push(...balancedSpans(trimmed, MAX_CANDIDATES))
  return candidates.filter((candidate) => candidate !== '')
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function asSeverity(value: unknown): Severity {
  if (typeof value !== 'string') return FALLBACK_SEVERITY
  const lowered = value.trim().toLowerCase()
  return (SEVERITIES as readonly string[]).includes(lowered) ? (lowered as Severity) : FALLBACK_SEVERITY
}

function asAction(value: unknown): RankingAction {
  if (typeof value !== 'string') return FALLBACK_ACTION
  return value.trim().toLowerCase() === 'delete' ? 'delete' : FALLBACK_ACTION
}

function asText(value: unknown, fallback: string): string {
  if (typeof value !== 'string') return fallback
  const trimmed = value.trim()
  return trimmed === '' ? fallback : trimmed
}

function namedSite(entry: unknown): string | null {
  if (!isPlainRecord(entry)) return null
  const site = entry['site']
  if (typeof site !== 'string') return null
  const trimmed = site.trim()
  return trimmed === '' ? null : trimmed
}

function rankingArrayIn(text: string): unknown[] | null {
  for (const candidate of replyCandidates(text)) {
    let raw: unknown
    try {
      raw = JSON.parse(candidate)
    } catch {
      continue
    }
    if (Array.isArray(raw) && raw.some((entry) => namedSite(entry) !== null)) return raw
  }
  return null
}

export function parseReply(
  text: string,
  sent: readonly string[],
  listed: { ranked?: readonly string[]; known?: readonly string[] } = {},
): ReplyOutcome {
  const raw = rankingArrayIn(text)
  if (raw === null) throw new ReplyParseError(replyExcerpt(text))

  const canonical = new Map(sent.map((site) => [siteKey(site), site]))
  const alreadyRanked = new Set((listed.ranked ?? []).map(siteKey))
  const onTheList = new Set((listed.known ?? sent).map(siteKey))
  const rankings: Ranking[] = []
  const taken = new Set<string>()
  let unsent = 0
  let elsewhere = 0
  let later = 0
  let duplicates = 0
  let malformed = 0

  for (const entry of raw) {
    const named = namedSite(entry)
    if (named === null) {
      malformed += 1
      continue
    }
    const key = siteKey(named)
    const site = canonical.get(key)
    if (site === undefined) {
      if (alreadyRanked.has(key)) elsewhere += 1
      else if (onTheList.has(key)) later += 1
      else unsent += 1
      continue
    }
    if (taken.has(key)) {
      duplicates += 1
      continue
    }
    taken.add(key)
    const fields = isPlainRecord(entry) ? entry : {}
    rankings.push({
      site,
      category: asText(fields['category'], FALLBACK_CATEGORY),
      severity: asSeverity(fields['severity']),
      reason: asText(fields['reason'], ''),
      action: asAction(fields['action']),
    })
  }

  return {
    rankings,
    sent: sent.length,
    matched: rankings.length,
    unsent,
    elsewhere,
    later,
    duplicates,
    malformed,
    unmatched: sent.filter((site) => !taken.has(siteKey(site))),
  }
}

export function mergeRankings(store: Stored, rankings: readonly Ranking[]): Stored {
  if (rankings.length === 0) return store
  const merged = { ...store.rankings }
  for (const ranking of rankings) merged[ranking.site] = ranking
  return { ...store, rankings: merged }
}
