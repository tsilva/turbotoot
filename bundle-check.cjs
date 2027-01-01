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
