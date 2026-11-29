import { Header } from '../../shell/Header'
import { REPO_URL } from '../../links'
import { color, font, radius, TAP_TARGET } from '../../shell/theme'

const STEPS: Array<{ label: string; note: string }> = [
  { label: 'Your Gmail addresses', note: '— so the tool can match them' },
  { label: 'Sign in with Google sites', note: '— copied from your Google account' },
  { label: 'Sites that use your Gmail', note: '— a two-column list from your password manager' },
  { label: 'Rank with Claude', note: '— site names only' },
  { label: 'Your checklist', note: '— migrate or delete, one site at a time' },
]

const DATA_NOTES: Array<{ term: string; detail: string }> = [
  { term: 'Email addresses & usernames', detail: 'Stay in this browser. Never sent anywhere.' },
  { term: 'Site names', detail: "Sent to Claude for ranking. You see exactly what's sent first." },
  { term: 'Passwords', detail: 'Never accepted. Pasted lists with more than two columns are refused.' },
  { term: 'Your progress', detail: 'Saved in this browser. Export it any time from your checklist.' },
]

export function WelcomeRoute() {
  return (
    <>
      <Header
        homeIsLink={false}
        actions={
          <a
            href={`${REPO_URL}#readme`}
            style={{
              fontSize: 14,
              color: color.body,
              textDecoration: 'none',
              padding: 10,
              minHeight: TAP_TARGET,
              display: 'inline-flex',
              alignItems: 'center',
            }}
          >
            How it works
          </a>
        }
      />
      <main
        style={{
          maxWidth: 1120,
          margin: '0 auto',
          padding: '64px 32px',
          display: 'flex',
          flexWrap: 'wrap',
          gap: 48,
          alignItems: 'flex-start',
        }}
      >
        <section style={{ flex: '999 1 520px', minWidth: 0 }}>
          <h1
            style={{
              fontFamily: font.display,
              fontSize: 52,
              lineHeight: 1.05,
              letterSpacing: '-0.02em',
              margin: '0 0 20px',
            }}
          >
            What breaks if Google locks you out?
          </h1>
          <p style={{ fontSize: 19, lineHeight: 1.55, color: color.body, margin: '0 0 32px', maxWidth: 560 }}>
            Find every site you'd lose if your Google account were suspended, see which ones matter most, and move
            them somewhere safer.
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, margin: '0 0 40px' }}>
            <a
              href="#/step/1"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                background: color.accent,
                color: color.surface,
                textDecoration: 'none',
                fontWeight: 600,
                fontSize: 17,
                padding: '14px 26px',
                borderRadius: radius.control,
                minHeight: 52,
              }}
            >
              Start — about 15 minutes
            </a>
          </div>
          <ol
            style={{
              listStyle: 'none',
              margin: 0,
              padding: 0,
              display: 'grid',
              gridTemplateColumns: 'repeat(1, minmax(0, 1fr))',
              gap: 12,
            }}
          >
            {STEPS.map(({ label, note }, index) => (
              <li key={label} style={{ display: 'flex', gap: 16, alignItems: 'baseline' }}>
                <span style={{ fontFamily: font.display, fontWeight: 700, color: color.accent, width: 24 }}>
                  {index + 1}
                </span>
                <span style={{ fontSize: 16 }}>
                  <strong>{label}</strong> <span style={{ color: color.muted }}>{note}</span>
                </span>
              </li>
            ))}
          </ol>
        </section>

        <aside
          style={{
            flex: '1 1 340px',
            minWidth: 0,
            background: color.surface,
            border: `1px solid ${color.border}`,
            borderRadius: 16,
            padding: 28,
          }}
        >
          <h2 style={{ fontFamily: font.display, fontSize: 20, margin: '0 0 16px' }}>What happens to your data</h2>
          <dl style={{ margin: 0, display: 'flex', flexDirection: 'column', gap: 14, fontSize: 15, lineHeight: 1.5 }}>
            {DATA_NOTES.map(({ term, detail }) => (
              <div key={term}>
                <dt style={{ fontWeight: 600 }}>{term}</dt>
                <dd style={{ margin: '2px 0 0', color: color.muted }}>{detail}</dd>
              </div>
            ))}
          </dl>
          <p
            style={{
              fontSize: 14,
              color: color.muted,
              margin: '20px 0 0',
              paddingTop: 16,
              borderTop: `1px solid ${color.border}`,
              minHeight: TAP_TARGET,
            }}
          >
            No server, no analytics. <a href={REPO_URL}>Read the source</a>
          </p>
        </aside>
      </main>
    </>
  )
}
