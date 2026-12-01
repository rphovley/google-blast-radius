import { color, font } from './theme'

export function Code({ children }: { children: string }) {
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
