const assert = require('node:assert/strict')
const fs = require('node:fs')
const pack = require('./prebuilt.cjs')
const { cdn, revalidate } = require('./delivery.cjs')
const temp = fs.mkdtempSync('dist/test-prebuilt-')
const output = temp + '/output'
const publication = temp + '/turbotoot-release-assets'
try {
  pack(output, publication)
  const config = JSON.parse(fs.readFileSync(output + '/config.json'))
  assert.equal(config.version, 3)
  assert.deepEqual(fs.readdirSync(output).sort(), ['config.json','static'])
  assert.deepEqual(fs.readdirSync(output + '/static').sort(), ['index.html','robots.txt','sitemap.xml'])
  for (const url of ['/','/index.html','/robots.txt','/sitemap.xml']) {
    const rule = config.routes.find(r => r.src && new RegExp(r.src).test(url))
    assert.equal(rule.headers['Cache-Control'], revalidate)
    if (url === '/') {
      assert.equal(rule.dest, '/index.html')
      assert.equal(rule.headers.Link, '<' + cdn + '>; rel=preconnect; crossorigin')
    }
    const file = rule.dest || url
    assert.deepEqual(fs.readFileSync(output + '/static' + file), fs.readFileSync('dist/origin' + file))
  }
  const manifest = fs.readFileSync(publication + '/publication.json')
  assert.deepEqual(manifest, fs.readFileSync('dist/publication/publication.json'))
  for (const {key} of JSON.parse(manifest).objects) {
    assert.deepEqual(fs.readFileSync(publication + '/' + key), fs.readFileSync('dist/publication/' + key))
  }
  assert.throws(() => pack(output, publication), { code: 'EEXIST' })
  assert.throws(() => pack(temp + '/new', publication), { code: 'EEXIST' })
  console.log('Verified prebuilt origin, separate publication and fresh destinations')
} finally {
  fs.rmSync(temp, {recursive:true})
}
