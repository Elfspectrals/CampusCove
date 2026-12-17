/**
 * Cuts what could identify a player out of an error or performance report before it leaves the browser
 * (docs/TELEMETRY.md). Query strings carry secrets (`/reset-password?token=`, `/register?ref=`, Stripe's
 * `session_id`), so every URL is cut at `?` or `#`, and the `query.*` attributes the Vue Router integration puts on
 * navigation spans are dropped. Pure, so it is unit tested.
 */
import type { Breadcrumb, Event } from '@sentry/vue'

/** A URL or an absolute path followed by its query string or fragment, wherever it sits in a text. */
const URL_WITH_QUERY = /((?:https?:\/\/|\/)[^\s?#"'<>]*)[?#][^\s"'<>]*/g

export function stripQueries(text: string): string {
  return text.replace(URL_WITH_QUERY, '$1')
}

function isQueryKey(key: string): boolean {
  return key.startsWith('query.') || key === 'http.query' || key === 'url.query'
}

function scrubData<T extends Record<string, unknown>>(data: T | undefined): T | undefined {
  if (!data) return data
  const clean: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(data)) {
    if (isQueryKey(key)) continue
    clean[key] = typeof value === 'string' ? stripQueries(value) : value
  }
  return clean as T
}

export function scrubBreadcrumb(crumb: Breadcrumb): Breadcrumb {
  return {
    ...crumb,
    message: crumb.message === undefined ? undefined : stripQueries(crumb.message),
    data: scrubData(crumb.data),
  }
}

export function scrubEvent<T extends Event>(event: T): T {
  delete event.user
  const request = event.request
  if (request) {
    delete request.query_string
    delete request.cookies
    if (request.url) request.url = stripQueries(request.url)
    request.headers = scrubData(request.headers)
  }
  if (event.transaction) event.transaction = stripQueries(event.transaction)
  for (const exception of event.exception?.values ?? []) {
    if (exception.value) exception.value = stripQueries(exception.value)
  }
  if (event.breadcrumbs) event.breadcrumbs = event.breadcrumbs.map(scrubBreadcrumb)
  const trace = event.contexts?.trace
  if (trace) trace.data = scrubData(trace.data)
  for (const span of event.spans ?? []) {
    span.data = scrubData(span.data) ?? {}
    if (span.description) span.description = stripQueries(span.description)
  }
  return event
}
