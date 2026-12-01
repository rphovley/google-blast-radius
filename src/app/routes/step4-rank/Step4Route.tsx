import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { StoreHandle } from '../../../storage/useStore'
import { BATCH_SIZE, batchesOf } from '../../../ranking/batch'
import { unranked } from '../../../ranking/cache'
import { buildPrompt, promptSites, type PromptSite } from '../../../ranking/prompt'
import { mergeRankings, parseReply, ReplyParseError, type ReplyOutcome } from '../../../ranking/reply'
import { Code } from '../../shell/Code'
import { Header } from '../../shell/Header'
import { ProgressNav } from '../../shell/ProgressNav'
import { color, font, radius, TAP_TARGET, PRIMARY_TAP_TARGET } from '../../shell/theme'
import { copyText } from './clipboard'
import { PromptPreview } from './PromptPreview'

const CLAUDE_URL = 'https://claude.ai/new'
const SIDEBAR_PREVIEW_ROWS = 5
const STEP_INDENT = 40
const SETTLE_MS = 700

type Mode = 'claude-ai' | 'api-key'

type Result = { kind: 'ranked'; outcome: ReplyOutcome } | { kind: 'unreadable'; excerpt: string }

const MODES: { id: Mode; label: string; detail: string }[] = [
  {
    id: 'claude-ai',
    label: 'claude.ai',
    detail: 'No API key. Copy a prompt, paste the reply back.',
  },
  {
    id: 'api-key',
    label: 'Anthropic API key',
    detail: 'One click. Costs a few cents.',
  },
]

function Step({ number, children }: { number: number; children: ReactNode }) {
  return (
    <li
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: 12,
      }}
    >
      <span
        style={{
          flex: 'none',
          width: 28,
          height: 28,
          borderRadius: '50%',
          background: color.pickedTint,
          color: color.accent,
          fontWeight: 700,
          fontSize: 14,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {number}
      </span>
      {children}
    </li>
  )
}

function ReplyResult({
  ranked,
  unreadable,
  nextNumber,
  nextCount,
  nextSize,
}: {
  ranked: ReplyOutcome | null
  unreadable: string | null
  nextNumber: number
  nextCount: number
  nextSize: number
}) {
  const partial = ranked !== null && ranked.matched < ranked.sent
  const anotherBatchFollows = nextSize > 0
  const summarise = ranked !== null && ranked.matched > 0 && anotherBatchFollows
  return (
    <div style={{ paddingLeft: STEP_INDENT }}>
      <div aria-live="polite">
        {summarise && ranked !== null && (
          <p style={{ fontSize: 14, color: color.goodInk, margin: '8px 0 0' }}>
            <strong>
              {ranked.matched} {ranked.matched === 1 ? 'site' : 'sites'} ranked.
            </strong>
            {anotherBatchFollows && (
              <>
                {' '}
                Next: batch {nextNumber} of {nextCount} ({nextSize} {nextSize === 1 ? 'site' : 'sites'}).
              </>
            )}
          </p>
        )}
      </div>

      {unreadable !== null && (
        <div
          role="alert"
          style={{
            background: color.badTint,
            border: `1px solid ${color.badEdge}`,
            borderRadius: radius.card,
            padding: '20px 24px',
            margin: '12px 0 0',
          }}
        >
          <p style={{ margin: '0 0 6px', fontSize: 16, color: color.badInk }}>
            <strong>That reply wasn't the list we expected.</strong>
          </p>
          <p
            style={{
              margin: '0 0 12px',
              fontSize: 14,
              lineHeight: 1.55,
              color: color.badInk,
            }}
          >
            No rankings were saved, so nothing is half-written. Copy Claude's whole reply including the opening{' '}
            <Code>[</Code> and closing <Code>]</Code>, then paste it again.
          </p>
          <details style={{ fontSize: 14, color: color.badInk }}>
            <summary
              style={{
                cursor: 'pointer',
                fontWeight: 600,
                minHeight: TAP_TARGET,
                display: 'flex',
                alignItems: 'center',
              }}
            >
              What we read
            </summary>
            <p
              style={{
                fontFamily: font.mono,
                fontSize: 13,
                lineHeight: 1.6,
                background: color.surface,
                border: `1px solid ${color.badEdge}`,
                borderRadius: radius.chip,
                padding: '12px 14px',
                margin: '8px 0 0',
                overflowWrap: 'anywhere',
              }}
            >
              {unreadable}
            </p>
          </details>
        </div>
      )}

      {partial && ranked !== null && (
        <div
          role="status"
          style={{
            background: color.warnTint,
            border: `1px solid ${color.warnEdge}`,
            borderRadius: radius.card,
            padding: '20px 24px',
            margin: '12px 0 0',
          }}
        >
          <p style={{ margin: '0 0 6px', fontSize: 16, color: color.warnInk }}>
            <strong>
              {ranked.matched} of {ranked.sent} sites matched.
            </strong>
          </p>
          <p
            style={{
              margin: 0,
              fontSize: 14,
              lineHeight: 1.55,
              color: color.warnInk,
            }}
          >
            {ranked.unsent > 0 && (
              <>
                {ranked.unsent === 1
                  ? "1 entry in the reply names a site that wasn't on your list, so it was dropped."
                  : `${ranked.unsent} entries in the reply name sites that weren't on your list, so they were dropped.`}{' '}
              </>
            )}
            {ranked.elsewhere > 0 && (
              <>
                {ranked.elsewhere === 1
                  ? '1 entry names a site that is already ranked, so it was skipped.'
                  : `${ranked.elsewhere} entries name sites that are already ranked, so they were skipped.`}{' '}
              </>
            )}
            {ranked.later > 0 && (
              <>
                {ranked.later === 1
                  ? '1 entry names a site from a later batch, so it was left for that batch.'
                  : `${ranked.later} entries name sites from a later batch, so they were left for it.`}{' '}
              </>
            )}
            {ranked.duplicates > 0 && (
              <>
                {ranked.duplicates === 1
                  ? '1 site was listed twice, so the second entry was ignored.'
                  : `${ranked.duplicates} sites were listed twice, so the repeats were ignored.`}{' '}
              </>
            )}
            {ranked.malformed > 0 && (
              <>
                {ranked.malformed === 1
                  ? '1 entry named no site at all, so it was dropped too.'
                  : `${ranked.malformed} entries named no site at all, so they were dropped too.`}{' '}
              </>
            )}
            {ranked.unmatched.length} of your sites {ranked.unmatched.length === 1 ? 'is' : 'are'} still unranked and
            stay in the next batch.
          </p>
        </div>
      )}
    </div>
  )
}

export function Step4Route({ handle }: { handle: StoreHandle }) {
  const { store, update } = handle
  const [mode, setMode] = useState<Mode>('claude-ai')
  const [rounds, setRounds] = useState(0)
  const [paste, setPaste] = useState('')
  const [result, setResult] = useState<Result | null>(null)
  const [copied, setCopied] = useState<boolean | null>(null)
  const [preview, setPreview] = useState(false)

  const all = useMemo(() => promptSites(store), [store])
  const remaining = useMemo(() => unranked(all, store.rankings), [all, store.rankings])
  const batches = useMemo(() => batchesOf(remaining), [remaining])

  const batch: readonly PromptSite[] = batches[0] ?? []
  const batchCount = Math.max(Math.ceil(all.length / BATCH_SIZE), 1)
  const batchNumber = Math.min(rounds + 1, batchCount)
  const prompt = buildPrompt(batch)

  function holdBackError(excerpt: string) {
    globalThis.clearTimeout(settling.current)
    settling.current = globalThis.setTimeout(() => setResult({ kind: 'unreadable', excerpt }), SETTLE_MS)
  }

  function read(text: string) {
    setPaste(text)
    globalThis.clearTimeout(settling.current)
    if (text.trim() === '') {
      setResult(null)
      return
    }
    try {
      const outcome = parseReply(
        text,
        batch.map((entry) => entry.site),
        { ranked: Object.keys(store.rankings), known: all.map((entry) => entry.site) },
      )
      update((previous) => mergeRankings(previous, outcome.rankings))
      setResult({ kind: 'ranked', outcome })
      if (outcome.matched > 0) {
        setRounds((taken) => taken + 1)
        setPaste('')
        setCopied(null)
      }
    } catch (error) {
      if (!(error instanceof ReplyParseError)) throw error
      holdBackError(error.excerpt)
    }
  }

  const closePreview = useCallback(() => setPreview(false), [])
  const settling = useRef<ReturnType<typeof setTimeout>>(undefined)

  useEffect(() => () => globalThis.clearTimeout(settling.current), [])

  const card = {
    background: color.surface,
    border: `1px solid ${color.border}`,
    borderRadius: radius.card,
  } as const

  const ranked = result?.kind === 'ranked' ? result.outcome : null
  const unreadable = result?.kind === 'unreadable' ? result.excerpt : null

  return (
    <>
      <Header />
      <ProgressNav current={4} />
      <main style={{ maxWidth: 1120, margin: '0 auto', padding: '48px 32px' }}>
        <p
          style={{
            fontSize: 14,
            fontWeight: 600,
            color: color.accent,
            margin: '0 0 8px',
          }}
        >
          Step 4 of 5
        </p>
        <h1 style={{ fontFamily: font.display, fontSize: 36, margin: '0 0 12px' }}>
          {all.length === 0
            ? 'Rank your sites with Claude'
            : `Rank your ${all.length} ${all.length === 1 ? 'site' : 'sites'} with Claude`}
        </h1>
        <p
          style={{
            fontSize: 17,
            lineHeight: 1.55,
            color: color.body,
            margin: '0 0 28px',
            maxWidth: 760,
          }}
        >
          Claude gives each site a severity and a reason, and suggests whether to migrate or delete it. Only site names
          are sent.
        </p>

        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 28,
            alignItems: 'flex-start',
          }}
        >
          <div
            style={{
              flex: '999 1 520px',
              minWidth: 0,
              display: 'flex',
              flexDirection: 'column',
              gap: 16,
            }}
          >
            <fieldset
              style={{
                border: 0,
                margin: 0,
                padding: 0,
                display: 'grid',
                gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                gap: 12,
              }}
            >
              <legend
                style={{
                  fontWeight: 600,
                  fontSize: 15,
                  margin: '0 0 10px',
                  padding: 0,
                }}
              >
                How do you want to use Claude?
              </legend>
              {MODES.map((entry) => {
                const picked = entry.id === mode
                const usable = entry.id === 'claude-ai'
                return (
                  <label
                    key={entry.id}
                    style={{
                      display: 'flex',
                      gap: 12,
                      background: picked ? color.pickedTint : color.surface,
                      border: picked ? `2px solid ${color.accent}` : `1px solid ${color.borderStrong}`,
                      borderRadius: 12,
                      padding: 16,
                      cursor: usable ? 'pointer' : 'not-allowed',
                    }}
                  >
                    <input
                      type="radio"
                      name="mode"
                      value={entry.id}
                      checked={picked}
                      disabled={!usable}
                      onChange={() => setMode(entry.id)}
                      style={{ margin: '3px 0 0', width: 18, height: 18 }}
                    />
                    <span>
                      <strong style={{ display: 'block', fontSize: 15, color: usable ? color.ink : color.faint }}>
                        {entry.label}
                      </strong>
                      <span style={{ fontSize: 14, color: usable ? color.body : color.faint }}>{entry.detail}</span>
                    </span>
                  </label>
                )
              })}
            </fieldset>

            <section style={{ ...card, padding: 24 }}>
              {batch.length > 0 && (
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    gap: 10,
                    margin: '0 0 18px',
                  }}
                >
                  <h2 style={{ fontSize: 17, margin: 0 }}>
                    Batch {batchNumber} of {batchCount}
                  </h2>
                  <span
                    style={{
                      fontSize: 13,
                      color: color.body,
                      background: color.rule,
                      borderRadius: radius.pill,
                      padding: '3px 10px',
                    }}
                  >
                    {batch.length} {batch.length === 1 ? 'site' : 'sites'}
                  </span>
                  <span style={{ flexGrow: 1 }} />
                  <span style={{ fontSize: 13, color: color.muted }}>Long lists are split so Claude's reply fits</span>
                </div>
              )}

              {all.length === 0 ? (
                <p style={{ margin: 0, fontSize: 15, color: color.body }}>
                  <strong>There are no sites to rank yet.</strong> Go back to step 3 and paste the sites that use your
                  Gmail, or to step 2 for the ones that use Sign in with Google.
                </p>
              ) : batch.length === 0 ? (
                <p aria-live="polite" style={{ margin: 0, fontSize: 15, color: color.goodInk }}>
                  <strong>
                    All {all.length} {all.length === 1 ? 'site is' : 'sites are'} ranked.
                  </strong>{' '}
                  Nothing is left to send.
                </p>
              ) : (
                <ol
                  style={{
                    margin: 0,
                    padding: 0,
                    listStyle: 'none',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 16,
                  }}
                >
                  <Step number={1}>
                    <button
                      type="button"
                      onClick={() => void copyText(prompt).then(setCopied)}
                      style={{
                        font: 'inherit',
                        fontWeight: 600,
                        fontSize: 15,
                        background: color.ink,
                        color: color.surface,
                        border: 0,
                        borderRadius: radius.control,
                        padding: '11px 18px',
                        minHeight: TAP_TARGET,
                        cursor: 'pointer',
                      }}
                    >
                      Copy ranking prompt
                    </button>
                    {copied === true && <span style={{ fontSize: 14, color: color.goodInk }}>Copied</span>}
                    {copied === false && (
                      <span style={{ fontSize: 14, color: color.badInk }}>
                        Couldn't reach the clipboard. Open View full prompt and copy it by hand.
                      </span>
                    )}
                  </Step>

                  <Step number={2}>
                    <a
                      href={CLAUDE_URL}
                      target="_blank"
                      rel="noreferrer noopener"
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        background: color.rule,
                        color: color.ink,
                        textDecoration: 'none',
                        fontWeight: 600,
                        fontSize: 15,
                        padding: '11px 18px',
                        borderRadius: radius.control,
                        minHeight: TAP_TARGET,
                      }}
                    >
                      Open claude.ai ↗
                    </a>
                    <span style={{ fontSize: 14, color: color.body }}>Paste the prompt into a new chat.</span>
                  </Step>

                  <li style={{ display: 'flex', gap: 12 }}>
                    <span
                      style={{
                        flex: 'none',
                        width: 28,
                        height: 28,
                        borderRadius: '50%',
                        background: color.pickedTint,
                        color: color.accent,
                        fontWeight: 700,
                        fontSize: 14,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      3
                    </span>
                    <div style={{ flex: '1 1 auto', minWidth: 0 }}>
                      <label
                        htmlFor="reply"
                        style={{
                          display: 'block',
                          fontSize: 15,
                          fontWeight: 600,
                          margin: '3px 0 8px',
                        }}
                      >
                        Paste Claude's reply
                      </label>
                      <textarea
                        id="reply"
                        rows={5}
                        value={paste}
                        onChange={(event) => read(event.target.value)}
                        spellCheck={false}
                        autoComplete="off"
                        autoCorrect="off"
                        autoCapitalize="off"
                        style={{
                          width: '100%',
                          fontFamily: font.mono,
                          fontSize: 13,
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
              )}

              <ReplyResult
                ranked={ranked}
                unreadable={unreadable}
                nextNumber={batchNumber}
                nextCount={batchCount}
                nextSize={batch.length}
              />
            </section>
          </div>

          <aside aria-label="What will be sent" style={{ ...card, flex: '1 1 320px', minWidth: 0, padding: 24 }}>
            <h2 style={{ fontSize: 17, margin: '0 0 6px' }}>What will be sent</h2>
            <p style={{ fontSize: 14, color: color.body, margin: '0 0 14px' }}>
              Site names and how they're linked. <strong>No email addresses or usernames.</strong>
            </p>
            {batch.length > 0 && (
              <>
                <ul
                  style={{
                    listStyle: 'none',
                    margin: '0 0 14px',
                    padding: 0,
                    fontFamily: font.mono,
                    fontSize: 13,
                    lineHeight: 2,
                    borderTop: `1px solid ${color.rule}`,
                  }}
                >
                  {batch.slice(0, SIDEBAR_PREVIEW_ROWS).map((entry) => (
                    <li
                      key={entry.site}
                      style={{
                        borderBottom: `1px solid ${color.rule}`,
                        display: 'flex',
                        justifyContent: 'space-between',
                        gap: 8,
                      }}
                    >
                      <span>{entry.site}</span>
                      <span style={{ color: color.muted }}>{entry.link}</span>
                    </li>
                  ))}
                </ul>
                <button
                  type="button"
                  onClick={() => setPreview(true)}
                  style={{
                    font: 'inherit',
                    fontWeight: 600,
                    fontSize: 14,
                    background: color.surface,
                    border: `1px solid ${color.borderStrong}`,
                    borderRadius: radius.chip,
                    padding: '10px 14px',
                    minHeight: TAP_TARGET,
                    cursor: 'pointer',
                  }}
                >
                  View full prompt
                </button>
              </>
            )}
            <p style={{ fontSize: 13, color: color.muted, margin: '16px 0 0' }}>
              Rankings are cached per site, so next time only new sites are sent.
            </p>
          </aside>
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
            href="#/step/3"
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
          <a
            href="#/results"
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
            See my results
          </a>
        </div>
      </main>

      {preview && (
        <PromptPreview
          prompt={prompt}
          emails={store.emails}
          batchNumber={batchNumber}
          batchCount={batchCount}
          onClose={closePreview}
        />
      )}
    </>
  )
}
