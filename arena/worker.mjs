// Race state lives in one matchmaker. No client can send a position, time, hit or result.
const {PI,sin,cos,min,max,abs}=Math, TAU=2*PI
const clamp=(n,a,b)=>max(a,min(b,n)), mod=(n,d)=>(n%d+d)%d
const sound=()=>{},scatter=()=>{},at=()=>{},vec=()=>{},toot=()=>{},chirp=()=>{},touchUI=()=>false
const gear={plunger:{name:'Plunger',count:1},fizz:{name:'Fizz blast',count:3},crown:{name:'Invincible',count:1}}
const pickupColors={},powers={...gear,shield:true,zap:true}
// COURSE RULES
const finish=length*laps
const round=n=>Math.round(n*100)/100
function seat(player,grid,shots,course){
  const jumps=courseJumps(course)
  const racers=[player,...grid.filter(r=>r!==player)],keys=new Set(),items=[]
  const bonus=jumps.map((d,i)=>({d:d+65,x:[-2.95,2.95,0][i],last:-1}))
  function prizeRow(d,lanes,b=1){
    const row={last:-1}
    lanes.forEach((kind,i)=>{if(kind)items.push({row,d,x:pickupLane(course,d,i),b,kind,m:{},last:-1})})
  }
  let mode='racing',elapsed=0,shield=0,invincible=0,flash=0,holdLock=0,boost=0,safe=0,stun=0,lastPulse=0,
      sayTime=0,thrustTime=0,steer=0,gas=1,slide=0,held='',ammo=0,cooldown=0,serial=0,message='',lastItem=-1
  const autoDrive=false,$=()=>({})
  function notify(s){message=s;serial++}
  function lightning(){
    const ahead=grid.filter(r=>!r.done&&r.d>player.d)
    if(!ahead.length){shield=max(shield,1.8);notify('SHOCK GUARD!');return}
    for(const r of ahead)r.driver.hit('zap')
    notify('STINK SHOCK!')
  }
  // DRIVER RULES
  function fire(){
    if(!held||cooldown>0||stun>0)return
    if(held==='crown'){
      invincible=crownSeconds;notify('INVINCIBLE!')
    }else{
      const dest=chooseTarget()
      if(!dest){notify('NO RIVAL IN RANGE');return}
      const flight=clamp(abs(dest.d-player.d)/83+.255,.55,1.33)
      shots.push({dest,kind:held,source:player,d:player.d,x:player.x,y:player.y+1.5,b:player.branch,
        aim:dest.x,dir:Math.sign(dest.d-player.d)||1,flight,t:0})
      notify(dest.d<player.d?'REAR SHOT!':'LOCKED ON!')
    }
    if(--ammo===0){held=spare;spare='';ammo=held?gear[held].count:0}
    cooldown=.24
  }
  function hit(kind){
    if(shield>0||invincible>0||safe>0||player.done)return false
    stun=kind==='plunger'?.59:kind==='bump'?.12:.35
    safe=kind==='bump'?.55:1.15
    player.speed*=kind==='plunger'?.55:kind==='bump'?.85:.7
    player.zap=stun;notify(kind==='zap'?'ZAPPED!':kind==='bump'?'BUMP!':'SPLAT!')
    return true
  }
  function step(input,dt){
    keys.clear()
    if(input&1)keys.add('ArrowUp')
    if(input&2)keys.add('ArrowDown')
    if(input&4)keys.add('ArrowLeft')
    if(input&8)keys.add('ArrowRight')
    if(input&16)keys.add('KeyC')
    if(input&32)triggerBoost()
    if(input&64)fire()
    if(input&128)stuntPress()
    invincible=max(0,invincible-dt);cooldown-=dt;player.zap=max(0,player.zap-dt)
    drive(dt)
    player.drift=slide
    player.armored=boost>0||shield>0||invincible>0
    const index=items.findIndex(it=>it.last>=0&&abs(player.d-it.d-it.last*length)<4)
    if(index>=0)lastItem=index
  }
  function status(){
    return [held,spare,ammo,round(gas),round(max(0,boost)),round(max(0,shield)),round(invincible),round(max(0,stun)),
      round(steer),round(slide),driftDir,round(charge),round(hop),trick,round(trickTime),round(draft),round(lean),rail,
      serial,message,lastItem,lastItem<0?-1:items[lastItem].last]
  }
  function takeOver(){
    shield=max(shield,3);stun=player.zap=0;player.armored=true
    notify('JOINED • SHIELD 3s')
  }
  return {step,hit,status,notify,takeOver}
}

function bot(r,t){
  const s=mod(r.d,length)
  let target=sin(r.id*3.1+r.d*.017)*4.3
  for(const f of forks)if(f-s>0&&f-s<96)target=(r.id+Math.floor(r.d/length))%2?4:-4
  const dx=target-r.x-r.drift*.15
  const periodic=Math.floor(t*4+r.id*7)
  return 1|(dx>1?8:dx<-1?4:0)|(periodic%61===0?32:0)|(periodic%17===0?64:0)
}
function createRace(code,now,rolling,roundId=0){
  const course=roundId%courses.length
  const grid=Array.from({length:6},(_,id)=>({id,d:-19+Math.floor(id/2)*7+id%2*.85,x:id%2?-2.8:2.8,
    branch:1,speed:0,zap:0,drift:0,done:0}))
  const shots=[]
  for(const r of grid){resetAir(r);r.driver=seat(r,grid,shots,course)}
  const race={code,grid,shots,roundId,course,rolling,start:now+(roundId?0:code?45000:rolling?0:8000),time:0,end:150,reset:0}
  return race
}
function advance(race,dt){
  const {grid,shots}=race
  race.time+=dt
  for(const r of grid){
    if(r.done)continue
    const prev=r.d
    r.driver.step(r.peer?r.peer.input:bot(r,race.time),dt)
    if(r.peer)r.peer.input&=31
    if(r.d>=finish){
      r.finishedHuman=!!r.peer
      r.done=race.time-dt*(r.d-finish)/(r.d-prev)
      race.end=min(race.end,race.time+(race.rolling?18:35))
    }
  }
  for(const a of grid)for(const b of grid){
    if(a.id>=b.id||a.done||b.done||!sameRoute(a,b)||abs(a.d-b.d)>3.2||abs(a.y-b.y)>2.35||abs(a.x-b.x)>2.55)continue
    const side=a.x>b.x?1:-1
    a.x=clamp(a.x+side*.24,-8,8);b.x=clamp(b.x-side*.24,-8,8)
    if(!a.armored&&(b.armored||b.d<a.d))a.driver.hit('bump')
    if(!b.armored&&(a.armored||a.d<b.d))b.driver.hit('bump')
  }
  for(let i=shots.length-1;i>=0;i--){
    const s=shots[i],r=s.dest,v=min(1,dt/(s.flight-s.t))
    s.t+=dt;s.d+=(r.d-s.d)*v+dt*r.speed*(1-v)
    if(s.t<s.flight-.36)s.aim=r.x
    s.x+=(s.aim-s.x)*v;s.y+=(r.y+1.5-s.y)*v;s.b=r.branch
    if(s.t<s.flight&&!r.done)continue
    shots.splice(i,1)
    if(r.done||abs(r.x-s.aim)>2.6){r.driver.notify('DODGED!');continue}
    s.source.driver.notify(r.driver.hit(s.kind)?'DIRECT HIT!':'BLOCKED!')
  }
}
function snapshot(race,now){
  const {grid,shots,start,time,end}=race
  return {t:time||min(0,(now-start)/1000),over:!!race.reset||time>=end,
    round:race.roundId,course:race.course,next:race.reset?Math.ceil((race.reset-now)/1000):0,
    remaining:Math.ceil(max(0,end-time)),
    grid:grid.map(r=>[r.id,Number(!!r.peer||!!r.finishedHuman),round(r.d),round(r.x),round(r.speed),r.branch,round(r.y),round(r.open),
      round(r.tilt),round(r.land),Number(r.air),round(r.drift),round(r.zap),r.done]),
    shots:shots.map(s=>[s.kind,s.dest.id,round(s.d),round(s.x),round(s.y),s.b,s.dir,round(s.t/s.flight)])}
}

const origin='https://turbotoot.tsilva.eu'
const protocol=/^toot([12])-([0-5])(?:-([a-f0-9]{24}))?$/
const reject=(status=403)=>new Response(null,{status,headers:{'Cache-Control':'no-store'}})
export default {
  fetch(req,env){
    const url=new URL(req.url)
    if(req.method!=='GET'||url.search)return reject(400)
    if(url.pathname==='/health')return Response.json({ok:true,revision:REVISION},{headers:{'Cache-Control':'no-store'}})
    if(url.pathname!=='/ws'||req.headers.get('Origin')!==origin||
      req.headers.get('Upgrade')?.toLowerCase()!=='websocket'||
      !protocol.test(req.headers.get('Sec-WebSocket-Protocol')))return reject()
    return env.ROOM.get(env.ROOM.idFromName('matchmaker')).fetch(req)
  }
}
export class TurboRace {
  constructor(){
    this.races=new Set()
    this.peers=new Set()
    this.timer=null
  }
  fetch(req){
    const proto=req.headers.get('Sec-WebSocket-Protocol')
    const [,version,kart,code='']=proto.match(protocol)
    const now=Date.now()
    const pair=new WebSocketPair()
    if(!this.join(pair[1],Number(kart),code,now,version==='2'))return reject(409)
    if(!this.timer)this.timer=setInterval(()=>this.tick(Date.now()),50)
    return new Response(null,{status:101,webSocket:pair[0],headers:{'Sec-WebSocket-Protocol':proto}})
  }
  restart(race){
    const fresh=createRace(race.code,race.reset,true,race.roundId+1)
    for(const old of race.grid){
      const p=old.peer
      if(!p)continue
      p.kart=fresh.grid[old.id];p.kart.peer=p
      p.input&=31;p.late=false;p.waiting=false
    }
    Object.assign(race,fresh)
  }
  join(ws,id,code,now,rolling=true){
    if(this.peers.size>=48)return false
    // Reserve synchronously. A running public room beats another empty grid.
    let race,busiest=-1
    for(const r of this.races){
      if(r.code!==code||r.rolling!==rolling)continue
      if(r.reset&&now>=r.reset)this.restart(r)
      const count=r.grid.filter(k=>k.peer).length
      if(count===6||(!rolling&&now>=r.start-2250)){
        if(code)return false
        continue
      }
      if(count>busiest){race=r;busiest=count}
    }
    if(!race){
      if(this.races.size>=12)return false
      race=createRace(code,now,rolling);this.races.add(race)
    }
    const free=race.grid.filter(r=>!r.peer)
    const kart=free.find(r=>r.id===id&&!r.done)||free.find(r=>!r.done)||free[0]
    const late=rolling&&now>race.start
    const waiting=rolling&&!!(race.reset||kart.done)
    const peer={ws,race,kart,input:0,last:now,window:now,events:0,late,waiting}
    if(late&&!waiting)kart.driver.takeOver()
    if(code&&now<race.start&&race.grid.some(r=>r.peer))race.start=min(race.start,now+12000)
    ws.accept()
    this.peers.add(peer);kart.peer=peer
    ws.addEventListener('message',e=>{
      const t=Date.now()
      if(t-peer.window>=1000){peer.window=t;peer.events=0}
      if(++peer.events>30||typeof e.data!=='string'||!/^\d{1,3}$/.test(e.data)||Number(e.data)>255){
        this.leave(peer,1008);return
      }
      peer.last=t
      peer.input=(peer.input&224)|Number(e.data)
    })
    for(const name of ['close','error'])ws.addEventListener(name,()=>this.leave(peer))
    return true
  }
  leave(peer,code=1000){
    if(!this.peers.delete(peer))return
    peer.kart.peer=null
    if(!peer.race.grid.some(r=>r.peer))this.races.delete(peer.race)
    try{peer.ws.close(code,'')}catch{}
    if(!this.peers.size){clearInterval(this.timer);this.timer=null}
  }
  tick(now){
    for(const p of this.peers)if(now-p.last>10000)this.leave(p,1001)
    for(const race of this.races){
      if(race.reset&&now>=race.reset)this.restart(race)
      if(race.reset&&now-race.sent<200)continue
      if(now<race.start-2250&&now-(race.sent||0)<500)continue
      race.sent=now
      // Catch up after scheduling jitter, with a bound on work per tick.
      const target=(now-race.start)/1000
      for(let n=0;!race.reset&&n<12&&race.time+1/60<=target;n++){
        advance(race,1/60)
        if(race.rolling&&(race.time>=race.end||race.grid.every(r=>r.done)))race.reset=now+5000
      }
      const state=snapshot(race,now)
      for(const r of race.grid){
        const p=r.peer
        if(!p)continue
        try{p.ws.send(JSON.stringify({...state,id:r.id,late:p.late,waiting:p.waiting,own:r.driver.status()}))}
        catch{this.leave(p);continue}
        if(!race.rolling&&(state.over||r.done))this.leave(p)
      }
    }
  }
}
