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
const open=(race,id=0,room='',when=now,rolling=true)=>{
  const socket=new Socket()
  assert.ok(race.join(socket,id,room,when,rolling))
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
assert.equal(a.state.t,0)
assert.equal(c.state.t,-45)
const friend=open(host,3,invite,now+3000)
assert.equal(host.races.size,2)
assert.equal([...host.races][1].start,now+15000)
friend.handlers.close()
c.input('{"speed":9000}')
assert.equal(c.code,1008)
assert.equal(host.races.size,1)
a.input('1');b.input('9')
for(let i=1;i<=27;i++)host.tick(now+i*50)
assert.deepEqual(a.state.grid,b.state.grid)
assert.ok(b.state.grid[1][3]>0&&b.state.own[8]===1&&a.state.own[8]===0)
assert.ok(a.state.grid[0][2]>0)
b.handlers.close()
host.tick(now+1500)
assert.equal(a.state.grid[1][1],0)
// A late driver inherits a moving kart, including its route, with a temporary shield.
const [first]=host.races
const moving=first.grid[1],before=[moving.d,moving.speed,moving.branch]
const late=open(host,1,'',now+1500)
host.tick(now+1500)
assert.deepEqual([moving.d,moving.speed,moving.branch],before)
assert.ok(late.state.late&&late.state.own[5]===3&&moving.speed>0)
assert.equal(moving.driver.hit('zap'),false)
for(let i=1;i<=61;i++)host.tick(now+1500+i*50)
assert.equal(late.state.own[5],0)
late.handlers.close()
a.handlers.close()
assert.equal(host.races.size,0)
const six=new TurboRace()
for(let i=0;i<7;i++)open(six)
assert.equal(six.races.size,2)
six.tick(now+11000)
assert.equal(six.peers.size,0)
assert.equal(six.races.size,0)

const busy=new TurboRace(),crowd=Array.from({length:10},()=>open(busy))
crowd.slice(0,3).forEach(s=>s.handlers.close())
open(busy)
assert.deepEqual([...busy.races].map(r=>r.grid.filter(k=>k.peer).length),[3,5])
const legacy=open(busy,0,'',now,false)
busy.tick(now)
assert.equal(legacy.state.t,-8)
assert.equal(busy.races.size,3)
const single=new TurboRace()
const participant=open(single)
const [race]=single.races
let flights=0,air=false,weapon=false,fired=false,firstBranch=false
for(let i=0;i<90*20&&!race.grid[0].done;i++){
  const r=race.grid[0]
  r.peer.input=1|(i===40?32:0)|(i%45===0?64:0)
  r.peer.last=now+i*50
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

assert.equal(single.peers.size,1)
const ended=participant.state.t
let stamp=now+Math.ceil(ended*20)*50
while(!participant.state.over&&stamp<now+150000){
 stamp+=50;race.grid[0].peer.last=stamp;single.tick(stamp)
}
assert.equal(participant.state.next,5)
const guest=open(single,3,'',stamp+100)
single.tick(stamp+300)
assert.ok(guest.state.waiting)
single.tick(stamp+4999)
assert.equal(guest.state.next,1)
single.tick(stamp+5000)
assert.equal(guest.state.round,1)
assert.ok(!guest.state.late&&!guest.state.waiting&&!guest.state.over)
assert.equal(guest.state.course,1)
assert.ok(guest.state.grid.every(k=>k[2]<0&&!k[13]))
assert.deepEqual(guest.state.grid,participant.state.grid)
assert.equal(single.peers.size,2)
for(const index of [2,0]){
 race.end=.1
 stamp+=5150
 for(const peer of single.peers)peer.last=stamp
 single.tick(stamp);single.tick(stamp+5000)
 assert.equal(guest.state.course,index)
}
console.log('Verified busiest room, late takeover, protection, intermission admission and rotation')

// Run the actual game entrypoint with stub rendering and an in-memory socket pair.
const src=readFileSync('check.cjs','utf8')
const check=src.slice(0,src.indexOf('let mind'))+`
function expect(ok,label){if(!ok)throw Error(label)}
expect(online,'hosted default')
start()
const client=link.ws
client.host.tick(client.now)
expect(mode==='racing'&&link.state.round===0,'instant start')
// Render the same constant-speed trajectory with bursty 20 Hz delivery.
// Compare displayed distance per frame to a perfectly even drive.
const initialRoom=link
for(const fps of [60,120]){
 const sample=t=>({...initialRoom.state,t,grid:initialRoom.state.grid.map(row=>{
  const out=row.slice()
  out[2]=80*t;out[4]=80;return out
 })})
 link={}
 function receive(t){const packet=sample(t);bufferState(link,packet);link.state=packet}
 receive(0);netFrame(0,true)
 let packet=1,worst=0,oldWorst=0,oldD=0,last=0
 const delays=[0,.014,.003,.035,.008,.021,.005,.028]
 for(let frame=1;frame<fps*4;frame++){
  const now=frame/fps
  while(packet*.05+delays[packet%delays.length]<=now){
   last=packet*.05+delays[packet%delays.length];receive(packet++*.05)
  }
  const before=player.d,oldBefore=oldD
  oldD+=(link.state.t*80+80*(now-last)-oldD)*(1-Math.exp(-24/fps))
  netFrame(1/fps)
  if(now<.3)continue
  worst=Math.max(worst,Math.abs((player.d-before)*fps/80-1))
  oldWorst=Math.max(oldWorst,Math.abs((oldD-oldBefore)*fps/80-1))
  expect(player.d>=before&&Math.abs(now-elapsed)<.12,'bounded forward motion')
 }
 console.log(fps+' Hz worst speed error, previous and current (%)',Math.round(oldWorst*1000)/10,Math.round(worst*1000)/10)
 expect(worst<.055&&link.frames.length<=9,'steady camera at speed')
 for(let i=0;i<fps;i++)netFrame(1/fps)
 expect(player.d<=link.state.t*80+4.41,'cap prediction on packet loss')
 receive(5);netFrame(1/fps)
 expect(player.d===400,'resume after a long stall')
}
link=initialRoom;netFrame(0,true)
press('ArrowUp')
for(let i=1;i<=2200&&link.state.round===0;i++){
 Date.now=()=>client.now+i*50
 client.socket.input(String(1|(i===46?32:0)|(i%60===0?64:0)))
 client.host.tick(client.now+i*50)
 if(mode==='finished')expect(finalOrder.length===6&&$('primary').hidden,'standings without rematch')
 else netFrame(.05)
}
expect(mode==='racing'&&link.ws===client&&course===1,'continuous race')
expect(finalOrder.length===0&&$('dialog').hidden,'fresh start')
expect(jumps[0]===42&&ramps.children.length===2,'second course')
for(const next of [2,0,1,2,0]){
 chooseCourse(next)
 expect(terrain.children.length===3&&ramps.children.filter(g=>g.visible).length===1,'course meshes')
 expect(items.every(it=>jumps.every(d=>it.d<d-12||it.d>d+182)),'clear landings')
}
expect(ramps.children.length===3,'reuse ramps')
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
console.log('Verified production client rotation, controls, finish, mode switch and recovery')
`+src.slice(src.indexOf('\n`\nconst fake'))
const elements=new Map()
globalThis.location={origin:'https://turbotoot.tsilva.eu',hash:''}
globalThis.WebSocket=class{
  constructor(url,protocol){
    assert.equal(protocol,'toot2-0')
    this.host=new TurboRace();this.now=now
    this.socket=open(this.host)
    this.socket.receive=data=>this.onmessage({data})
  }
  close(){this.socket.handlers.close()}
}
const code=check.replace('getElementById:()=>({hidden:true','getElementById:id=>elements.get(id)||elements.set(id,{hidden:true')
 .replace('getContext:()=>fake}),addEventListener','getContext:()=>fake}).get(id),addEventListener')
eval(code)
