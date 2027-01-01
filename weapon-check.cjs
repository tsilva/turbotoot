const fs=require('fs')
let checker=fs.readFileSync('check.cjs','utf8')
checker=checker.slice(0,checker.indexOf('let mind'))+`
function assert(ok,label){if(!ok)throw Error(label)}
function run(t){
 for(let j=0;j<Math.round(t*90);j++)battle(1/90)
}
for(let k of Object.keys(gear)){
 start();mode='racing'
 let pickup=items.find(a=>a.kind===k)
 Object.assign(player,{x:pickup.x,d:pickup.d-.31,speed:45})
 sim(1/90)
 assert(held===k&&ammo===gear[k].count,'did not pick up '+k)
 if(k==='crown'){
 useItem();assert(invincible===6,'crown')
 launch('fizz',racers[1],player,true);run(1)
 assert(stun<=0&&invincible>4.9,'crown defense')
 const oil=items.find(a=>a.kind==='slick')
 player.x=oil.x;player.d=oil.d-.1;sim(1/90)
 assert(stun<=0,'oil protection')
 run(5);assert(!invincible,'expiry')
 launch('fizz',racers[1],player,true);run(1)
 assert(stun>0,'defense after expiry')
 }else{
 racers[1].d=player.d+16
 for(let j=0;j<gear[k].count;j++){
 useItem();assert(shots.length===1,'fire '+k)
 run(.68);assert(!shots.length&&victims===j+1,'impact '+k)
 }
 }
 assert(!held&&!ammo,'ammo not depleted')
 console.log(k,'ok')
}
start();mode='racing';launch('fizz',racers[1],player,true);player.x-=4;run(.96);assert(stun<=0,'dodge')
grab('plunger');player.d=50;useItem();assert(shots[0].dir===-1,'rear fire')
start();assert(!held&&!invincible&&!shots.length,'reset')
mode='racing';autoDrive=true
for(let i=0;i<8500;i++){
 if(held&&cooldown<=0)useItem()
 sim(1/90)
 if(mode==='victory')break
}
assert(mode==='victory','auto race')
console.log('Full automatic with items',format(elapsed),finalRank)
let starts=0,stops=0
mode='racing';audio={currentTime:0,createBufferSource(){return {connect(){},start(){starts++},stop(){stops++}}}}
scoreBuffer={duration:51.2}
syncMusic();audio.currentTime=63;mode='pause';syncMusic()
assert(!score&&Math.abs(scoreOffset-11.8)<.001,'pause soundtrack')
mode='racing';syncMusic();scoreOn=false;syncMusic()
assert(!score&&starts===2&&stops===2,'toggle soundtrack')
console.log('pause, loop position, toggle ok')
`+checker.slice(checker.indexOf('\n`\nconst fake'))
eval(checker)
