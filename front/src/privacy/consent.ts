/**
 * Consent manager (CNIL / ePrivacy). The only tracker that needs consent is the Umami audience measurement
 * (`telemetry/audience.ts`): when it is configured, the banner asks every visitor, with "Reject all" as easy as
 * "Accept all", and asks again after 6 months. Without it the banner never shows on its own; the "Manage cookies"
 * dialog stays reachable from the footer.
 *
 * A tracker loads only inside `whenConsented(...)` and checks `hasConsented(...)` before each send.
 */
import { computed, ref } from 'vue'

export type ConsentCategory = 'analytics'

export const CONSENT_CATEGORIES: Record<ConsentCategory, { inUse: boolean }> = {
  // Umami is on when its site id is set (telemetry/audience.ts)
  analytics: { inUse: Boolean(import.meta.env?.VITE_UMAMI_WEBSITE_ID) },
}

interface StoredConsent {
  choices: Record<ConsentCategory, boolean>
  decidedAt: string
}

const CONSENT_KEY = 'cc_consent'
const MAX_AGE_MS = 1000 * 60 * 60 * 24 * 182 // 6 months, CNIL recommendation

function read(): StoredConsent | null {
  try {
    const raw = localStorage.getItem(CONSENT_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as StoredConsent
    if (Date.now() - new Date(parsed.decidedAt).getTime() > MAX_AGE_MS) return null
    return parsed
  } catch {
    return null
  }
}

const stored = ref<StoredConsent | null>(read())
const dialogOpen = ref(false)
const listeners: Array<{ category: ConsentCategory; run: () => void }> = []

const anyInUse = Object.values(CONSENT_CATEGORIES).some((c) => c.inUse)

export function useConsent() {
  const bannerVisible = computed(() => anyInUse && stored.value === null && !dialogOpen.value)
  const choices = computed(() => stored.value?.choices ?? { analytics: false })
  return { bannerVisible, dialogOpen, choices }
}

export function openConsentDialog() {
  dialogOpen.value = true
}

export function saveConsent(choices: Record<ConsentCategory, boolean>) {
  const next: StoredConsent = { choices, decidedAt: new Date().toISOString() }
  stored.value = next
  dialogOpen.value = false
  try {
    localStorage.setItem(CONSENT_KEY, JSON.stringify(next))
  } catch {
    // not persisted: the banner will ask again next visit
  }
  for (const l of listeners) if (choices[l.category]) l.run()
}

/** Runs `run` once the visitor has accepted `category` (now or later). Never before. */
export function whenConsented(category: ConsentCategory, run: () => void) {
  if (stored.value?.choices[category]) run()
  else listeners.push({ category, run })
}

/** Whether the visitor accepts `category` right now, so a withdrawal stops a tracker at its next send. */
export function hasConsented(category: ConsentCategory): boolean {
  return stored.value?.choices[category] === true
}
