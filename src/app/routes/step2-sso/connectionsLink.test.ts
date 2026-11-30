import { readFileSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join, sep } from 'node:path'
import { describe, expect, it } from 'vitest'
import { GOOGLE_CONNECTIONS_URL } from './bookmarklet'

const SCREENS_ROOT = fileURLToPath(new URL('../../', import.meta.url))
const STEP_2 = 'routes/step2-sso/Step2Route.tsx'
const CLAIMS_ALREADY_FILTERED = /\b(?:pre-)?filtered\b/i

const linkIsFiltered = new URL(GOOGLE_CONNECTIONS_URL).search !== ''

function screenSources(): { path: string; text: string }[] {
  return readdirSync(SCREENS_ROOT, { recursive: true, encoding: 'utf-8' })
    .filter((entry) => entry.endsWith('.tsx'))
    .map((entry) => ({
      path: entry.split(sep).join('/'),
      text: readFileSync(join(SCREENS_ROOT, entry), 'utf-8'),
    }))
}

function screen(path: string): string {
  const found = screenSources().find((candidate) => candidate.path === path)
  if (found === undefined) throw new Error(`no screen at ${path}`)
  return found.text
}

describe('step 2 cannot promise a filter the connections link does not apply', () => {
  it('finds the screens it is meant to be guarding', () => {
    const paths = screenSources().map((candidate) => candidate.path)
    expect(paths.length).toBeGreaterThan(0)
    expect(paths).toContain(STEP_2)
  })

  it('lets no screen say a list arrives already filtered while the link does not filter it', () => {
    if (linkIsFiltered) return
    const claiming = screenSources()
      .filter((candidate) => CLAIMS_ALREADY_FILTERED.test(candidate.text))
      .map((candidate) => candidate.path)
    expect({
      claiming,
      connectionsUrl: GOOGLE_CONNECTIONS_URL,
      note: 'a screen says something arrives "filtered" but the connections link carries no filter; reword it, or give the link a filter it really applies',
    }).toEqual({
      claiming: [],
      connectionsUrl: GOOGLE_CONNECTIONS_URL,
      note: 'a screen says something arrives "filtered" but the connections link carries no filter; reword it, or give the link a filter it really applies',
    })
  })

  it('makes step 2 say so once the link does filter it', () => {
    if (!linkIsFiltered) return
    expect(screen(STEP_2)).toMatch(CLAIMS_ALREADY_FILTERED)
  })

  it('tells the reader to narrow the list themselves while the link does not', () => {
    if (linkIsFiltered) return
    expect(screen(STEP_2)).toMatch(/\bfilter\b/)
    expect(screen(STEP_2)).toMatch(/Sign in with Google/)
  })
})
