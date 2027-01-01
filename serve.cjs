const http=require('node:http'), fs=require('node:fs');
if(process.argv.slice(2).join(' ')!=='--port auto') throw Error('use --port auto');
const server=http.createServer((req,res)=>{
 if(req.url!=='/'){res.writeHead(404).end();return}
 res.writeHead(200,{'Content-Type':'text/html','Cache-Control':'no-store'});
 res.end(fs.readFileSync('dist/index.html'))
});
server.listen(0,'127.0.0.1',()=>console.log('http://127.0.0.1:'+server.address().port+'/'))
