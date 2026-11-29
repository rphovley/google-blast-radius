import type { ReactNode } from 'react'
import { Logo } from './Logo'
import { color, font, radius } from './theme'

export function Header({ homeIsLink = true, actions }: { homeIsLink?: boolean; actions?: ReactNode }) {
  const wordmark = {
    fontFamily: font.display,
    fontWeight: 700,
    fontSize: 20,
    color: color.ink,
    textDecoration: 'none',
  } as const

  return (
    <header
      style={{
        background: color.surface,
        borderBottom: `1px solid ${color.border}`,
        padding: '14px 32px',
      }}
    >
      <div
        style={{
          maxWidth: 1120,
          margin: '0 auto',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: 12,
        }}
      >
        <Logo />
        {homeIsLink ? (
          <a href="#/" style={wordmark}>
            Blast Radius
          </a>
        ) : (
          <span style={wordmark}>Blast Radius</span>
        )}
        <span
          style={{
            fontSize: 13,
            color: color.goodInk,
            background: color.goodTint,
            borderRadius: radius.pill,
            padding: '4px 10px',
          }}
        >
          Runs in your browser
        </span>
        <span style={{ flexGrow: 1 }} />
        {actions}
      </div>
    </header>
  )
}
