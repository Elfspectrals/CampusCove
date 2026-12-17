// The only parts of the Sentry SDK the site uses. errorMonitoring.ts loads this module lazily, so the chunk is
// tree-shaken: importing '@sentry/vue' itself would ship Replay and Feedback too (three times the size).
export { browserTracingIntegration, httpClientIntegration, init, startInactiveSpan } from '@sentry/vue'
