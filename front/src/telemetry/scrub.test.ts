import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { ErrorEvent, TransactionEvent } from '@sentry/vue'
import { scrubBreadcrumb, scrubEvent, stripQueries } from './scrub.ts'

test('every URL or path in a text loses its query string and fragment', () => {
  assert.equal(stripQueries('http://localhost:5173/reset-password?token=abc&email=a%40b.c'), 'http://localhost:5173/reset-password')
  assert.equal(stripQueries('/register?ref=FRIEND#top'), '/register')
  assert.equal(stripQueries('GET http://localhost:8000/api/gems/orders?session_id=cs_test_1 failed'), 'GET http://localhost:8000/api/gems/orders failed')
  assert.equal(stripQueries('no url here?'), 'no url here?')
})

test('an error report keeps no user, cookie, query string or secret in its URLs', () => {
  const event: ErrorEvent = {
    type: undefined,
    user: { id: '42', email: 'player@example.com' },
    request: {
      url: 'http://localhost:5173/reset-password?token=secret',
      query_string: { token: 'secret' },
      cookies: { session: 'abc' },
      headers: { Referer: 'http://localhost:5173/register?ref=FRIEND', 'User-Agent': 'Firefox' },
    },
    exception: { values: [{ type: 'Error', value: 'Failed to load /gems/return?session_id=cs_test_1' }] },
    breadcrumbs: [{ category: 'navigation', data: { from: '/login?next=/game', to: '/reset-password?token=secret' } }],
  }
  const clean = scrubEvent(event)
  assert.equal(clean.user, undefined)
  assert.equal(clean.request?.url, 'http://localhost:5173/reset-password')
  assert.equal(clean.request?.query_string, undefined)
  assert.equal(clean.request?.cookies, undefined)
  assert.deepEqual(clean.request?.headers, { Referer: 'http://localhost:5173/register', 'User-Agent': 'Firefox' })
  assert.equal(clean.exception?.values?.[0]?.value, 'Failed to load /gems/return')
  assert.deepEqual(clean.breadcrumbs?.[0]?.data, { from: '/login', to: '/reset-password' })
})

test('a navigation span loses the query.* attributes the Vue Router integration adds', () => {
  const event: TransactionEvent = {
    type: 'transaction',
    transaction: '/reset-password',
    contexts: { trace: { trace_id: 't', span_id: 's', data: { 'query.token': 'secret', 'url.path.parameter.id': '3', 'sentry.op': 'navigation' } } },
    spans: [
      {
        span_id: 'a',
        trace_id: 't',
        start_timestamp: 0,
        description: 'GET http://localhost:8000/api/user?include=wallet',
        data: { url: 'http://localhost:8000/api/user?include=wallet', 'http.query': '?include=wallet', 'http.method': 'GET' },
      },
    ],
  }
  const clean = scrubEvent(event)
  assert.deepEqual(clean.contexts?.trace?.data, { 'url.path.parameter.id': '3', 'sentry.op': 'navigation' })
  assert.equal(clean.spans?.[0]?.description, 'GET http://localhost:8000/api/user')
  assert.deepEqual(clean.spans?.[0]?.data, { url: 'http://localhost:8000/api/user', 'http.method': 'GET' })
})

test('a fetch breadcrumb keeps its method and status but not its query string', () => {
  const crumb = scrubBreadcrumb({ category: 'fetch', data: { method: 'POST', url: '/api/password/reset?token=secret', status_code: 422 } })
  assert.deepEqual(crumb.data, { method: 'POST', url: '/api/password/reset', status_code: 422 })
})
