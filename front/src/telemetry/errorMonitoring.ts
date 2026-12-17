/**
 * Error and performance reports sent to the self-hosted GlitchTip, which speaks the Sentry protocol
 * (docs/TELEMETRY.md). Off without `VITE_SENTRY_DSN`: the SDK is its own chunk, loaded only when a DSN is set, so a
 * build without one ships and runs none of it.
 *
 * Not a tracker that needs consent: it stores nothing in the browser, and `scrub.ts` removes the user, cookies and
 * query strings before a report leaves.
 */
import type { App } from 'vue'
import type { Router } from 'vue-router'
import { API_BASE } from '../api/http'
import type { BootStage } from '../game/loading/bootProgress'
import { scrubBreadcrumb, scrubEvent } from './scrub'

type SentryVue = typeof import('./sentry')

const DSN = import.meta.env?.VITE_SENTRY_DSN || ''
/** Share of page loads and navigations traced. Errors are always sent. */
const TRACES_SAMPLE_RATE = Number(import.meta.env?.VITE_SENTRY_TRACES_SAMPLE_RATE ?? 0.1)

let sentry: SentryVue | null = null

/** Call before `app.mount()`, so Vue errors and the first page load are caught. Never rejects. */
export async function startErrorMonitoring(app: App, router: Router): Promise<void> {
  if (!DSN) return
  let Sentry: SentryVue
  try {
    Sentry = await import('./sentry')
  } catch {
    return // chunk blocked (ad blocker) or offline: the site runs without reports
  }
  Sentry.init({
    app,
    dsn: DSN,
    environment: import.meta.env?.VITE_SENTRY_ENVIRONMENT || import.meta.env?.MODE,
    sendDefaultPii: false,
    integrations: [Sentry.browserTracingIntegration({ router }), Sentry.httpClientIntegration()],
    tracesSampleRate: Number.isFinite(TRACES_SAMPLE_RATE) ? TRACES_SAMPLE_RATE : 0,
    // trace headers go to our API only (it continues the trace), never to Stripe, LiveKit or the game server
    tracePropagationTargets: [API_BASE],
    beforeSend: scrubEvent,
    beforeSendTransaction: scrubEvent,
    beforeBreadcrumb: scrubBreadcrumb,
  })
  sentry = Sentry
}

/**
 * The `/game` boot as one transaction (`game.boot`), from the loading screen to the last stage, with each stage's
 * time and the graphics tier, so slow loads show up per tier. `startedAt` and `timings` are `performance.now()` ms.
 */
export function measureGameBoot(startedAt: number, timings: Partial<Record<BootStage, number>>, quality: string): void {
  if (!sentry) return
  let total = 0
  const attributes: Record<string, number | string> = { 'graphics.quality': quality }
  for (const [stage, ms] of Object.entries(timings)) {
    if (ms === undefined) continue
    attributes[`boot.${stage}_ms`] = ms
    total = Math.max(total, ms)
  }
  const span = sentry.startInactiveSpan({
    name: 'game.boot',
    op: 'game.load',
    forceTransaction: true,
    startTime: performance.timeOrigin + startedAt,
    attributes,
  })
  span.end(performance.timeOrigin + startedAt + total)
}
