import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { build } from 'vite'

const REPO_ROOT = fileURLToPath(new URL('../../', import.meta.url))
const PUBLIC_FONTS = join(REPO_ROOT, 'public', 'fonts')
const REMOTE_FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com']
const FAMILIES = ['Inter', 'Space Grotesk', 'JetBrains Mono']
const LICENCES = ['LICENSE-Inter.txt', 'LICENSE-SpaceGrotesk.txt', 'LICENSE-JetBrainsMono.txt']
const FACE_URL = /url\(\s*['"]?([^'")\s]+)['"]?\s*\)/g

function indexHtml(): string {
  return readFileSync(join(REPO_ROOT, 'index.html'), 'utf-8')
}

function faceUrls(css: string): string[] {
  return [...css.matchAll(FACE_URL)].map((match) => match[1] as string)
}

function declaredFamilies(css: string): string[] {
  return [...css.matchAll(/font-family:\s*'([^']+)'/g)].map((match) => match[1] as string)
}

function shippedSources(): { path: string; text: string }[] {
  const entries = readdirSync(join(REPO_ROOT, 'src'), { recursive: true, encoding: 'utf-8' })
    .filter((entry) => /\.(ts|tsx|css)$/.test(entry))
    .filter((entry) => !/\.test\.tsx?$/.test(entry))
    .map((entry) => ({
      path: `src/${entry.split(sep).join('/')}`,
      text: readFileSync(join(REPO_ROOT, 'src', entry), 'utf-8'),
    }))
  return [{ path: 'index.html', text: indexHtml() }, ...entries]
}

function hostsNamedIn(text: string): string[] {
  return REMOTE_FONT_HOSTS.filter((host) => text.includes(host))
}

describe('the three families are self-hosted', () => {
  it('finds the files it is meant to be guarding', () => {
    expect(existsSync(join(REPO_ROOT, 'index.html'))).toBe(true)
    expect(existsSync(PUBLIC_FONTS)).toBe(true)
    expect(faceUrls(indexHtml()).length).toBeGreaterThan(0)
    expect(shippedSources().map((source) => source.path)).toContain('src/app/global.css')
  })

  it('declares every family the design uses', () => {
    expect([...new Set(declaredFamilies(indexHtml()))].sort()).toEqual([...FAMILIES].sort())
  })

  it('serves every face from a file that ships in this repo', () => {
    const missing = faceUrls(indexHtml()).filter(
      (url) => !existsSync(join(REPO_ROOT, 'public', url.replace(/^\/+/, ''))),
    )
    expect(missing).toEqual([])
  })

  it('lets every face swap in rather than blocking the first paint', () => {
    const faces = indexHtml().match(/@font-face\s*\{[^}]*\}/g) ?? []
    expect(faces.length).toBe(faceUrls(indexHtml()).length)
    expect(faces.filter((face) => !face.includes('font-display: swap'))).toEqual([])
  })

  it('ships the licence that permits the redistribution', () => {
    const shipped = readdirSync(PUBLIC_FONTS)
    expect(LICENCES.filter((licence) => !shipped.includes(licence))).toEqual([])
    for (const licence of LICENCES) {
      expect(readFileSync(join(PUBLIC_FONTS, licence), 'utf-8')).toContain('SIL Open Font License')
    }
  })
})

describe('nothing asks Google for a font', () => {
  it('names neither font host anywhere a visitor loads', () => {
    const naming = shippedSources()
      .map((source) => ({ path: source.path, hosts: hostsNamedIn(source.text) }))
      .filter((source) => source.hosts.length > 0)
    expect(naming).toEqual([])
  })
})

describe('the built artifact is what ships', () => {
  let outDir = ''
  let html = ''

  beforeAll(async () => {
    outDir = await mkdtemp(join(tmpdir(), 'blast-radius-fonts-'))
    await build({
      root: REPO_ROOT,
      logLevel: 'silent',
      build: { outDir, emptyOutDir: true },
    })
    html = readFileSync(join(outDir, 'index.html'), 'utf-8')
  }, 120_000)

  afterAll(async () => {
    if (outDir !== '') await rm(outDir, { recursive: true, force: true })
  })

  it('names neither font host', () => {
    const bundled = readdirSync(outDir, { recursive: true, encoding: 'utf-8' })
      .filter((entry) => /\.(html|css|js)$/.test(entry))
      .map((entry) => ({
        path: entry.split(sep).join('/'),
        hosts: hostsNamedIn(readFileSync(join(outDir, entry), 'utf-8')),
      }))
      .filter((entry) => entry.hosts.length > 0)
    expect(bundled).toEqual([])
  })

  it('emits every face it asks for, resolved against the page rather than the server root', () => {
    const urls = faceUrls(html)
    expect(urls.length).toBeGreaterThan(0)
    expect(urls.filter((url) => url.startsWith('/'))).toEqual([])
    expect(urls.filter((url) => !existsSync(join(outDir, url)))).toEqual([])
  })

  it('carries the licence alongside the fonts', () => {
    const emitted = readdirSync(join(outDir, 'fonts'))
    expect(LICENCES.filter((licence) => !emitted.includes(licence))).toEqual([])
  })
})
