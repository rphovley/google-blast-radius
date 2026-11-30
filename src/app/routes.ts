import type { ComponentType } from 'react'
import type { StoreHandle } from '../storage/useStore'
import { WelcomeRoute } from './routes/welcome/WelcomeRoute'
import { Step1Route } from './routes/step1-emails/Step1Route'
import { Step2Route } from './routes/step2-sso/Step2Route'
import { Step3Route } from './routes/step3-sites/Step3Route'
import { Step4Route } from './routes/step4-rank/Step4Route'

export type RouteProps = { handle: StoreHandle }

export type Route = {
  path: string
  component: ComponentType<RouteProps>
}

export const routes: Route[] = [
  { path: '/', component: WelcomeRoute },
  { path: '/step/1', component: Step1Route },
  { path: '/step/2', component: Step2Route },
  { path: '/step/3', component: Step3Route },
  { path: '/step/4', component: Step4Route },
]

export function matchRoute(path: string): Route | null {
  return routes.find((route) => route.path === path) ?? null
}
