import { useEffect, useRef, useState } from 'react'
import { estimateTokens } from '../../../ranking/prompt'
import { scanPrompt } from '../../../ranking/scan'
import { color, font, radius, TAP_TARGET } from '../../shell/theme'
import { copyText, downloadText } from './clipboard'

const TITLE_ID = 'prompt-preview-title'
const FOCUSABLE = 'a[href], button:not([disabled]), textarea, input, select, [tabindex]'

function Pill({ children, tone }: { children: string; tone: 'good' | 'flag' | 'plain' }) {
  const tones = {
    good: { background: color.goodPanel, color: color.goodInk, border: `1px solid ${color.goodEdge}` },
    flag: { background: color.warnTint, color: color.warnInk, border: `1px solid ${color.warnEdge}` },
    plain: { background: color.rule, color: color.body, border: 0 },
  } as const

  return (
    <span style={{ fontSize: 13, borderRadius: radius.pill, padding: '5px 12px', ...tones[tone] }}>{children}</span>
  )
}

export function PromptPreview({
  prompt,
  emails,
  batchNumber,
  batchCount,
  onClose,
}: {
  prompt: string
  emails: readonly string[]
  batchNumber: number
  batchCount: number
  onClose: () => void
}) {
  const [copied, setCopied] = useState<boolean | null>(null)
  const frame = useRef<HTMLDivElement>(null)
  const scan = scanPrompt(prompt, emails)
  const leaked = scan.addresses + scan.usernames

  const close = useRef(onClose)
  close.current = onClose

  useEffect(() => {
    const dialog = frame.current
    const previous = globalThis.document.activeElement
    dialog?.focus()

    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        close.current()
        return
      }
      if (event.key !== 'Tab' || dialog === null) return
      const stops = [...dialog.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((node) => node.tabIndex !== -1)
      const first = stops[0]
      const last = stops[stops.length - 1]
      if (first === undefined || last === undefined) return
      const active = globalThis.document.activeElement
      if (!event.shiftKey && active === last) {
        event.preventDefault()
        first.focus()
      } else if (event.shiftKey && (active === first || active === dialog)) {
        event.preventDefault()
        last.focus()
      }
    }
    globalThis.addEventListener('keydown', onKey)
    const locked = [globalThis.document.documentElement, globalThis.document.body]
    const restore = locked.map((element) => element.style.overflow)
    for (const element of locked) element.style.overflow = 'hidden'
    return () => {
      globalThis.removeEventListener('keydown', onKey)
      locked.forEach((element, index) => {
        element.style.overflow = restore[index] ?? ''
      })
      if (previous instanceof HTMLElement) previous.focus()
    }
  }, [])

  const button = {
    font: 'inherit',
    fontWeight: 600,
    fontSize: 15,
    borderRadius: radius.control,
    padding: '11px 18px',
    minHeight: TAP_TARGET,
    cursor: 'pointer',
  } as const

  return (
    <div
      ref={frame}
      role="dialog"
      aria-modal="true"
      aria-labelledby={TITLE_ID}
      tabIndex={-1}
      style={{
        position: 'fixed',
        inset: 0,
        overflow: 'auto',
        background: color.scrim,
        padding: '40px 32px',
        zIndex: 10,
      }}
    >
      <div
        style={{
          maxWidth: 820,
          margin: '0 auto',
          background: color.surface,
          borderRadius: 16,
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: 12,
            padding: '20px 28px',
            borderBottom: `1px solid ${color.border}`,
          }}
        >
          <h1 id={TITLE_ID} style={{ fontFamily: font.display, fontSize: 22, margin: 0 }}>
            Everything that will be sent
          </h1>
          <span style={{ flexGrow: 1 }} />
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            style={{
              font: 'inherit',
              fontSize: 15,
              background: color.surface,
              border: `1px solid ${color.borderStrong}`,
              borderRadius: radius.chip,
              padding: '8px 14px',
              minHeight: TAP_TARGET,
              cursor: 'pointer',
            }}
          >
            Close
          </button>
        </div>

        <div style={{ padding: '24px 28px' }}>
          <p style={{ fontSize: 15, lineHeight: 1.55, color: color.body, margin: '0 0 18px' }}>
            This is the exact text, character for character. Nothing else leaves your browser. Read it before you send
            it.
          </p>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, margin: '0 0 20px' }}>
            <Pill tone="good">{`${scan.siteNames} site ${scan.siteNames === 1 ? 'name' : 'names'}`}</Pill>
            <Pill tone={scan.addresses === 0 ? 'good' : 'flag'}>
              {`${scan.addresses} email ${scan.addresses === 1 ? 'address' : 'addresses'}`}
            </Pill>
            <Pill tone={scan.usernames === 0 ? 'good' : 'flag'}>
              {`${scan.usernames} ${scan.usernames === 1 ? 'username' : 'usernames'}`}
            </Pill>
            <Pill tone="plain">
              {`Batch ${batchNumber} of ${batchCount} · about ${estimateTokens(prompt).toLocaleString('en-US')} tokens`}
            </Pill>
          </div>

          <pre
            style={{
              fontFamily: font.mono,
              fontSize: 13,
              lineHeight: 1.65,
              background: color.subtle,
              border: `1px solid ${color.border}`,
              borderRadius: radius.control,
              padding: '18px 20px',
              margin: '0 0 18px',
              maxHeight: 360,
              overflow: 'auto',
              whiteSpace: 'pre-wrap',
              overflowWrap: 'anywhere',
              color: color.prose,
            }}
          >
            {prompt}
          </pre>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
            <button
              type="button"
              onClick={() => void copyText(prompt).then(setCopied)}
              style={{ ...button, background: color.ink, color: color.surface, border: 0 }}
            >
              Copy this prompt
            </button>
            <button
              type="button"
              onClick={() => downloadText(`blast-radius-prompt-batch-${batchNumber}.txt`, prompt)}
              style={{ ...button, background: color.surface, border: `1px solid ${color.borderStrong}` }}
            >
              Download as .txt
            </button>
            {copied === true && <span style={{ fontSize: 14, color: color.goodInk }}>Copied</span>}
            {copied === false && (
              <span style={{ fontSize: 14, color: color.badInk }}>
                Couldn't reach the clipboard. Select the text above and copy it by hand, or download it.
              </span>
            )}
            <span style={{ flexGrow: 1 }} />
            <button
              type="button"
              onClick={onClose}
              style={{
                font: 'inherit',
                fontWeight: 600,
                fontSize: 15,
                minHeight: TAP_TARGET,
                padding: '0 8px',
                background: 'transparent',
                border: 0,
                color: color.accent,
                textDecoration: 'underline',
                cursor: 'pointer',
              }}
            >
              Back to step 4
            </button>
          </div>
        </div>

        {leaked === 0 ? (
          <div style={{ background: color.pickedTint, borderTop: `1px solid ${color.infoEdge}`, padding: '18px 28px' }}>
            <p style={{ fontSize: 14, lineHeight: 1.55, color: color.infoInk, margin: 0 }}>
              Searched this text for your addresses and found none. If you spot anything here you don't want to send, go
              back and remove that site in step 3.
            </p>
          </div>
        ) : (
          <div
            role="status"
            style={{ background: color.warnTint, borderTop: `1px solid ${color.warnEdge}`, padding: '18px 28px' }}
          >
            <p style={{ fontSize: 14, lineHeight: 1.55, color: color.warnInk, margin: 0 }}>
              <strong>
                Searched this text for your addresses and found {leaked} {leaked === 1 ? 'match' : 'matches'} worth
                reading.
              </strong>{' '}
              If that is part of a site name you meant to send, it is fine. If it is not, go back and remove that site —
              step 3 for sites that use your Gmail, step 2 for Sign in with Google.
            </p>
            <ul
              style={{
                margin: '10px 0 0',
                paddingLeft: 20,
                fontFamily: font.mono,
                fontSize: 13,
                color: color.warnInk,
                overflowWrap: 'anywhere',
              }}
            >
              {scan.found.map((value) => (
                <li key={value}>{value}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  )
}
