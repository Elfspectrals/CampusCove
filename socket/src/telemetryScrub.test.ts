import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { ErrorEvent } from '@sentry/node'
import { groupConsoleReport, scrubBreadcrumb, scrubEvent, stripQueries } from './telemetryScrub.ts'

test('every URL or path in a text loses its query string', () => {
  assert.equal(stripQueries('POST http://backend:8000/api/realtime/pub?account=3 failed'), 'POST http://backend:8000/api/realtime/pub failed')
  assert.equal(stripQueries('[market] action failed: not_enough_cash'), '[market] action failed: not_enough_cash')
})

test('a report from an internal route keeps neither the realtime secret nor the join token', () => {
  const event: ErrorEvent = {
    type: undefined,
    user: { id: '7', ip_address: '10.0.0.2' },
    request: {
      method: 'POST',
      url: 'http://socket:3000/internal/housing?account=7',
      headers: { 'x-realtime-secret': 'shared-secret', 'user-agent': 'GuzzleHttp' },
      data: '{"token":"12|plain-api-token"}',
      cookies: { session: 'abc' },
      query_string: 'account=7',
    },
    exception: { values: [{ type: 'Error', value: 'GET http://backend:8000/api/user?x=1 auth failed (401)' }] },
    breadcrumbs: [{ category: 'http', data: { url: 'http://backend:8000/api/realtime/survival?id=3', method: 'POST' } }],
  }
  const clean = scrubEvent(event)
  assert.equal(clean.user, undefined)
  assert.deepEqual(clean.request, { method: 'POST', url: 'http://socket:3000/internal/housing' })
  assert.equal(clean.exception?.values?.[0]?.value, 'GET http://backend:8000/api/user auth failed (401)')
  assert.deepEqual(clean.breadcrumbs?.[0]?.data, { url: 'http://backend:8000/api/realtime/survival', method: 'POST' })
})

test('a console breadcrumb keeps its message without query strings', () => {
  const crumb = scrubBreadcrumb({ category: 'console', message: '[world] http://front:5173/assets/world.manifest.json?v=2 fetch 1/5 failed' })
  assert.equal(crumb.message, '[world] http://front:5173/assets/world.manifest.json fetch 1/5 failed')
})

test('console reports that differ only by a number are one issue; other reports keep the default grouping', () => {
  const retry = (n: number): ErrorEvent => groupConsoleReport({ type: undefined, logger: 'console', message: `[world] fetch ${n}/30 failed: fetch failed` })
  assert.deepEqual(retry(12).fingerprint, retry(13).fingerprint)
  assert.deepEqual(retry(12).fingerprint, ['[world] fetch #/# failed: fetch failed'])
  assert.equal(groupConsoleReport<ErrorEvent>({ type: undefined, message: 'thrown 42' }).fingerprint, undefined)
})

test('the raw console arguments lose their query strings too', () => {
  const clean = scrubEvent<ErrorEvent>({ type: undefined, extra: { arguments: ['[world] http://front:5173/world.json?v=2 failed', 3] } })
  assert.deepEqual(clean.extra?.arguments, ['[world] http://front:5173/world.json failed', 3])
})
