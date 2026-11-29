import { useEffect, useState } from 'react'

function currentPath(): string {
  const raw = globalThis.location?.hash ?? ''
  const path = raw.replace(/^#/, '').split('?')[0] ?? ''
  if (path === '' || path === '/') return '/'
  return path.replace(/\/+$/, '') || '/'
}

export function useHashPath(): string {
  const [path, setPath] = useState(currentPath)

  useEffect(() => {
    const onChange = () => setPath(currentPath())
    globalThis.addEventListener('hashchange', onChange)
    return () => globalThis.removeEventListener('hashchange', onChange)
  }, [])

  useEffect(() => {
    globalThis.scrollTo({ top: 0 })
  }, [path])

  return path
}
