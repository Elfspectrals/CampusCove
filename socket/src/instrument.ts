// Error reports to the self-hosted GlitchTip, which speaks the Sentry protocol (docs/TELEMETRY.md). Imported first by
// server.ts, so it is set up before Colyseus loads. Off without SENTRY_DSN.
//
// Every console.warn and console.error becomes a report: the handlers already log each failed action that way
// ("[market] action failed: ..."), so they need nothing new. Chat lines are never logged, so never reported.
import * as Sentry from '@sentry/node'
import { groupConsoleReport, scrubBreadcrumb, scrubEvent } from './telemetryScrub.ts'

const DSN = process.env.SENTRY_DSN || ''

if (DSN) {
  Sentry.init({
    dsn: DSN,
    environment: process.env.SENTRY_ENVIRONMENT || 'development',
    sendDefaultPii: false,
    integrations: [
      Sentry.captureConsoleIntegration({ levels: ['warn', 'error'] }),
      // Node's own behaviour stays: an unhandled rejection still stops the server, once it is reported
      Sentry.onUnhandledRejectionIntegration({ mode: 'strict' }),
    ],
    beforeSend: (event) => groupConsoleReport(scrubEvent(event)),
    beforeBreadcrumb: scrubBreadcrumb,
  })
}
