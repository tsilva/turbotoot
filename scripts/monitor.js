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
  } catch {
    report('Sentry initialization failed')
  }
  try { startAnalytics(PUBLIC_GA_MEASUREMENT_ID, report) } catch {
    report('GA4 initialization failed')
  }
}
