const http = require('node:http')
const fs = require('node:fs')
const { gzipSync } = require('node:zlib')
const { revalidate } = require('./delivery.cjs')
if (process.argv.slice(2).join(' ') !== '--port auto') throw Error('use --port auto')
const routes = new Map()
const base = 'dist/preview/'
const trace = process.env.TRACE_ASSETS === '1'
function add(url, file, type, cache) {
  const data = fs.readFileSync(base + file)
  routes.set(url, {type, cache, data, gzip: type.startsWith('text/') ? gzipSync(data) : null})
}
for (const item of require('./dist/preview/publication/publication.json').objects) {
  add(item.url, 'publication/' + item.key, item.contentType, item.cacheControl)
}
add('/', 'origin/index.html', 'text/html; charset=utf-8', revalidate)
add('/robots.txt', 'origin/robots.txt', 'text/plain', revalidate)
add('/sitemap.xml', 'origin/sitemap.xml', 'application/xml', revalidate)
const server = http.createServer((req,res)=>{
  const item = routes.get(req.url)
  if (!item || !['GET','HEAD'].includes(req.method)) {
    res.writeHead(404, {'Cache-Control':'no-store'}).end()
    return
  }
  const compress = item.gzip && /\bgzip\b/.test(req.headers['accept-encoding'] || '')
  const data = compress ? item.gzip : item.data
  if (trace) console.log(req.method, req.url.split('?')[0].split('/').pop() || 'index.html', data.length)
  res.writeHead(200, {
    'Content-Type':item.type, 'Cache-Control':item.cache, 'Content-Length':data.length,
    Vary:'Accept-Encoding', ...(compress ? {'Content-Encoding':'gzip'} : {})
  })
  res.end(data)
})
server.listen(0,'127.0.0.1',()=>console.log('http://127.0.0.1:'+server.address().port+'/'))
