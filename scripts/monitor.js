import { BrowserClient, browserSessionIntegration, defaultStackParser, getCurrentScope, globalHandlersIntegration, makeFetchTransport } from '@sentry/browser'
import { startAnalytics } from './analytics.js'

if (location.origin === 'https://turbotoot.tsilva.eu') {
  // Opt-in diagnostics contain only fixed status labels and HTTP response codes.
  const report = location.hash === '#diagnostics'
    ? message => console.info('Turbo Toot monitoring | ' + message)
    : () => {}
  try {
    const client = new BrowserClient({
      dsn: PUBLIC_SENTRY_DSN,
      release: GAME_REVISION,
      environment: 'production',
      transport(options) {
        const transport = makeFetchTransport(options)
        return {
          flush: timeout => transport.flush(timeout),
          async send(envelope) {
            try {
              const result = await transport.send(envelope)
              report(result.statusCode ? 'Sentry HTTP ' + result.statusCode : 'Sentry skipped')
              return result
            } catch (error) {
              report('Sentry transport failed')
              throw error
            }
          }
        }
      },
      stackParser: defaultStackParser,
      integrations: [globalHandlersIntegration(), browserSessionIntegration()],
      sendDefaultPii: false,
      attachStacktrace: false,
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
    report('Sentry ready')
    // Temporary owner verification. Never transmit the URL or fragment.
    const marker = location.hash?.match(/^#verify-([0-9a-f-]{36})$/)?.[1]
    if (marker) {
      history.replaceState(null, '', location.pathname)
      crypto.subtle.digest('SHA-256', new TextEncoder().encode(marker)).then(bytes => {
        const digest = Array.from(new Uint8Array(bytes), x => x.toString(16).padStart(2, '0')).join('')
        if (digest !== '3448d0e33332b55210e26ded08e3bdf70ce7530a9aa654a52fac982b133d6455') return
        const key = 'verified:' + GAME_REVISION
        if (sessionStorage.getItem(key)) return
        sessionStorage.setItem(key, '1')
        client.captureMessage('Turbo Toot production verification', 'info', {}, getCurrentScope())
      }).catch(() => {})
    }
  } catch {
    report('Sentry initialization failed')
  }
  try { startAnalytics(PUBLIC_GA_MEASUREMENT_ID, report) } catch {
    report('GA4 initialization failed')
  }
}
