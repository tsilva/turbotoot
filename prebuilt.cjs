const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { cdn, revalidate } = require('./delivery.cjs')

// Only copy checked files into fresh destinations. Keep the two upload trees separate.
function pack(output, publication) {
  require('./web-check.cjs')
  const config = {
    version: 3,
    routes: [
      { src: '^/$', dest: '/index.html', headers: {
        'Cache-Control': revalidate, Link: '<' + cdn + '>; rel=preconnect; crossorigin'
      } },
      { src: '^/(index\\.html|robots\\.txt|sitemap\\.xml)$', headers: { 'Cache-Control': revalidate }, continue: true },
      { handle: 'filesystem' }
    ]
  }
  fs.mkdirSync(output)
  fs.mkdirSync(publication)
  fs.mkdirSync(path.join(output, 'static'))
  fs.writeFileSync(path.join(output, 'config.json'), JSON.stringify(config) + '\n', {flag:'wx'})
  for (const name of ['index.html','robots.txt','sitemap.xml']) {
    fs.copyFileSync('dist/origin/' + name, path.join(output, 'static', name), fs.constants.COPYFILE_EXCL)
  }
  const manifest = fs.readFileSync('dist/publication/publication.json')
  for (const {key} of JSON.parse(manifest).objects) {
    const target = path.join(publication, key)
    fs.mkdirSync(path.dirname(target), {recursive:true})
    fs.copyFileSync('dist/publication/' + key, target, fs.constants.COPYFILE_EXCL)
  }
  fs.writeFileSync(path.join(publication,'publication.json'), manifest, {flag:'wx'})
}

if (require.main === module) {
  const { GITHUB_ACTIONS, GITHUB_REPOSITORY, GITHUB_REPOSITORY_ID, RUNNER_TEMP } = process.env
  assert.equal(GITHUB_ACTIONS, 'true')
  assert.equal(GITHUB_REPOSITORY, 'tsilva/turbotoot')
  assert.equal(GITHUB_REPOSITORY_ID, '1520966559')
  assert.ok(path.isAbsolute(RUNNER_TEMP))
  pack('.vercel/output', path.join(RUNNER_TEMP, 'turbotoot-release-assets'))
}
module.exports = pack
