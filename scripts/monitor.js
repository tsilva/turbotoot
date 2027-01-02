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
    // Temporary, bounded check of the actual browser SDK. No query or user input is sent.
    const marker = location.hash?.match(/^#verify-([0-9a-f-]{36})$/)?.[1]
    if (marker) {
      history.replaceState(null, '', location.pathname)
      crypto.subtle.digest('SHA-256', new TextEncoder().encode(marker)).then(bytes => {
        const digest = Array.from(new Uint8Array(bytes), x => x.toString(16).padStart(2, '0')).join('')
        if (digest !== 'b99ed02d9562506832c1bfb6262a74c34a8f7caf37e5e6ae907258ad54b85a12') return
        const key = 'verified:' + GAME_REVISION
        if (sessionStorage.getItem(key)) return
        sessionStorage.setItem(key, '1')
        client.captureMessage('Turbo Toot production verification', 'info')
      }).catch(() => {})
    }
  } catch {
    // A blocked monitoring service must not prevent a race.
  }
  try { startAnalytics(PUBLIC_GA_MEASUREMENT_ID) } catch {
    // A blocked tag must not prevent a race or disable error reporting.
  }
}
