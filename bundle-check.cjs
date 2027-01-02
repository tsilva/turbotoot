const assert = require('node:assert/strict')
const fs = require('node:fs')
const { Script } = require('node:vm')
const page = fs.readFileSync('dist/index.html','utf8')
assert.doesNotMatch(page, /<iframe|<script[^>]+src=|(?:href|src)="https?:|url\(https?:|FART_SAMPLES|RACE_MUSIC|SCRIPT_HERE|_BASE64/)
for (const path of ['farts.wav', 'race.mp3']) {
  assert.ok(page.includes(fs.readFileSync(path,'base64')), 'Missing ' + path)
}
assert.equal(page.match(/data:font\/woff2;base64,/g)?.length, 2)
const scripts = [...page.matchAll(/<script>([\s\S]*?)<\/script>/g)]
assert.equal(scripts.length,1)
new Script(scripts[0][1])
console.log('Verified the standalone game, both fonts and both audio tracks')

for (const html of [page, fs.readFileSync('dist/origin/index.html', 'utf8')]) {
  const match = html.match(/rel="icon"[^>]+href="data:image\/svg\+xml,([^"]+)"/)
  assert.ok(match)
  assert.match(decodeURIComponent(match[1]), /^<svg .*viewBox="0 0 64 64"/)
  assert.doesNotMatch(html, /site-analytics-preference|Allow Google Analytics|FAVICON_SVG/)
}
assert.doesNotMatch(page, /googletagmanager\.com|ingest\.de\.sentry\.io/)

// Exercise production startup with a fake DOM and a stub Sentry client.
const { buildSync } = require('esbuild')
const monitor = buildSync({
  entryPoints: ['scripts/monitor.js'], bundle: true, write: false, platform: 'node',
  external: ['@sentry/browser'],
  define: {
    PUBLIC_GA_MEASUREMENT_ID: '"G-0000000000"',
    PUBLIC_SENTRY_DSN: '"https://0000@o0.ingest.de.sentry.io/123"',
    GAME_REVISION: '"test"'
  }
}).outputFiles[0].text
function visit({origin='https://turbotoot.tsilva.eu', preference, globalPrivacyControl, doNotTrack}={}) {
  const window = {}, tags = []
  let sentry = 0, sessions = 0
  new Script(monitor).runInNewContext({
    window, location: {origin}, navigator: {globalPrivacyControl, doNotTrack},
    localStorage: {getItem: () => preference},
    document: {getElementById:id=>tags.find(tag=>tag.id===id), createElement: tag => ({tag}), head: {append: el => tags.push(el)}},
    require: () => ({
      BrowserClient: class {init(){ sentry++ }},
      browserSessionIntegration: () => {sessions++;return {}},
      getCurrentScope: () => ({setClient(){}}), globalHandlersIntegration: () => ({})
    })
  })
  return {tags, sentry, sessions, events:window.dataLayer?.filter(e=>e[0]==="event"), consent: window.dataLayer?.[0][2], config: window.dataLayer?.[2][2]}
}
const defaults = visit()
assert.equal(defaults.sentry, 1)
assert.equal(defaults.tags.length, 1)
assert.match(defaults.tags[0].src, /^https:\/\/www\.googletagmanager\.com\/gtag\/js\?id=G-0000000000$/)
assert.equal(defaults.consent.analytics_storage, 'denied')
assert.equal(defaults.consent.ad_storage, 'denied')
assert.equal(defaults.config.send_page_view, false)
assert.equal(defaults.sessions, 1)
assert.equal(defaults.events.length, 1)
assert.equal(defaults.events[0][1], 'page_view')
assert.equal(defaults.events[0][2].send_to, 'G-0000000000')
assert.equal(defaults.events[0][2].page_location, 'https://turbotoot.tsilva.eu/')
assert.equal(defaults.events[0][2].page_referrer, '')
assert.equal(visit({preference:'granted'}).consent.analytics_storage, 'granted')
for (const choice of [{preference:'denied'}, {globalPrivacyControl:true}, {doNotTrack:'1'}]) {
  const result = visit(choice)
  assert.equal(result.tags.length, 0)
  assert.equal(result.sentry, 1)
}
const local = visit({origin:'http://localhost'})
assert.equal(local.tags.length + local.sentry, 0)
console.log('Verified favicon, default monitoring, privacy choices and origin isolation')
