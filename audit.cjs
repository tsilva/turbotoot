const fs=require('fs')
let checker=fs.readFileSync('check.cjs','utf8')
checker=checker.slice(0,checker.indexOf('let mind'))+`
function assert(ok,label){if(!ok)throw Error(label)}
for(const kind of ['shield','zap','pad','bean','slick']){
 start();mode='racing';let it=items.find(a=>a.kind===kind);assert(it,kind)
 player.d=it.d-1;player.x=it.x;player.speed=35;gas=0
 sim(1/90)
 let ok={shield:shield>6,zap:racers.slice(1).every(r=>r.zap>0&&r.stall>1),pad:boost>.8,bean:gas===1,slick:stun>.55}
 assert(ok[kind],kind+' impact')
 console.log(kind,items.filter(a=>a.kind===kind).length,'per lap, impact ok')
 if(kind==='shield'){
 let oil=items.find(a=>a.kind==='slick')
 player.d=oil.d-1;player.x=oil.x;sim(1/90);assert(stun<=0,'shield failure')
 }
}
for(let n=0;n<6;n++){
 selection=n;start();mode='racing';keys.add('ArrowUp')
 const flights=Array(6).fill(0),jumpsOpen=Array(6).fill(false)
 for(let tick=0;tick<8000&&mode==='racing';tick++){
 if(gas===1)triggerBoost()
 sim(1/60)
 racers.forEach((r,j)=>{
 if(r.open>.9&&!jumpsOpen[j]){flights[j]++;jumpsOpen[j]=true}
 if(!r.air)jumpsOpen[j]=false
 assert(r.y>=0&&r.y<=7,'height')
 })
 }
 assert(flights[0]===9,'all launch ramps');assert(mode==='victory'&&lap()===3&&finalRank===finalOrder.indexOf(racers[0])+1,'finish')
 assert(racers[0].id===n,'kart')
 console.log('kart',n,'chutes',flights,'place',finalRank,format(elapsed))
}
`+checker.slice(checker.indexOf('\n`\nconst fake'))
eval(checker)
