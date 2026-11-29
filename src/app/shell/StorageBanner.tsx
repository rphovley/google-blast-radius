import { useState } from 'react'
import type { Stored } from '../../types'
import { exportJson } from '../../storage/local'
import { color, radius, TAP_TARGET } from './theme'

function downloadProgress(store: Stored) {
  const blob = new Blob([exportJson(store)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = 'blast-radius-progress.json'
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

export function StorageBanner({ store }: { store: Stored }) {
  const [dismissed, setDismissed] = useState(false)
  if (dismissed) return null

  return (
    <div role="alert" style={{ background: color.badTint, borderBottom: `1px solid ${color.badEdge}`, padding: '18px 32px' }}>
      <div
        style={{
          maxWidth: 1120,
          margin: '0 auto',
          display: 'flex',
          flexWrap: 'wrap',
          gap: 16,
          alignItems: 'flex-start',
        }}
      >
        <div style={{ flex: '999 1 420px', minWidth: 0 }}>
          <p style={{ margin: '0 0 6px', fontSize: 16, color: color.badInk }}>
            <strong>This browser isn't letting us save your progress.</strong>
          </p>
          <p style={{ margin: 0, fontSize: 14, lineHeight: 1.55, color: color.badInk }}>
            Private windows and blocked site data both cause this. You can still finish the whole flow, but closing the
            tab loses everything. Export before you close.
          </p>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
          <button
            type="button"
            onClick={() => downloadProgress(store)}
            style={{
              font: 'inherit',
              fontWeight: 600,
              fontSize: 15,
              background: color.surface,
              color: color.ink,
              border: `1px solid ${color.badEdge}`,
              borderRadius: radius.control,
              padding: '11px 18px',
              minHeight: TAP_TARGET,
              cursor: 'pointer',
            }}
          >
            Export progress now
          </button>
          <button
            type="button"
            onClick={() => setDismissed(true)}
            style={{
              font: 'inherit',
              fontSize: 15,
              background: 'transparent',
              color: color.badInk,
              border: 0,
              padding: '11px 12px',
              minHeight: TAP_TARGET,
              cursor: 'pointer',
            }}
          >
            Dismiss
          </button>
        </div>
      </div>
    </div>
  )
}
