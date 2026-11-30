import { useEffect, useMemo, useRef, useState } from 'react'
import type { MouseEvent } from 'react'
import type { StoreHandle } from '../../../storage/useStore'
import { parseSsoList } from '../../../parsers/ssoList'
import { Header } from '../../shell/Header'
import { ProgressNav } from '../../shell/ProgressNav'
import { color, font, radius, TAP_TARGET, PRIMARY_TAP_TARGET } from '../../shell/theme'
import { BOOKMARKLET_SOURCE_URL, GOOGLE_CONNECTIONS_URL, bookmarkletHref } from './bookmarklet'

const STEP_TINT = '#EFF6FF'
const GOOD_PANEL = { background: '#F0FDF4', border: '#BBF7D0' } as const
const WARN_PANEL = { background: '#FFF7ED', border: '#FED7AA', ink: '#7C2D12' } as const
const PILL_LIMIT = 6

function sameList(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((entry, index) => entry === b[index])
}

const numberedStep = {
  flex: 'none',
  width: 28,
  height: 28,
  borderRadius: '50%',
  background: STEP_TINT,
  color: color.accent,
  fontWeight: 700,
  fontSize: 14,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
} as const

const item = { display: 'flex', gap: 16 } as const
const itemBody = { flex: '1 1 auto', minWidth: 0 } as const

const openLink = {
  display: 'inline-flex',
  alignItems: 'center',
  background: color.rule,
  color: color.ink,
  textDecoration: 'none',
  fontWeight: 600,
  fontSize: 15,
  padding: '10px 16px',
  borderRadius: radius.control,
  minHeight: TAP_TARGET,
} as const

const footerLink = {
  display: 'inline-flex',
  alignItems: 'center',
  color: color.body,
  textDecoration: 'none',
  fontWeight: 600,
  fontSize: 16,
  minHeight: PRIMARY_TAP_TARGET,
} as const

function BookmarkletButton() {
  const anchor = useRef<HTMLAnchorElement>(null)

  useEffect(() => {
    anchor.current?.setAttribute('href', bookmarkletHref)
  }, [])

  return (
    <a
      ref={anchor}
      href="#"
      draggable
      onClick={(event) => event.preventDefault()}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 8,
        background: color.surface,
        color: color.accent,
        border: `2px dashed ${color.accent}`,
        textDecoration: 'none',
        fontWeight: 600,
        fontSize: 15,
        padding: '10px 16px',
        borderRadius: radius.control,
        minHeight: TAP_TARGET,
      }}
    >
      Copy my Google connections
    </a>
  )
}

export function Step2Route({ handle }: { handle: StoreHandle }) {
  const { store, update } = handle
  const [draft, setDraft] = useState(() => store.ssoSites.join('\n'))

  const names = useMemo(() => parseSsoList(draft), [draft])
  const pasteWasUnreadable = draft.trim() !== '' && names.length === 0

  function onDraftChange(value: string) {
    setDraft(value)
    const parsed = parseSsoList(value)
    update((previous) => (sameList(previous.ssoSites, parsed) ? previous : { ...previous, ssoSites: parsed }))
  }

  function forgetSsoSites(event: MouseEvent<HTMLAnchorElement>) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return
    update((previous) => (previous.ssoSites.length === 0 ? previous : { ...previous, ssoSites: [] }))
  }

  return (
    <>
      <Header />
      <ProgressNav current={2} />
      <main style={{ maxWidth: 880, margin: '0 auto', padding: '48px 32px' }}>
        <p style={{ fontSize: 14, fontWeight: 600, color: color.accent, margin: '0 0 8px' }}>Step 2 of 5</p>
        <h1 style={{ fontFamily: font.display, fontSize: 36, margin: '0 0 12px' }}>
          Copy your "Sign in with Google" list
        </h1>
        <p style={{ fontSize: 17, lineHeight: 1.55, color: color.body, margin: '0 0 28px' }}>
          These are the sites you'd lose the moment your Google account is suspended. Google lists them on your
          account's connections page.
        </p>

        <section
          style={{
            background: color.surface,
            border: `1px solid ${color.border}`,
            borderRadius: radius.card,
            padding: 28,
            margin: '0 0 20px',
          }}
        >
          <ol style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 20 }}>
            <li style={item}>
              <span style={numberedStep}>1</span>
              <div style={itemBody}>
                <p style={{ margin: '0 0 10px', fontSize: 16 }}>
                  <strong>Drag this button to your bookmarks bar.</strong>
                </p>
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12 }}>
                  <BookmarkletButton />
                  <a
                    href={BOOKMARKLET_SOURCE_URL}
                    target="_blank"
                    rel="noreferrer"
                    style={{ fontSize: 14, color: color.accent }}
                  >
                    Read the 40-line source
                  </a>
                </div>
              </div>
            </li>

            <li style={item}>
              <span style={numberedStep}>2</span>
              <div style={itemBody}>
                <p style={{ margin: '0 0 10px', fontSize: 16 }}>
                  <strong>Open your Google connections.</strong> Sign in if asked, then switch Google's filter to{' '}
                  <strong>Sign in with Google</strong> — the page also lists apps that only hold data access, and those
                  are not lost when your account is.
                </p>
                <a href={GOOGLE_CONNECTIONS_URL} target="_blank" rel="noreferrer" style={openLink}>
                  Open Google connections ↗
                </a>
              </div>
            </li>

            <li style={item}>
              <span style={numberedStep}>3</span>
              <p style={{ margin: '3px 0 0', fontSize: 16 }}>
                <strong>Scroll to the bottom</strong> so every entry loads, then <strong>click the bookmark</strong>. It
                copies the app names to your clipboard and sends nothing anywhere.
              </p>
            </li>

            <li style={item}>
              <span style={numberedStep}>4</span>
              <div style={itemBody}>
                <label htmlFor="sso" style={{ display: 'block', margin: '3px 0 10px', fontSize: 16 }}>
                  <strong>Paste it here</strong>
                </label>
                <textarea
                  id="sso"
                  rows={4}
                  value={draft}
                  aria-invalid={pasteWasUnreadable}
                  aria-describedby={pasteWasUnreadable ? 'sso-empty' : undefined}
                  onChange={(event) => onDraftChange(event.target.value)}
                  style={{
                    width: '100%',
                    fontFamily: font.mono,
                    fontSize: 14,
                    lineHeight: 1.6,
                    padding: '12px 14px',
                    border: `1px solid ${color.field}`,
                    borderRadius: radius.control,
                    resize: 'vertical',
                  }}
                />
              </div>
            </li>
          </ol>
        </section>

        <div aria-live="polite">
          {names.length > 0 && (
            <section
              style={{
                background: GOOD_PANEL.background,
                border: `1px solid ${GOOD_PANEL.border}`,
                borderRadius: radius.card,
                padding: '20px 24px',
              }}
            >
              <p style={{ margin: '0 0 12px', fontSize: 17 }}>
                <strong>
                  Found {names.length} {names.length === 1 ? 'site' : 'sites'}
                </strong>{' '}
                that {names.length === 1 ? 'uses' : 'use'} Sign in with Google.
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {names.slice(0, PILL_LIMIT).map((name) => (
                  <span
                    key={name}
                    style={{
                      fontSize: 14,
                      background: color.surface,
                      border: `1px solid ${color.borderStrong}`,
                      borderRadius: radius.pill,
                      padding: '5px 12px',
                    }}
                  >
                    {name}
                  </span>
                ))}
                {names.length > PILL_LIMIT && (
                  <span style={{ fontSize: 14, color: color.body, padding: '5px 4px' }}>
                    + {names.length - PILL_LIMIT} more
                  </span>
                )}
              </div>
              <p style={{ margin: '14px 0 0', fontSize: 14, color: color.body }}>
                Bookmarklet not working? Google may have changed the page. Type the app names in below, one per line.
              </p>
            </section>
          )}

          {pasteWasUnreadable && (
            <section
              id="sso-empty"
              style={{
                background: WARN_PANEL.background,
                border: `1px solid ${WARN_PANEL.border}`,
                borderRadius: radius.card,
                padding: '20px 24px',
              }}
            >
              <p style={{ margin: '0 0 6px', fontSize: 16, color: WARN_PANEL.ink }}>
                <strong>That paste had no app names in it.</strong>
              </p>
              <p style={{ margin: '0 0 12px', fontSize: 14, lineHeight: 1.55, color: WARN_PANEL.ink }}>
                Google may have changed the connections page, or the list hadn't finished loading. Scroll to the very
                bottom of the page before clicking the bookmark. You can also type the names in by hand, one per line.
              </p>
              <a
                href={GOOGLE_CONNECTIONS_URL}
                target="_blank"
                rel="noreferrer"
                style={{ fontSize: 14, fontWeight: 600, color: color.accent }}
              >
                Open Google connections ↗
              </a>
            </section>
          )}
        </div>

        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            gap: 12,
            margin: '32px 0 0',
          }}
        >
          <a href="#/step/1" style={{ ...footerLink, padding: '12px 4px' }}>
            ← Back
          </a>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
            <a href="#/step/3" onClick={forgetSsoSites} style={{ ...footerLink, padding: '12px 16px' }}>
              I don't use Sign in with Google
            </a>
            <a
              href="#/step/3"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                background: color.accent,
                color: color.surface,
                textDecoration: 'none',
                fontWeight: 600,
                fontSize: 16,
                padding: '12px 24px',
                borderRadius: radius.control,
                minHeight: PRIMARY_TAP_TARGET,
              }}
            >
              Continue
            </a>
          </div>
        </div>
      </main>
    </>
  )
}
