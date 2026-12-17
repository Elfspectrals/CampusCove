// What an error report of the realtime server may carry (docs/TELEMETRY.md). Laravel calls the /internal routes with
// X-Realtime-Secret and players join with their API token in the body, so a report keeps only the request's method
// and path: no header, body, cookie or query string, and no user. Pure, so it is unit tested.
import type { Breadcrumb, Event } from '@sentry/node'

/** A URL or an absolute path followed by its query string or fragment, wherever it sits in a text. */
const URL_WITH_QUERY = /((?:https?:\/\/|\/)[^\s?#"'<>]*)[?#][^\s"'<>]*/g

export function stripQueries(text: string): string {
  return text.replace(URL_WITH_QUERY, '$1')
}

export function scrubBreadcrumb(crumb: Breadcrumb): Breadcrumb {
  const data = crumb.data && Object.fromEntries(
    Object.entries(crumb.data).map(([key, value]) => [key, typeof value === 'string' ? stripQueries(value) : value]),
  )
  return { ...crumb, message: crumb.message === undefined ? undefined : stripQueries(crumb.message), data }
}

export function scrubEvent<T extends Event>(event: T): T {
  delete event.user
  if (event.request) {
    event.request = {
      method: event.request.method,
      url: event.request.url === undefined ? undefined : stripQueries(event.request.url),
    }
  }
  for (const exception of event.exception?.values ?? []) {
    if (exception.value) exception.value = stripQueries(exception.value)
  }
  if (event.message) event.message = stripQueries(event.message)
  // captureConsole keeps the raw console arguments next to the joined message
  const args = event.extra?.arguments
  if (Array.isArray(args)) event.extra!.arguments = args.map((arg) => (typeof arg === 'string' ? stripQueries(arg) : arg))
  if (event.breadcrumbs) event.breadcrumbs = event.breadcrumbs.map(scrubBreadcrumb)
  return event
}

/**
 * One issue per kind of console report, not per number in it: "[world] ... fetch 12/30 failed" and "fetch 13/30
 * failed", or "dance run 41 not recorded" and "dance run 42", group together.
 */
export function groupConsoleReport<T extends Event>(event: T): T {
  if (event.logger === 'console' && event.message) event.fingerprint = [event.message.replace(/\d+/g, '#')]
  return event
}
