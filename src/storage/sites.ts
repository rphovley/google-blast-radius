import type { Stored } from '../types'

export function uniqueSites(...lists: ReadonlyArray<readonly string[]>): string[] {
  const seen = new Set<string>()
  const names: string[] = []
  for (const list of lists) {
    for (const name of list) {
      const trimmed = name.trim()
      const key = trimmed.toLowerCase()
      if (trimmed === '' || seen.has(key)) continue
      seen.add(key)
      names.push(trimmed)
    }
  }
  return names
}

export function allSites(store: Pick<Stored, 'ssoSites' | 'gmailSites'>): string[] {
  return uniqueSites(store.ssoSites, store.gmailSites)
}
