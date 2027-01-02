import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {createInterface} from 'node:readline'
import {mkdtempSync,rmSync} from 'node:fs'
import {setTimeout as delay} from 'node:timers/promises'

const store=mkdtempSync('dist/arena/storage-')
const runtime=spawn(process.env.WORKERD||'workerd',['serve','arena/local.capnp','--control-fd=3','--directory-path=storage='+process.cwd()+'/'+store],
  {stdio:['ignore','ignore','inherit','pipe']})
const clients=[]
async function until(predicate,ms){
  const limit=Date.now()+ms
  while(!predicate()){
    assert.ok(Date.now()<limit,'Timed out waiting for the arena state')
    await delay(30)
  }
}
const done=once(runtime,'exit')
const stop=()=>runtime.kill('SIGTERM')
process.once('exit',stop)
try{
  const log=createInterface({input:runtime.stdio[3]})
  const [line]=await Promise.race([once(log,'line',{signal:AbortSignal.timeout(10000)}),
    done.then(()=>{throw Error('Local runtime failed to listen')})])
  const {port}=JSON.parse(line)
  assert.ok(Number.isInteger(port)&&port>0)
  async function connect(){
    const socket=new WebSocket('ws://127.0.0.1:'+port+'/ws','toot1-3')
    clients.push(socket)
    socket.onmessage=e=>{socket.frame=JSON.parse(e.data)}
    await once(socket,'open',{signal:AbortSignal.timeout(4000)})
    return socket
  }
  const a=await connect(),b=await connect()
  await until(()=>a.frame?.grid.filter(r=>r[1]).length===2&&b.frame?.grid.filter(r=>r[1]).length===2,5000)
  assert.equal(a.frame.id,3)
  assert.notEqual(a.frame.id,b.frame.id)
  assert.deepEqual(a.frame.grid,b.frame.grid)
  assert.equal(a.frame.grid.filter(r=>r[1]).length,2)
  a.send('1');b.send('0')
  await until(()=>b.frame.t>=0,10000)
  a.send('1');b.send('0')
  await until(()=>b.frame.grid[a.frame.id][2]>b.frame.grid[b.frame.id][2]+10,4000)
  assert.ok(b.frame.grid[a.frame.id][2]>b.frame.grid[b.frame.id][2]+10)
  b.close()
  await until(()=>a.frame.grid.filter(r=>r[1]).length===1,4500)
  assert.equal(a.frame.grid.filter(r=>r[1]).length,1)
  console.log('Verified two WebSockets, shared start, distinct inputs and bot takeover in workerd')
}finally{
  for(const c of clients)c.close()
  stop()
  await done.catch(()=>{})
  process.off('exit',stop)
  rmSync(store,{recursive:true})
}
