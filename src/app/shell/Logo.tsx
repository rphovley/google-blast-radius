import { color } from './theme'

export function Logo({ size = 28 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color.accent}
      strokeWidth={2}
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="3" />
      <circle cx="12" cy="12" r="7" opacity=".6" />
      <circle cx="12" cy="12" r="10.5" opacity=".3" />
    </svg>
  )
}
