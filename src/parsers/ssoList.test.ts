import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { MAX_NAME_LENGTH, MAX_NAME_WORDS, parseSsoList } from './ssoList'

describe('parseSsoList', () => {
  it('yields one trimmed name per line', () => {
    expect(parseSsoList('Notion\n  Figma  \nCanva')).toEqual(['Notion', 'Figma', 'Canva'])
  })

  it('deduplicates case-insensitively and keeps the first spelling', () => {
    expect(parseSsoList('Notion\nnotion\nNOTION\nFigma')).toEqual(['Notion', 'Figma'])
  })

  it('drops a lone elision marker', () => {
    expect(parseSsoList('Notion\nFigma\n…')).toEqual(['Notion', 'Figma'])
    expect(parseSsoList('Notion\n...')).toEqual(['Notion'])
  })

  it('returns an empty list for an empty or whitespace-only paste', () => {
    expect(parseSsoList('')).toEqual([])
    expect(parseSsoList('   \n\t\n  ')).toEqual([])
    expect(parseSsoList('…')).toEqual([])
  })

  it('skips blank interior lines', () => {
    expect(parseSsoList('Notion\n\n\nFigma\n\n')).toEqual(['Notion', 'Figma'])
  })

  it('keeps names containing spaces intact', () => {
    expect(parseSsoList('Apple Account\nOld photo forum')).toEqual(['Apple Account', 'Old photo forum'])
  })

  it('accepts carriage-return line endings', () => {
    expect(parseSsoList('Notion\r\nFigma\r\n')).toEqual(['Notion', 'Figma'])
  })

  it('rejects prose, which is how a mistaken paste reaches the empty state', () => {
    const prose =
      'These are the sites you would lose the moment your Google account is suspended, and Google lists them on your connections page.'
    expect(parseSsoList(prose)).toEqual([])
    expect(parseSsoList('Notion\nthis line has far too many words to ever be an app name')).toEqual(['Notion'])
  })

  it('keeps the longest app names Google actually lists', () => {
    expect(parseSsoList('Adobe Acrobat Sign for Google Workspace')).toEqual(['Adobe Acrobat Sign for Google Workspace'])
  })

  it('accepts a name right at each limit and rejects one past it', () => {
    const longest = 'N'.repeat(MAX_NAME_LENGTH)
    expect(parseSsoList(longest)).toEqual([longest])
    expect(parseSsoList('N'.repeat(MAX_NAME_LENGTH + 1))).toEqual([])

    const wordiest = Array.from({ length: MAX_NAME_WORDS }, (_, i) => `w${i}`).join(' ')
    expect(parseSsoList(wordiest)).toEqual([wordiest])
    expect(parseSsoList(`${wordiest} extra`)).toEqual([])
  })
})

describe('the bookmarklet filters names by the same rule this parser does', () => {
  const source = readFileSync(new URL('../../bookmarklet/copy-connections.js', import.meta.url), 'utf-8')
  const constantIn = (name: string) => Number(new RegExp(`${name} = (\\d+)`).exec(source)?.[1])

  it('shares the length limit, so nothing the bookmarklet copies is dropped on paste', () => {
    expect(constantIn('MAX_NAME_LENGTH')).toBe(MAX_NAME_LENGTH)
  })

  it('shares the word limit', () => {
    expect(constantIn('MAX_NAME_WORDS')).toBe(MAX_NAME_WORDS)
  })

  it('still makes no network call of any kind, which is what step 2 promises', () => {
    const egress = [
      /\bfetch\s*\(/,
      /XMLHttpRequest/,
      /sendBeacon/,
      /WebSocket/,
      /EventSource/,
      /\bWorker\s*\(/,
      /\bRequest\s*\(/,
      /new Image/,
      /\bimport\s*\(/,
      /window\.open|\bopen\s*\(/,
      /\.src\s*=/,
      /\.action\s*=/,
      /\.submit\s*\(/,
      /createElement\((['"`])(?:img|script|iframe|link|form)\1\)/i,
      /\bnavigator\.(?!clipboard)/,
    ]
    for (const pattern of egress) expect(source).not.toMatch(pattern)
  })

  it('is the ~40-line script the step 2 link promises', () => {
    expect(source.trimEnd().split('\n').length).toBeLessThanOrEqual(40)
  })
})
