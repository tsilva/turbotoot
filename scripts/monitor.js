import { BrowserClient, defaultStackParser, getCurrentScope, globalHandlersIntegration, makeFetchTransport } from '@sentry/browser'

import { startAnalytics } from './analytics.js'

if (location.origin === 'https://turbotoot.tsilva.eu') {
  try {
    const client = new BrowserClient({
      dsn: PUBLIC_SENTRY_DSN,
      release: GAME_REVISION,
      environment: 'production',
      transport: makeFetchTransport,
      stackParser: defaultStackParser,
      integrations: [globalHandlersIntegration()],
      autoSessionTracking: false,
      dataCollection: {
        userInfo: false, cookies: false, httpHeaders: false,
        httpBodies: [], urlQueryParams: false
      },
      beforeSend(event) {
        delete event.user
        delete event.request
        delete event.breadcrumbs
        return event
      }
    })
    getCurrentScope().setClient(client)
    client.init()
  } catch {
    // A blocked monitoring service must not prevent a race.
  }
  try { startAnalytics(PUBLIC_GA_MEASUREMENT_ID) } catch {
    // A blocked tag must not prevent a race or disable error reporting.
  }
}
