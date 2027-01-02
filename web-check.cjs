const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { createHash } = require('node:crypto')
const { gzipSync } = require('node:zlib')
const { site, cdn, immutable, revalidate } = require('./delivery.cjs')
const config = require('./vercel.json')
const hash = data => createHash('sha256').update(data).digest('hex')
const read = file => {
  const full = path.resolve('dist', file)
  assert.equal(fs.realpathSync(full), full)
  assert.ok(fs.lstatSync(full).isFile())
  return fs.readFileSync(full)
}
const manifest = read('publication/publication.json')
const { objects } = JSON.parse(manifest)
const expected = {
  'game.js':'text/javascript', 'game.css':'text/css',
  'nunito.woff2':'font/woff2', 'lilita-one.woff2':'font/woff2',
  'race.mp3':'audio/mpeg', 'farts.wav':'audio/wav'
}
const count = Object.keys(expected).length
const assets = new Map()
const page = read('origin/index.html').toString()
const { GITHUB_ACTIONS, GITHUB_RUN_ID, GITHUB_RUN_ATTEMPT } = process.env
const release = GITHUB_ACTIONS === 'true' ? 'gha-' + GITHUB_RUN_ID + '-' + GITHUB_RUN_ATTEMPT : 'local'
assert.equal(config.git.deploymentEnabled, false)
assert.equal(config.outputDirectory, 'dist/origin')
assert.deepEqual(fs.readdirSync(config.outputDirectory).sort(), ['index.html','robots.txt','sitemap.xml'])
for (const rule of config.headers) {
  assert.equal(rule.headers.find(h => h.key === 'Cache-Control').value, revalidate)
}
assert.equal(config.headers.find(h => h.source === '/').headers.find(h => h.key === 'Link').value,
  '<' + cdn + '>; rel=preconnect; crossorigin')
assert.ok(page.includes('<meta name="release" content="' + release + '">'))
const digest = hash(manifest)
assert.ok(page.includes('<meta name="release-manifest" content="' + cdn + '/site-assets/' + digest + '/publication.json?v=' + digest + '">'))
assert.ok(page.includes('<link rel="preconnect" href="' + cdn + '" crossorigin>'))
assert.ok(read('origin/robots.txt').includes(site + '/sitemap.xml'))
assert.ok(read('origin/sitemap.xml').includes('<loc>' + site + '/</loc>'))
assert.doesNotMatch(page, /base64,|<style>|SCRIPT_HERE|\.mp3|\.wav|_BASE64/)
assert.equal(immutable, 'public, max-age=31536000, immutable')
assert.equal(objects.length, count)
let startup = gzipSync(page).length
for (const item of objects) {
  const name = item.key.split('/').pop()
  assert.ok(Object.hasOwn(expected, name) && !assets.has(name))
  assert.match(item.sha256, /^[a-f0-9]{64}$/)
  assert.equal(item.key, 'site-assets/' + item.sha256 + '/' + name)
  assert.equal(item.url, cdn + '/' + item.key + '?v=' + item.sha256)
  assert.equal(item.cacheControl, immutable)
  assert.equal(item.contentType, expected[name])
  const data = read('publication/' + item.key)
  assert.ok(data.length > 0)
  assert.equal(item.size, data.length)
  assert.equal(item.sha256, hash(data))
  assets.set(name, { ...item, data })
  if (!item.contentType.startsWith('audio/')) {
    startup += item.contentType.startsWith('text/') ? gzipSync(data).length : data.length
  }
}
const files = fs.readdirSync('dist/publication', { recursive:true, withFileTypes:true })
assert.equal(files.filter(e => !e.isDirectory()).length, count + 1, 'Unlisted publication file')
const app = assets.get('game.js')
const css = assets.get('game.css')
assert.ok(page.includes('<script defer src="' + app.url + '" crossorigin'))
assert.ok(page.includes('<link rel="stylesheet" href="' + css.url + '" crossorigin'))
for (const font of ['nunito.woff2','lilita-one.woff2']) {
  const { url } = assets.get(font)
  assert.equal(page.includes('href="' + url + '" as="font" type="font/woff2" crossorigin'), font === 'lilita-one.woff2')
  assert.ok(css.data.includes(url))
}
for (const name of ['race.mp3','farts.wav']) {
  const { url, data } = assets.get(name)
  assert.ok(app.data.includes(url))
  assert.ok(!app.data.includes(data.toString('base64')))
  assert.ok(data.equals(fs.readFileSync(name)))
}
assert.ok(startup < 230000, 'Menu exceeds the 230,000-byte compressed transfer budget')

// Check the publisher's evidence against this exact file, including its trailing newline.
function verifyReceipt(result) {
  assert.equal(result?.mode, 'full')
  assert.equal(result.manifestSha256, hash(manifest))
  assert.equal(result.assets, count)
  assert.equal(result.publicChecks, count)
  for (const n of [result.uploaded, result.reused]) assert.ok(Number.isSafeInteger(n) && n >= 0)
  assert.equal(result.uploaded + result.reused, count)
}
if (process.argv.includes('--receipt')) {
  verifyReceipt(JSON.parse(fs.readFileSync(0,'utf8')))
  console.log('Verified supplied publication receipt')
} else {
  const fixture = { mode:'full', manifestSha256:hash(manifest), assets:count, publicChecks:count, uploaded:1, reused:count-1 }
  verifyReceipt(fixture)
  for (const invalid of [null, {mode:'storage'}, {manifestSha256:'0'.repeat(64)}, {publicChecks:count-1},
    {uploaded:0}, {uploaded:-1, reused:count+1}]) {
    assert.throws(() => verifyReceipt(invalid && {...fixture, ...invalid}), assert.AssertionError)
  }
}
console.log('Verified web package and menu budget (' + startup + ' bytes with gzip)')
