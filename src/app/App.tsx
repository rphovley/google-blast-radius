import { useStore } from '../storage/useStore'
import { StorageBanner } from './shell/StorageBanner'
import { matchRoute } from './routes'
import { useHashPath } from './router'
import { NotFoundRoute } from './routes/not-found/NotFoundRoute'

export function App() {
  const handle = useStore()
  const path = useHashPath()
  const route = matchRoute(path)

  return (
    <>
      {!handle.canPersist && <StorageBanner store={handle.store} />}
      {route === null ? <NotFoundRoute path={path} /> : <route.component handle={handle} />}
    </>
  )
}
