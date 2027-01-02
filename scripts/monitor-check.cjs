// Exercise the locked production SDK against an in-memory receiver with fixture settings.
const assert = require('node:assert/strict')
const path = require('node:path')
const { Script, createContext } = require('node:vm')
const { buildSync } = require('esbuild')
const { setTimeout: delay } = require('node:timers/promises')

const script = buildSync({
  entryPoints: ['scripts/monitor.js'], bundle: true, write: false, minify: true,
  nodePaths: [path.join(process.env.DELIVERY_ACTIONS, 'sentry-browser-assets/node_modules')],
  define: {
    PUBLIC_GA_MEASUREMENT_ID: '"G-0000000000"', PUBLIC_SENTRY_DSN: '"https://0000@o0.ingest.de.sentry.io/123"',
    GAME_REVISION: '"test"', __SENTRY_DEBUG__: 'false', __SENTRY_TRACING__: 'false'
  }
}).outputFiles[0].text
const results = [], tags = [], diagnostics = []
const ctx = {
  setTimeout, clearTimeout, performance, TextEncoder, URL, URLSearchParams, Request, Response, Headers,
  fetch: async (_, init) => {
    const [, header, item] = init.body.split('\n')
    results.push([JSON.parse(header).type, JSON.parse(item)])
    return new Response('{}', {status:200})
  },
  location: {origin:'https://turbotoot.tsilva.eu', hash:'#diagnostics', href:'https://turbotoot.tsilva.eu/#diagnostics'},
  navigator: {userAgent:'Test'}, localStorage: {getItem(){}},
  document: {
    visibilityState:'visible', readyState:'complete', getElementById(){}, addEventListener(){},
    removeEventListener(){}, createElement(){return {}},
    head:{append(t){tags.push(t)}, appendChild(){}, removeChild(){}}
  },
  requestIdleCallback:fn=>setTimeout(fn,1), addEventListener(){}, removeEventListener(){},
  console:{info:x=>diagnostics.push(x),error(){},warn(){},log(){}}
}
ctx.window = ctx.self = ctx
async function check() {
  new Script(script).runInContext(createContext(ctx))
  for (let i=0; i<100 && !results.length; i++) await delay(20)
  assert.ok(results.some(([type]) => type === 'session'), 'Missing release health session')
  new Script('onerror("MockError","https://turbotoot.tsilva.eu/",1,1,new Error("MockError"))').runInContext(ctx)
  for (let i=0; i<100 && !results.some(([type])=>type==='event'); i++) await delay(20)
  assert.ok(results.some(([type,e]) => type === 'event' && !e.user && !e.request && !e.breadcrumbs &&
    e.release === 'test' && e.environment === 'production'), 'Missing sanitized browser error')
  assert.equal(tags.length, 1)
  assert.equal(ctx.dataLayer.filter(e=>e[0]==='event' && e[1]==='page_view').length,1)
  assert.ok(diagnostics.includes('Turbo Toot monitoring | Sentry HTTP 200'))
  console.log('Verified release health, error capture and one page view with fixture transports')
}
check().catch(() => { console.error('Monitoring SDK fixture failed'); process.exitCode = 1 })
