import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createRequire} from 'node:module'
import worker,{TurboRace} from '../dist/arena/arena.mjs'
const require=createRequire(import.meta.url)
const now=Date.now()
class Socket{
  handlers={}
  accept(){}
  addEventListener(key,fn){this.handlers[key]=fn}
  close(code){this.code=code}
  send(text){this.state=JSON.parse(text);this.receive?.(text)}
  input(data){this.handlers.message({data})}
}
const open=(race,id=0,room='')=>{
  const socket=new Socket()
  assert.ok(race.join(socket,id,room,now))
  return socket
}
assert.equal(worker.fetch(new Request('https://worker.test/ws')).status,403)
assert.equal(worker.fetch(new Request('https://worker.test/ws?room=invalid')).status,400)
const health=await worker.fetch(new Request('https://worker.test/health')).json()
assert.equal(health.revision,process.env.GITHUB_SHA||'local')
const host=new TurboRace()
const a=open(host),b=open(host),invite='d'.repeat(24),c=open(host,4,invite)
host.tick(now)
assert.equal(a.state.id,0)
assert.equal(b.state.id,1)
assert.deepEqual(a.state.grid,b.state.grid)
assert.equal(c.state.grid.filter(r=>r[1]).length,1)
assert.equal(host.races.size,2)
assert.ok(!host.join(new Socket(),3,invite,now+44000))
c.input('{"speed":9000}')
assert.equal(c.code,1008)
assert.equal(host.races.size,1)
a.input('1');b.input('9')
for(let i=1;i<=27;i++)host.tick(now+8000+i*50)
assert.deepEqual(a.state.grid,b.state.grid)
assert.ok(b.state.grid[1][3]>0&&b.state.own[8]===1&&a.state.own[8]===0)
assert.ok(a.state.grid[0][2]>0)
b.handlers.close()
host.tick(now+9500)
assert.equal(a.state.grid[1][1],0)
a.handlers.close()
assert.equal(host.races.size,0)
const six=new TurboRace()
for(let i=0;i<7;i++)open(six)
assert.equal(six.races.size,2)
six.tick(now+11000)
assert.equal(six.peers.size,0)
assert.equal(six.races.size,0)

const single=new TurboRace()
const participant=open(single)
const [race]=single.races
let flights=0,air=false,weapon=false,fired=false,firstBranch=false
for(let i=0;i<90*20&&!race.grid[0].done;i++){
  const r=race.grid[0]
  r.peer.input=1|(i===40?32:0)|(i%45===0?64:0)
  r.peer.last=now+8000+i*50
  single.tick(r.peer.last)
  if(!air&&r.air)flights++
  air=r.air
  if(r.branch===-1)firstBranch=true
  if(r.driver.status()[0])weapon=true
  if(race.shots.some(s=>s.source===r))fired=true
}
assert.ok(participant.state.grid[0][13]>40&&participant.state.grid[0][13]<90)
assert.equal(flights,9)
assert.ok(weapon&&fired&&firstBranch)
console.log('Verified shared match, steering, split routes, 9 jumps, shots, finish order, invite isolation, overflow and disconnects')

// Run the actual game entrypoint with stub rendering and an in-memory socket pair.
const src=readFileSync('check.cjs','utf8')
const check=src.slice(0,src.indexOf('let mind'))+`
function expect(ok,label){if(!ok)throw Error(label)}
expect(online,'hosted default')
start()
const client=link.ws
client.host.tick(client.now)
expect(mode==='help'&&$('info').innerHTML.includes('BOT'),'lobby')
client.host.tick(client.now+6100)
expect(mode==='count','start clock')
press('ArrowUp')
for(let i=1;i<=1800&&link;i++){
 Date.now=()=>client.now+8000+i*50
 client.socket.input(String(1|(i===46?32:0)|(i%60===0?64:0)))
 client.host.tick(client.now+8000+i*50)
 if(link)netFrame(.05)
}
expect(mode==='victory'&&finalOrder.length===6&&!link,'online finish')
menu()
$('raceType').onclick()
expect(!online&&!knockout,'offline classic')
$('raceType').onclick()
expect(!online&&knockout,'offline knockout')
$('raceType').onclick()
expect(online&&!knockout,'back to public')
start()
link.ws.onerror()
expect(!link&&online&&mode==='count'&&$('toast').textContent.includes('OFFLINE'),'public offline fallback')
menu()
start()
link.ws.host.tick(now)
link.ws.onerror()
expect(!link&&$('heading').textContent==='Race unavailable','connection recovery')
$('retry').onclick()
expect(!online&&mode==='count','offline fallback')
console.log('Verified production client lobby, controls, finish, mode switch and recovery')
`+src.slice(src.indexOf('\n`\nconst fake'))
const elements=new Map()
globalThis.location={origin:'https://turbotoot.tsilva.eu',hash:''}
globalThis.WebSocket=class{
  constructor(url,protocol){
    assert.equal(protocol,'toot1-0')
    this.host=new TurboRace();this.now=now
    this.socket=open(this.host)
    this.socket.receive=data=>this.onmessage({data})
  }
  close(){this.socket.handlers.close()}
}
const code=check.replace('getElementById:()=>({hidden:true','getElementById:id=>elements.get(id)||elements.set(id,{hidden:true')
 .replace('getContext:()=>fake}),addEventListener','getContext:()=>fake}).get(id),addEventListener')
eval(code)
