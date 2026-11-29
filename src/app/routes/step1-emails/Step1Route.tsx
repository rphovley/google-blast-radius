import { useState } from 'react'
import type { StoreHandle } from '../../../storage/useStore'
import { normalizeAddress, parseAddress, variantsOf } from '../../../parsers/gmail'
import { Header } from '../../shell/Header'
import { ProgressNav } from '../../shell/ProgressNav'
import { color, font, radius, TAP_TARGET, PRIMARY_TAP_TARGET } from '../../shell/theme'

function kindLabel(address: string): string {
  return parseAddress(address)?.kind === 'gmail' ? 'Gmail' : 'Google Workspace'
}

function allVariants(emails: readonly string[]): string[] {
  const seen = new Set(emails.map((entry) => entry.trim().toLowerCase()))
  const out: string[] = []
  for (const entry of emails) {
    if (parseAddress(entry)?.kind !== 'gmail') continue
    for (const variant of variantsOf(entry)) {
      if (seen.has(variant)) continue
      seen.add(variant)
      out.push(variant)
    }
  }
  return out
}

export function Step1Route({ handle }: { handle: StoreHandle }) {
  const { store, update } = handle
  const [draft, setDraft] = useState('')
  const [error, setError] = useState<string | null>(null)

  const emails = store.emails
  const canAdd = draft.trim() !== ''
  const variants = allVariants(emails)

  function add() {
    const normalized = normalizeAddress(draft)
    if (normalized === null) {
      setError("That doesn't look like an email address. Check for a typo.")
      return
    }
    if (emails.some((entry) => normalizeAddress(entry) === normalized)) {
      setError("You've already added that address, or one Gmail treats as the same.")
      return
    }
    const cleaned = draft.trim().toLowerCase()
    update((previous) => ({ ...previous, emails: [...previous.emails, cleaned] }))
    setDraft('')
    setError(null)
  }

  function remove(address: string) {
    update((previous) => ({ ...previous, emails: previous.emails.filter((entry) => entry !== address) }))
  }

  return (
    <>
      <Header />
      <ProgressNav current={1} />
      <main style={{ maxWidth: 760, margin: '0 auto', padding: '48px 32px' }}>
        <p style={{ fontSize: 14, fontWeight: 600, color: color.accent, margin: '0 0 8px' }}>Step 1 of 5</p>
        <h1 style={{ fontFamily: font.display, fontSize: 36, margin: '0 0 12px' }}>
          Which Gmail addresses should we check?
        </h1>
        <p style={{ fontSize: 17, lineHeight: 1.55, color: color.body, margin: '0 0 32px' }}>
          Add every Gmail or Google Workspace address you use. These stay in your browser and are only used to match the
          list you paste in step 3.
        </p>

        <section style={{ background: color.surface, border: `1px solid ${color.border}`, borderRadius: radius.card, padding: 28 }}>
          <label htmlFor="email" style={{ display: 'block', fontWeight: 600, fontSize: 15, margin: '0 0 8px' }}>
            Email address
          </label>
          <form
            onSubmit={(event) => {
              event.preventDefault()
              if (canAdd) add()
            }}
            noValidate
            style={{ display: 'flex', flexWrap: 'wrap', gap: 10, margin: '0 0 20px' }}
          >
            <input
              id="email"
              type="email"
              value={draft}
              placeholder="name@gmail.com"
              aria-invalid={error !== null}
              aria-describedby={error === null ? undefined : 'email-error'}
              onChange={(event) => {
                setDraft(event.target.value)
                setError(null)
              }}
              style={{
                flex: '1 1 280px',
                font: 'inherit',
                fontSize: 16,
                padding: '12px 14px',
                border: `1px solid ${color.field}`,
                borderRadius: radius.control,
                minHeight: PRIMARY_TAP_TARGET,
              }}
            />
            <button
              type="submit"
              disabled={!canAdd}
              style={{
                font: 'inherit',
                fontWeight: 600,
                fontSize: 15,
                background: canAdd ? color.ink : color.border,
                color: canAdd ? color.surface : color.faint,
                border: 0,
                borderRadius: radius.control,
                padding: '12px 20px',
                minHeight: PRIMARY_TAP_TARGET,
                cursor: canAdd ? 'pointer' : 'not-allowed',
              }}
            >
              Add
            </button>
          </form>

          {error !== null && (
            <p id="email-error" role="alert" style={{ margin: '-8px 0 20px', fontSize: 14, color: color.badInk }}>
              {error}
            </p>
          )}

          {emails.length === 0 ? (
            <div
              style={{
                border: `1px dashed ${color.borderStrong}`,
                borderRadius: radius.control,
                padding: '28px 24px',
                textAlign: 'center',
              }}
            >
              <p style={{ fontSize: 16, fontWeight: 600, margin: '0 0 4px' }}>No addresses yet</p>
              <p style={{ fontSize: 14, color: color.muted, margin: 0 }}>
                Add the Gmail address you sign in with most. You can add more after.
              </p>
            </div>
          ) : (
            <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
              {emails.map((address) => (
                <li
                  key={address}
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    gap: 12,
                    border: `1px solid ${color.border}`,
                    borderRadius: radius.control,
                    padding: '12px 14px',
                  }}
                >
                  <span style={{ fontFamily: font.mono, fontSize: 15 }}>{address}</span>
                  <span style={{ fontSize: 12, background: color.rule, color: color.body, borderRadius: radius.pill, padding: '3px 9px' }}>
                    {kindLabel(address)}
                  </span>
                  <span style={{ flexGrow: 1 }} />
                  <button
                    type="button"
                    aria-label={`Remove ${address}`}
                    onClick={() => remove(address)}
                    style={{
                      font: 'inherit',
                      fontSize: 14,
                      background: 'none',
                      border: 0,
                      color: color.muted,
                      minHeight: TAP_TARGET,
                      padding: '0 8px',
                      cursor: 'pointer',
                    }}
                  >
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          )}

          {variants.length > 0 && (
            <div style={{ margin: '24px 0 0', background: color.subtle, borderRadius: radius.control, padding: '16px 18px' }}>
              <p style={{ fontSize: 14, fontWeight: 600, margin: '0 0 6px' }}>
                We'll also match the variations Gmail treats as the same address
              </p>
              <p style={{ fontFamily: font.mono, fontSize: 13, lineHeight: 1.7, color: color.body, margin: 0 }}>
                {variants.join(' · ')}
              </p>
            </div>
          )}
        </section>

        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 12, margin: '32px 0 0' }}>
          <a
            href="#/"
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
          {emails.length === 0 ? (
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
              href="#/step/2"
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
          )}
        </div>
      </main>
    </>
  )
}
