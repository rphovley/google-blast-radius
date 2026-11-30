import { normalizeAddress } from './gmail'

export const MAX_COLUMNS = 2

const DELIMITERS = new Set(['\t', ','])
const SECONDARY = [/\s+/, /;/, /\|/]

const LABEL = '[\\p{L}\\p{N}_](?:[\\p{L}\\p{N}_-]*[\\p{L}\\p{N}_])?'
const HOST = new RegExp(`^${LABEL}(?:\\.${LABEL})+$`, 'u')
const SCHEME = /^[a-z][a-z0-9+.-]*:\/\//i
const AT_FORMS = /[@＠﹫]/

type Field = { value: string; quoted: boolean }

export type TwoColumnRefusal = { refused: 'too-many-columns'; columns: number }

export type TwoColumnMatches = { refused: null; rows: number; matched: number; sites: string[] }

export type TwoColumnOutcome = TwoColumnMatches | TwoColumnRefusal

function parseRecords(text: string, quoting: boolean): Field[][] | null {
  const records: Field[][] = []
  let record: Field[] = []
  let value = ''
  let started = false
  let quoted = false
  let wasQuoted = false

  const endField = () => {
    record.push({ value: value.trim(), quoted: wasQuoted })
    value = ''
    started = false
    wasQuoted = false
  }
  const endRecord = () => {
    endField()
    records.push(record)
    record = []
  }

  for (let index = 0; index < text.length; index += 1) {
    const char = text.charAt(index)
    if (quoted) {
      if (char !== '"') {
        value += char
      } else if (text.charAt(index + 1) === '"') {
        value += '"'
        index += 1
      } else {
        const after = text.charAt(index + 1)
        if (after !== '' && after !== '\n' && !DELIMITERS.has(after)) return null
        quoted = false
      }
      continue
    }
    if (quoting && char === '"' && !started) {
      quoted = true
      started = true
      wasQuoted = true
    } else if (DELIMITERS.has(char)) {
      endField()
    } else if (char === '\n') {
      endRecord()
    } else {
      value += char
      started = true
    }
  }

  if (quoted) return null
  endRecord()
  return records
}

function withoutTrailingEmpty(record: readonly Field[]): Field[] {
  let end = record.length
  while (end > 1 && record[end - 1]?.value === '') end -= 1
  return record.slice(0, end)
}

function recordsOf(text: string): Field[][] {
  const parsed = parseRecords(text, true) ?? parseRecords(text, false) ?? []
  return parsed.map(withoutTrailingEmpty).filter((record) => record.some((field) => field.value !== ''))
}

function looksLikeAddress(word: string): boolean {
  const at = word.indexOf('@')
  return at !== -1 && word.slice(at).includes('.')
}

function hiddenParts(value: string): number {
  return value.split(/[\s;|]+/).filter((part) => part !== '').length
}

function columnsIn(record: readonly Field[]): number {
  if (record.length > MAX_COLUMNS) return record.length
  if (record.length === MAX_COLUMNS) {
    const username = record[1]
    if (username === undefined || username.quoted) return record.length
    return MAX_COLUMNS - 1 + hiddenParts(username.value)
  }
  const only = record[0]
  if (only === undefined || only.quoted) return 1
  for (const separator of SECONDARY) {
    const parts = only.value.split(separator).filter((part) => part !== '')
    if (parts.length > MAX_COLUMNS && parts.some(looksLikeAddress)) return parts.length
  }
  return 1
}

export function siteName(raw: string): string {
  const trimmed = raw.trim()
  if (trimmed === '') return ''
  if (AT_FORMS.test(trimmed) && !SCHEME.test(trimmed)) return ''

  const withoutScheme = trimmed.replace(SCHEME, '')
  const credentials = withoutScheme.lastIndexOf('@')
  const authority = withoutScheme.slice(credentials + 1).split(/[/?#]/)[0] ?? ''
  const host = authority
    .replace(/:\d+$/, '')
    .replace(/\.$/, '')
    .toLowerCase()

  if (!HOST.test(host)) return ''
  const bare = host.startsWith('www.') ? host.slice(4) : host
  return HOST.test(bare) ? bare : host
}

export function parseTwoColumn(text: string, addresses: readonly string[]): TwoColumnOutcome {
  const normalized = text.replace(/\r\n?/g, '\n')
  const records = recordsOf(normalized)

  const columns = records.reduce((widest, record) => Math.max(widest, columnsIn(record)), 0)
  if (columns > MAX_COLUMNS) return { refused: 'too-many-columns', columns }

  const stored = new Set(addresses.map(normalizeAddress).filter((address) => address !== null))
  const sites: string[] = []
  const seen = new Set<string>()
  let matched = 0

  for (const record of records) {
    const username = normalizeAddress(record[1]?.value ?? '')
    if (username === null || !stored.has(username)) continue
    const name = siteName(record[0]?.value ?? '')
    if (name === '') continue
    matched += 1
    if (seen.has(name)) continue
    seen.add(name)
    sites.push(name)
  }

  return { refused: null, rows: records.length, matched, sites }
}
