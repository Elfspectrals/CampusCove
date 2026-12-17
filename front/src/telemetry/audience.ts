/**
 * Audience measurement with the self-hosted Umami (docs/TELEMETRY.md). Umami sets no cookie and keeps no IP address,
 * but it is still loaded only once the visitor accepts the "analytics" category (`privacy/consent.ts`), and only when
 * `VITE_UMAMI_SCRIPT_URL` and `VITE_UMAMI_WEBSITE_ID` are set.
 *
 * Its own page tracking is off (`data-auto-track="false"`): pages are sent from the router with the path only, never
 * the query string, which carries secrets such as the password reset token. Every send checks the consent again, so
 * withdrawing it stops the measurement at once, without a reload.
 */
import type { Router } from 'vue-router'
import { hasConsented, whenConsented } from '../privacy/consent'
import { watchPageViews } from './pageViews'

const SCRIPT_URL = import.meta.env?.VITE_UMAMI_SCRIPT_URL || ''
const WEBSITE_ID = import.meta.env?.VITE_UMAMI_WEBSITE_ID || ''

/** The steps of the player journey. Data stays free of anything personal: no name, e-mail, id or typed text. */
interface AudienceEvents {
  sign_up: { invited: boolean }
  character_created: Record<string, never>
  game_ready: { boot_ms: number; quality: string }
  gem_checkout_start: { pack: string }
}

type UmamiPayload = Record<string, unknown>

declare global {
  interface Window {
    umami?: { track: (event: string | ((props: UmamiPayload) => UmamiPayload), data?: UmamiPayload) => void }
  }
}

function send(event: string | ((props: UmamiPayload) => UmamiPayload), data?: UmamiPayload): void {
  if (!hasConsented('analytics')) return
  try {
    window.umami?.track(event, data)
  } catch {
    // measurement must never break the page
  }
}

let previousUrl = ''

/**
 * A page view: the outside site (without its query string) for the first page, the previous page after that. Before
 * Umami has loaded nothing is recorded, so the first page counted is not its own referrer.
 */
function trackPage(path: string): void {
  if (!window.umami || !hasConsented('analytics')) return
  const url = `${location.origin}${path}`
  const referrer = previousUrl || document.referrer.split(/[?#]/)[0]
  previousUrl = url
  send((props) => ({ ...props, url, referrer }))
}

export function startAudienceMeasurement(router: Router): void {
  if (!SCRIPT_URL || !WEBSITE_ID) return
  const loaded = new Promise<void>((resolve) => {
    whenConsented('analytics', () => {
      if (document.querySelector('script[data-website-id]')) return
      const script = document.createElement('script')
      script.defer = true
      script.src = SCRIPT_URL
      script.dataset.websiteId = WEBSITE_ID
      script.dataset.autoTrack = 'false'
      script.onload = () => resolve()
      document.head.appendChild(script)
    })
  })
  watchPageViews(router, loaded, trackPage)
}

/** Records one journey step. Does nothing without consent, without Umami, or when an ad blocker stopped its script. */
export function trackEvent<N extends keyof AudienceEvents>(
  name: N,
  ...data: AudienceEvents[N] extends Record<string, never> ? [] : [AudienceEvents[N]]
): void {
  send(name, data[0] as UmamiPayload | undefined)
}
