import { color } from './theme'

export const STEPS = [
  'Gmail addresses',
  'Sign in with Google',
  'Sites using Gmail',
  'Rank',
  'Checklist',
] as const

export type StepNumber = 1 | 2 | 3 | 4 | 5

function Check() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={color.goodInk} strokeWidth={3} aria-hidden="true">
      <path d="M5 12l5 5 9-10" />
    </svg>
  )
}

function Marker({ state, number }: { state: 'done' | 'current' | 'upcoming'; number: number }) {
  const base = {
    width: 26,
    height: 26,
    borderRadius: '50%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: 13,
    flex: 'none',
  } as const

  if (state === 'done') {
    return (
      <span style={{ ...base, background: color.goodTint }}>
        <Check />
      </span>
    )
  }
  if (state === 'current') {
    return <span style={{ ...base, background: color.accent, color: color.surface }}>{number}</span>
  }
  return <span style={{ ...base, border: `1.5px solid ${color.field}` }}>{number}</span>
}

export function ProgressNav({ current }: { current: StepNumber }) {
  return (
    <nav
      aria-label="Progress"
      style={{ background: color.surface, borderBottom: `1px solid ${color.border}`, padding: '0 32px' }}
    >
      <ol
        style={{
          maxWidth: 1120,
          margin: '0 auto',
          padding: '14px 0',
          listStyle: 'none',
          display: 'flex',
          flexWrap: 'wrap',
          gap: '8px 28px',
          fontSize: 14,
        }}
      >
        {STEPS.map((label, index) => {
          const number = index + 1
          const state = number < current ? 'done' : number === current ? 'current' : 'upcoming'
          return (
            <li
              key={label}
              aria-current={state === 'current' ? 'step' : undefined}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                fontWeight: state === 'current' ? 600 : 400,
                color: state === 'done' ? color.goodInk : state === 'current' ? color.accent : color.muted,
              }}
            >
              <Marker state={state} number={number} />
              {label}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
