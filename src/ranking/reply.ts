import type { Ranking, RankingAction, Severity, Stored } from '../types'
import { siteKey } from './cache'

export const FALLBACK_SEVERITY: Severity = 'low'
export const FALLBACK_ACTION: RankingAction = 'migrate'
export const FALLBACK_CATEGORY = 'Other'
export const EXCERPT_LENGTH = 160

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
  duplicates: number
  malformed: number
  unmatched: string[]
}

export function replyExcerpt(text: string): string {
  const collapsed = text.trim().replace(/\s+/g, ' ')
  if (collapsed.length <= EXCERPT_LENGTH) return collapsed
  return `${collapsed.slice(0, EXCERPT_LENGTH).trimEnd()}…`
}

export function replyCandidates(text: string): string[] {
  const trimmed = text.trim()
  const candidates = [...trimmed.matchAll(FENCE)].map((fenced) => (fenced[1] ?? '').trim())
  candidates.push(trimmed)
  const open = trimmed.indexOf('[')
  const close = trimmed.lastIndexOf(']')
  if (open !== -1 && close > open) candidates.push(trimmed.slice(open, close + 1))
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

export function parseReply(text: string, sent: readonly string[]): ReplyOutcome {
  const raw = rankingArrayIn(text)
  if (raw === null) throw new ReplyParseError(replyExcerpt(text))

  const canonical = new Map(sent.map((site) => [siteKey(site), site]))
  const rankings: Ranking[] = []
  const taken = new Set<string>()
  let unsent = 0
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
      unsent += 1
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
