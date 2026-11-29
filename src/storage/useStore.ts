import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Stored } from '../types'
import { browserBackend, load, preserveUnreadable, save } from './local'

export type StoreHandle = {
  store: Stored
  update: (change: (previous: Stored) => Stored) => void
  canPersist: boolean
}

export function useStore(): StoreHandle {
  const backend = useMemo(() => browserBackend(), [])
  const initial = useRef<ReturnType<typeof load> | null>(null)
  initial.current ??= load(backend)

  const loaded = initial.current.store
  const wasRejected = initial.current.status === 'rejected'
  const [store, setStore] = useState<Stored>(loaded)
  const [canPersist, setCanPersist] = useState(initial.current.status !== 'unavailable')
  const preserved = useRef(false)

  useEffect(() => {
    if (store === loaded) return
    if (wasRejected && !preserved.current) {
      preserved.current = true
      preserveUnreadable(backend)
    }
    if (!save(backend, store)) setCanPersist(false)
  }, [backend, store, loaded, wasRejected])

  const update = useCallback((change: (previous: Stored) => Stored) => {
    setStore((previous) => change(previous))
  }, [])

  return { store, update, canPersist }
}
