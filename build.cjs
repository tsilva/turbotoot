const fs = require('node:fs')
const path = require('node:path')
const { createHash } = require('node:crypto')
const esbuild = require('esbuild')
const { cdn, site, immutable } = require('./delivery.cjs')
const hash = data => createHash('sha256').update(data).digest('hex')
const read = file => fs.readFileSync(file, 'utf8')
const fonts = [['lilita-one', 400], ['nunito', 900]].map(([name, weight]) => {
  const pkg = 'node_modules/@fontsource/' + name
  return { name, bytes: fs.readFileSync(pkg + '/files/' + name + '-latin-' + weight + '-normal.woff2'),
    license: read(pkg + '/LICENSE') }
})
// Inline the tiny driver icon in both builds, including offline play.
const icon = read('favicon.svg').trim().replace(/>\s+</g, '><')
const html = read('game.html').replace('FAVICON_SVG', encodeURIComponent(icon))
const monitored = process.argv.includes('--monitored')
if (monitored && !process.argv.includes('--web-only')) throw Error('Monitoring requires a web-only build')
const script = monitored ? null : esbuild.buildSync({
  entryPoints: ['game.js'], bundle: true, minify: true, write: false, legalComments: 'none'
}).outputFiles[0].text
const license = read('node_modules/three/LICENSE')
function write(file, data) {
  fs.mkdirSync(path.dirname(file), {recursive: true})
  fs.writeFileSync(file, data)
}
function offline() {
  let page = html.replace('SCRIPT_HERE', () => script.replaceAll('</script', '<\\/script'))
  page = page.replace('FART_SAMPLES', fs.readFileSync('farts.wav', 'base64'))
    .replace('RACE_MUSIC', fs.readFileSync('race.mp3', 'base64'))
  for (const font of fonts) page = page.replace(font.name + '_BASE64', font.bytes.toString('base64'))
  write('dist/index.html', page + '\n<!--\n' + [license, ...fonts.map(f=>f.license)].join('\n') + '\n-->')
}

function web(local = false) {
  const base = local ? '' : cdn
  const output = local ? 'dist/preview/' : 'dist/'
  const { GITHUB_ACTIONS, GITHUB_RUN_ID, GITHUB_RUN_ATTEMPT } = process.env
  const release = GITHUB_ACTIONS === 'true' ? 'gha-' + GITHUB_RUN_ID + '-' + GITHUB_RUN_ATTEMPT : 'local'
  if (release !== 'local' && !/^gha-[1-9]\d*-[1-9]\d*$/.test(release)) throw Error('Invalid release identity')
  const objects = []
  function publish(name, contentType, data) {
    const sha256 = hash(data)
    const key = 'site-assets/' + sha256 + '/' + name
    const url = base + '/' + key + '?v=' + sha256
    write(output + 'publication/' + key, data)
    objects.push({key, url, sha256, size: Buffer.byteLength(data), contentType, cacheControl: immutable})
    return url
  }
  const sounds = publish('farts.wav', 'audio/wav', fs.readFileSync('farts.wav'))
  const music = publish('race.mp3', 'audio/mpeg', fs.readFileSync('race.mp3'))
  const app = publish('game.js', 'text/javascript', monitored ? require('./scripts/monitor-build.cjs')(sounds, music, license) : '/*!\n' + license + '\n*/\n' +
    script.replace('FART_SAMPLES', sounds).replace('RACE_MUSIC', music))
  let css = html.match(/<style>([\s\S]*?)<\/style>/)[1]
  const preload = []
  for (const font of fonts) {
    const url = publish(font.name + '.woff2', 'font/woff2', font.bytes)
    css = css.replace('data:font/woff2;base64,' + font.name + '_BASE64', url)
    if (font.name === 'lilita-one') preload.push('<link rel="preload" href="' + url + '" as="font" type="font/woff2" crossorigin>')
  }
  const styles = publish('game.css', 'text/css',
    esbuild.transformSync(css, {loader:'css', minify:true}).code +
    fonts.map(f=>'/*!\n'+f.license+'\n*/').join('\n'))
  const manifest = JSON.stringify({objects}) + '\n'
  const digest = hash(manifest)
  const tags = [
    local ? '' : '<meta name="release-manifest" content="' + cdn + '/site-assets/' + digest + '/publication.json?v=' + digest + '">',
    '<meta name="release" content="' + release + '">',
    '<meta name="description" content="Race a fart-powered kart through loops and split tracks against five rivals. Play Classic or Knockout with touch or keyboard controls.">',
    '<link rel="canonical" href="' + site + '/">',
    local ? '' : '<link rel="preconnect" href="' + cdn + '" crossorigin>',
    '<link rel="stylesheet" href="' + styles + '" crossorigin>',
    '<script defer src="' + app + '" crossorigin fetchpriority="high"></script>',
    ...preload
  ]
  let page = html.replace(/<style>[\s\S]*?<\/style>/, () => tags.join('\n'))
    .replace('<script>SCRIPT_HERE</script>', '')
  if (!local) page = page.replace('aria-pressed="false">Classic', 'data-online="yes" aria-pressed="false">Online')
    .replace('aria-label="Race with friends" hidden', 'aria-label="Race with friends"')
  write(output + 'origin/index.html', page)
  write(output + 'origin/robots.txt', '# ' + release + '\nUser-agent: *\nAllow: /\nSitemap: ' + site + '/sitemap.xml\n')
  write(output + 'origin/sitemap.xml', '<?xml version="1.0" encoding="UTF-8"?>\n<!-- ' + release +
    ' -->\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>' + site + '/</loc></url></urlset>\n')
  // Only retire local outputs from the last build. Never prune published versions.
  const previous = output + 'publication/publication.json'
  if (fs.existsSync(previous)) {
    for (const {key, sha256} of JSON.parse(read(previous)).objects) {
      if (objects.some(o => o.key === key)) continue
      if (!/^[a-f0-9]{64}$/.test(sha256) ||
          !objects.some(o => key === 'site-assets/' + sha256 + '/' + path.basename(o.key))) continue
      const old = output + 'publication/' + key
      if (fs.existsSync(old) && hash(fs.readFileSync(old)) === sha256) {
        fs.unlinkSync(old)
        if (!fs.readdirSync(path.dirname(old)).length) fs.rmdirSync(path.dirname(old))
      }
    }
  }
  write(output + 'publication/publication.json', manifest)
  console.log('Publication SHA-256', digest)
}
if (process.argv.includes('--local')) web(true)
else {
  if (!process.argv.includes('--web-only')) offline()
  web()
}
