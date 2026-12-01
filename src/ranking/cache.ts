import type { Ranking } from '../types'

export function siteKey(site: string): string {
  return site.trim().toLowerCase()
}

export function rankedKeys(rankings: Readonly<Record<string, Ranking>>): Set<string> {
  return new Set(Object.keys(rankings).map(siteKey))
}

export function unranked<T extends { site: string }>(
  sites: readonly T[],
  rankings: Readonly<Record<string, Ranking>>,
): T[] {
  const ranked = rankedKeys(rankings)
  return sites.filter((entry) => !ranked.has(siteKey(entry.site)))
}
