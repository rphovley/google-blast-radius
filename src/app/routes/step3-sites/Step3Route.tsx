import { useState } from 'react'
import type { StoreHandle } from '../../../storage/useStore'
import { parseTwoColumn, type TwoColumnOutcome } from '../../../parsers/twoColumn'
import { allSites } from '../../../storage/sites'
import { Header } from '../../shell/Header'
import { ProgressNav } from '../../shell/ProgressNav'
import { color, font, radius, TAP_TARGET, PRIMARY_TAP_TARGET } from '../../shell/theme'
import { DEFAULT_MANAGER_ID, MANAGERS } from './managers'

const KEPT_COLUMNS = ['url', 'username'] as const
const DROPPED_COLUMNS = ['password', 'totp', 'extra', 'name…'] as const

function Code({ children }: { children: string }) {
  return (
    <code
      style={{
        fontFamily: font.mono,
        fontSize: 13,
        background: color.rule,
        padding: '1px 5px',
        borderRadius: 4,
      }}
    >
      {children}
    </code>
  )
}

function WarningIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke={color.warnIcon}
      strokeWidth={2}
      aria-hidden="true"
      style={{ flex: 'none', marginTop: 2 }}
    >
      <path d="M12 3l10 18H2z" />
      <path d="M12 10v5M12 18v.5" />
    </svg>
  )
}

export function Step3Route({ handle }: { handle: StoreHandle }) {
  const { store, update } = handle
  const [managerId, setManagerId] = useState<string>(DEFAULT_MANAGER_ID)
  const [paste, setPaste] = useState('')
  const [outcome, setOutcome] = useState<TwoColumnOutcome | null>(null)

  const manager = MANAGERS.find((entry) => entry.id === managerId) ?? MANAGERS[0]
  const matches = outcome !== null && outcome.refused === null && outcome.rows > 0 ? outcome : null
  const refusal = outcome !== null && outcome.refused !== null ? outcome : null
  const kept = store.gmailSites.length
  const total = allSites(store).length

  function read(next: string) {
    const parsed = parseTwoColumn(next, store.emails)
    setOutcome(parsed)
    setPaste(parsed.refused === null ? next : '')
    update((previous) => ({ ...previous, gmailSites: parsed.refused === null ? parsed.sites : [] }))
  }

  const card = {
    background: color.surface,
    border: `1px solid ${color.border}`,
    borderRadius: radius.card,
  } as const

  const heading = { fontSize: 16, margin: '0 0 8px' } as const
  const prose = { fontSize: 15, lineHeight: 1.55, color: color.prose } as const

  return (
    <>
      <Header />
      <ProgressNav current={3} />
      <main style={{ maxWidth: 1120, margin: '0 auto', padding: '48px 32px' }}>
        <p style={{ fontSize: 14, fontWeight: 600, color: color.accent, margin: '0 0 8px' }}>Step 3 of 5</p>
        <h1 style={{ fontFamily: font.display, fontSize: 36, margin: '0 0 12px' }}>
          List the sites that use your Gmail
        </h1>
        <p style={{ fontSize: 17, lineHeight: 1.55, color: color.body, margin: '0 0 28px', maxWidth: 760 }}>
          Your password manager knows which sites use your Gmail. Make a two-column list of <strong>website</strong> and{' '}
          <strong>username</strong> from its export, and paste only that. Blast Radius never accepts the export itself.
        </p>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 28, alignItems: 'flex-start' }}>
          <section aria-label="Instructions" style={{ ...card, flex: '1 1 480px', minWidth: 0, padding: 28 }}>
            <div
              style={{
                display: 'flex',
                gap: 12,
                background: color.warnTint,
                border: `1px solid ${color.warnEdge}`,
                borderRadius: radius.control,
                padding: '14px 16px',
                margin: '0 0 24px',
              }}
            >
              <WarningIcon />
              <p style={{ margin: 0, fontSize: 14, lineHeight: 1.5, color: color.warnInk }}>
                <strong>Exports contain every password in plain text.</strong> Open the file in a spreadsheet app on
                your computer (not an online one) and delete it when you're done.
              </p>
            </div>

            <p id="pm-label" style={{ fontWeight: 600, fontSize: 15, margin: '0 0 10px' }}>
              Your password manager
            </p>
            <div
              role="group"
              aria-labelledby="pm-label"
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(84px, 1fr))',
                gap: 8,
                margin: '0 0 24px',
              }}
            >
              {MANAGERS.map((entry) => {
                const picked = entry.id === manager.id
                return (
                  <button
                    key={entry.id}
                    type="button"
                    aria-pressed={picked}
                    onClick={() => setManagerId(entry.id)}
                    style={{
                      font: 'inherit',
                      fontSize: 14,
                      fontWeight: picked ? 600 : 400,
                      background: picked ? color.pickedTint : color.surface,
                      color: picked ? color.pickedInk : color.ink,
                      border: picked ? `1.5px solid ${color.accent}` : `1px solid ${color.borderStrong}`,
                      borderRadius: radius.control,
                      padding: '10px 6px',
                      minHeight: TAP_TARGET,
                      cursor: 'pointer',
                    }}
                  >
                    {entry.label}
                  </button>
                )
              })}
            </div>

            <h2 style={heading}>a. Export from {manager.label}</h2>
            <ol style={{ margin: '0 0 22px', paddingLeft: 22, fontSize: 15, lineHeight: 1.65, color: color.prose }}>
              {manager.steps.map((step, index) => (
                <li key={`${manager.id}-${index}`}>{step}</li>
              ))}
            </ol>

            <h2 style={heading}>b. Keep only two columns</h2>
            <p style={{ ...prose, margin: '0 0 12px' }}>
              Open the CSV in Excel, Numbers or LibreOffice. Delete every column except <Code>url</Code> and{' '}
              <Code>username</Code>.
            </p>
            <div
              role="img"
              aria-label="Keep url and username columns, delete password, totp, extra and name"
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(64px, 1fr))',
                gap: 4,
                fontFamily: font.mono,
                fontSize: 12,
                textAlign: 'center',
                margin: '0 0 22px',
              }}
            >
              {KEPT_COLUMNS.map((name) => (
                <div
                  key={name}
                  style={{
                    background: color.goodTint,
                    color: color.goodDeep,
                    borderRadius: 6,
                    padding: '8px 2px',
                    fontWeight: 600,
                  }}
                >
                  {name}
                </div>
              ))}
              {DROPPED_COLUMNS.map((name) => (
                <div
                  key={name}
                  style={{
                    background: color.rule,
                    color: color.muted,
                    borderRadius: 6,
                    padding: '8px 2px',
                    textDecoration: 'line-through',
                  }}
                >
                  {name}
                </div>
              ))}
            </div>

            <h2 style={heading}>c. Copy the two columns and paste them</h2>
            <p style={{ ...prose, margin: 0 }}>Then delete the export and empty your Trash.</p>
          </section>

          <section
            aria-label="Paste your list"
            style={{ flex: '1 1 420px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 16 }}
          >
            <div style={{ ...card, padding: 24 }}>
              <label htmlFor="sites" style={{ display: 'block', fontWeight: 600, fontSize: 15, margin: '0 0 4px' }}>
                Website and username
              </label>
              <p style={{ fontSize: 13, color: color.muted, margin: '0 0 10px' }}>
                Tab- or comma-separated. Two columns only.
              </p>
              <textarea
                id="sites"
                rows={7}
                value={paste}
                placeholder={'https://example.com\tyou@gmail.com'}
                onChange={(event) => read(event.target.value)}
                spellCheck={false}
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="off"
                style={{
                  width: '100%',
                  fontFamily: font.mono,
                  fontSize: 13,
                  lineHeight: 1.65,
                  padding: '12px 14px',
                  border: `1px solid ${color.field}`,
                  borderRadius: radius.control,
                  resize: 'vertical',
                }}
              />
              {matches === null && refusal === null && kept === 0 && (
                <p style={{ fontSize: 14, color: color.muted, margin: '12px 0 0' }}>
                  Paste your two columns and the match count appears here.
                </p>
              )}
              {outcome === null && kept > 0 && (
                <p style={{ fontSize: 14, color: color.muted, margin: '12px 0 0' }}>
                  <strong>
                    {kept} site {kept === 1 ? 'name is' : 'names are'}
                  </strong>{' '}
                  kept from an earlier paste. Paste your list again to replace them.
                </p>
              )}
            </div>

            <div aria-live="polite" style={{ display: 'contents' }}>
              {matches !== null && matches.matched > 0 && (
                <div
                  style={{
                    background: color.goodPanel,
                    border: `1px solid ${color.goodEdge}`,
                    borderRadius: radius.card,
                    padding: '20px 24px',
                  }}
                >
                  <p style={{ margin: '0 0 4px', fontSize: 17 }}>
                    <strong>
                      {matches.matched} of {matches.rows} {matches.rows === 1 ? 'row' : 'rows'}
                    </strong>{' '}
                    {matches.rows === 1 ? 'uses' : 'use'} one of your Gmail addresses.
                  </p>
                  <p style={{ margin: 0, fontSize: 14, color: color.body }}>
                    Usernames have been discarded. Only the {matches.sites.length} site{' '}
                    {matches.sites.length === 1 ? 'name is' : 'names are'} kept.
                  </p>
                </div>
              )}

              {matches !== null && matches.matched === 0 && (
                <div
                  style={{
                    background: color.warnTint,
                    border: `1px solid ${color.warnEdge}`,
                    borderRadius: radius.card,
                    padding: '20px 24px',
                  }}
                >
                  <p style={{ margin: '0 0 4px', fontSize: 17, color: color.warnInk }}>
                    <strong>
                      0 of {matches.rows} {matches.rows === 1 ? 'row' : 'rows'}
                    </strong>{' '}
                    {matches.rows === 1 ? 'uses' : 'use'} one of your Gmail addresses.
                  </p>
                  <p style={{ margin: '0 0 12px', fontSize: 14, color: color.warnInk }}>
                    That usually means the address in your list is spelled differently. Check step 1.
                  </p>
                  <a href="#/step/1" style={{ fontSize: 14, fontWeight: 600 }}>
                    Back to step 1
                  </a>
                </div>
              )}
            </div>

            {refusal !== null && (
              <div
                role="alert"
                style={{
                  background: color.badTint,
                  border: `1px solid ${color.badEdge}`,
                  borderRadius: radius.card,
                  padding: '18px 22px',
                }}
              >
                <p style={{ margin: '0 0 4px', fontSize: 15, color: color.badInk }}>
                  <strong>This list has {refusal.columns} columns, so we didn't read it.</strong>
                </p>
                <p style={{ margin: 0, fontSize: 14, color: color.badInk }}>
                  It may include passwords. Delete everything except the website and username columns, then paste
                  again. The box has been cleared.
                </p>
              </div>
            )}

            <div
              style={{
                background: color.surface,
                border: `1px dashed ${color.field}`,
                borderRadius: radius.card,
                padding: '18px 22px',
              }}
            >
              <p style={{ margin: '0 0 4px', fontSize: 15 }}>
                <strong>Gmail is only your recovery email somewhere?</strong>
              </p>
              <p style={{ margin: 0, fontSize: 14, color: color.body }}>
                Your password manager won't know. Check your bank, other email accounts, phone carrier and domain
                registrar.
              </p>
            </div>
          </section>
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
          <a
            href="#/step/2"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              color: color.body,
              textDecoration: 'none',
              fontWeight: 600,
              fontSize: 16,
              padding: '12px 4px',
              minHeight: PRIMARY_TAP_TARGET,
            }}
          >
            ← Back
          </a>
          {total === 0 ? (
            <button
              type="button"
              disabled
              style={{
                font: 'inherit',
                display: 'inline-flex',
                alignItems: 'center',
                background: color.border,
                color: color.faint,
                border: 0,
                fontWeight: 600,
                fontSize: 16,
                padding: '12px 24px',
                borderRadius: radius.control,
                minHeight: PRIMARY_TAP_TARGET,
                cursor: 'not-allowed',
              }}
            >
              Continue
            </button>
          ) : (
            <a
              href="#/step/4"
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
              Continue with {total} {total === 1 ? 'site' : 'sites'}
            </a>
          )}
        </div>
      </main>
    </>
  )
}
