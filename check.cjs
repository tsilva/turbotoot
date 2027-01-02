const fs=require('fs')
let src=fs.readFileSync('game.js','utf8')
src=src.slice(0,src.indexOf('const preparation=buildGame()')).replace(/renderer=new T.WebGLRenderer.*\n/,'renderer={setPixelRatio(){},setSize(){}}\n').replace('requestAnimationFrame(frame)','').trimEnd().slice(0,-1)
src+=`
let mind=999,where;
for(let d=0;d<length;d++){
 let point=at(d)
 for(let m of backdrop.children){
 let ar=m.geometry.attributes.position
 for(let k=0;k<ar.count;k+=9){
 let x=ar.getX(k),z=ar.getZ(k),y=ar.getY(k)
 if(y>=0&&y<6){
 let ds=Math.hypot(x-point.x,z-point.z)
 if(ds<mind){mind=ds;where=[x,z,d]}
 }
 }
 }
}
console.log('track',length,'nearest hill to track center',mind,where)
for(let strategy of ['idle','forward','steer','boost']){
 start();let oldLapT=0,spins=0,crashes=0,prevstun=0,prevsafe=0
 if(strategy!=='idle')keys.add('ArrowUp')
 for(let j=0;j<90*185;j++){
 if(strategy==='steer'||strategy==='boost'){
 let target=2*Math.sin(player.d*.013)
 for(const it of items){
 const gap=mod(it.d-player.d,length)
 if(gap>35)continue
 if(it.kind==='bean'&&strategy==='boost'&&gas<.95)target=it.x
 if(it.kind==='slick'&&Math.abs(it.x-target)<2.6)target=it.x>0?-2:3.85
 }
 let dx=target-player.x-slide*.17
 keys.delete('ArrowLeft');keys.delete('ArrowRight')
 if(Math.abs(dx)>.48)keys.add(dx>0?'ArrowRight':'ArrowLeft')
 if(strategy==='boost'&&gas>=.999)triggerBoost()
 }
 sim(1/90)
 if(stun>prevstun)spins++
 if(safe>prevsafe)crashes++
 prevstun=stun;prevsafe=safe
 if(lap()!==oldLapT){oldLapT=lap();console.log(strategy,lap(),format(elapsed),rank())}
 if(mode==='victory'||strategy==='idle'&&elapsed>2)break
 }
 console.log(strategy,mode,rank(),format(elapsed),spins,crashes)
}
`
const fake=new Proxy(function(){return fake},{get:(t,p)=>p==='then'?undefined:p in t?t[p]:fake})
Object.assign(global,{matchMedia:()=>({matches:false}),document:{createElement:()=>({getContext:()=>fake}),fonts:{load:()=>new Promise(()=>{}),ready:new Promise(()=>{})},getElementById:()=>({hidden:true,classList:fake,style:{setProperty(){}},dataset:{},setAttribute(){},getContext:()=>fake}),addEventListener(){},querySelectorAll:()=>[]},Path2D:class{constructor(){return fake}},innerWidth:1000,innerHeight:900,devicePixelRatio:1,onresize:null,onblur:null,onkeydown:null,onkeyup:null})
src+='\n}\nfor(const part of buildGame()){}'
eval(require('esbuild').buildSync({stdin:{contents:src,resolveDir:process.cwd()},bundle:true,platform:'node',write:false}).outputFiles[0].text)
