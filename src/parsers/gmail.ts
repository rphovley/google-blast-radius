export type AddressKind = 'gmail' | 'workspace'

export type ParsedAddress = {
  local: string
  domain: string
  kind: AddressKind
}

const GMAIL_DOMAINS = new Set(['gmail.com', 'googlemail.com'])
const CANONICAL_GMAIL_DOMAIN = 'gmail.com'
const EXAMPLE_TAG = 'shopping'

export function parseAddress(raw: string): ParsedAddress | null {
  const trimmed = raw.trim().toLowerCase()
  const at = trimmed.lastIndexOf('@')
  if (at <= 0 || at === trimmed.length - 1) return null

  const local = trimmed.slice(0, at)
  const domain = trimmed.slice(at + 1)
  if (/\s/.test(local) || /\s/.test(domain)) return null
  if (local.includes('@')) return null
  if (!domain.includes('.') || domain.startsWith('.') || domain.endsWith('.')) return null
  if (domain.includes('..')) return null

  return { local, domain, kind: GMAIL_DOMAINS.has(domain) ? 'gmail' : 'workspace' }
}

export function isValidAddress(raw: string): boolean {
  return parseAddress(raw) !== null
}

function stripTag(local: string): string {
  const plus = local.indexOf('+')
  return plus === -1 ? local : local.slice(0, plus)
}

export function normalizeAddress(raw: string): string | null {
  const parsed = parseAddress(raw)
  if (!parsed) return null

  const untagged = stripTag(parsed.local)
  if (parsed.kind === 'workspace') {
    if (untagged === '') return null
    return `${untagged}@${parsed.domain}`
  }

  const undotted = untagged.replaceAll('.', '')
  if (undotted === '') return null
  return `${undotted}@${CANONICAL_GMAIL_DOMAIN}`
}

export function addressesMatch(a: string, b: string): boolean {
  const left = normalizeAddress(a)
  const right = normalizeAddress(b)
  return left !== null && left === right
}

export function matchesAny(candidate: string, stored: readonly string[]): boolean {
  const target = normalizeAddress(candidate)
  if (target === null) return false
  return stored.some((entry) => normalizeAddress(entry) === target)
}

export function variantsOf(raw: string): string[] {
  const parsed = parseAddress(raw)
  if (!parsed || parsed.kind !== 'gmail') return []

  const untagged = stripTag(parsed.local)
  if (untagged === '') return []

  const undotted = untagged.replaceAll('.', '')
  const variants = [
    `${undotted}@${CANONICAL_GMAIL_DOMAIN}`,
    `${untagged}+${EXAMPLE_TAG}@${CANONICAL_GMAIL_DOMAIN}`,
    `${untagged}@googlemail.com`,
  ]

  const entered = raw.trim().toLowerCase()
  return variants.filter((variant, index) => variant !== entered && variants.indexOf(variant) === index)
}
