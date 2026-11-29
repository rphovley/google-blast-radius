export const MAX_NAME_LENGTH = 64
export const MAX_NAME_WORDS = 8

const ELISION = /^[.…]+$/

function isPlausibleName(name: string): boolean {
  if (name === '') return false
  if (ELISION.test(name)) return false
  if (name.length > MAX_NAME_LENGTH) return false
  return name.split(/\s+/).length <= MAX_NAME_WORDS
}

export function parseSsoList(raw: string): string[] {
  const seen = new Set<string>()
  const names: string[] = []
  for (const line of raw.split(/\r?\n/)) {
    const name = line.trim()
    if (!isPlausibleName(name)) continue
    const key = name.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    names.push(name)
  }
  return names
}
