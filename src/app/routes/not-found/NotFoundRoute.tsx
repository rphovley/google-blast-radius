import { Header } from '../../shell/Header'
import { color, font, radius, PRIMARY_TAP_TARGET } from '../../shell/theme'

export function NotFoundRoute({ path }: { path: string }) {
  return (
    <>
      <Header />
      <main style={{ maxWidth: 760, margin: '0 auto', padding: '64px 32px' }}>
        <h1 style={{ fontFamily: font.display, fontSize: 36, margin: '0 0 12px' }}>That page isn't here yet</h1>
        <p style={{ fontSize: 17, lineHeight: 1.55, color: color.body, margin: '0 0 12px' }}>
          Nothing is served at <code style={{ fontFamily: font.mono, fontSize: 15 }}>{path}</code>. Blast Radius is
          being built one step at a time, so the later steps don't open yet.
        </p>
        <a
          href="#/"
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
          Back to the start
        </a>
      </main>
    </>
  )
}
