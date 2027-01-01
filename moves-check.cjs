const fs=require('fs')
let checker=fs.readFileSync('check.cjs','utf8')
checker=checker.slice(0,checker.indexOf('let mind'))+`
function assert(ok,label){if(!ok)throw Error(label)}
function testDrive(d=90,x=0){
 start();mode='racing';keys.add('ArrowUp')
 Object.assign(player,{d,x,speed:82})
}
function tick(t){for(let j=0;j<Math.round(90*t);j++)sim(1/90)}
testDrive()
grab('crown');grab('fizz');useItem()
assert(invincible>0&&held==='fizz'&&ammo===3&&!spare,'backup')
testDrive()
press('KeyC');keys.add('ArrowRight');tick(.35);keys.delete('ArrowRight')
assert(tier()===1,'blue sparks')
tick(.48);assert(tier()===2,'orange sparks')
tick(.7);assert(tier()===3,'pink sparks')
keys.delete('KeyC');tick(.02);assert(boost>1.3,'drift release')
testDrive(L,6.99)
press('KeyC');keys.add('ArrowRight');tick(.54)
assert(rail===1&&player.y>.7,'rail entry')
keys.delete('KeyC');tick(.02);assert(!rail&&boost>.77,'rail exit')
testDrive(52.9);tick(.12);press('KeyC');assert(trick&&player.air,'spin')
while(player.air)sim(1/90)
assert(boost>1&&!trick,'landing')
testDrive(110)
for(let i=0;i<76;i++){Object.assign(racers[1],{d:player.d+9,x:player.x});sim(1/90)}
assert(boost>.6&&draftLock>0,'wake')
console.log('Reserve, three drift levels, rail entry and exit, aerial spin, slipstream passed')
knockout=true
for(const loss of [1,2,0]){
 testDrive()
 for(let n=1;n<=2;n++){
 racers.filter(r=>!r.out).forEach((r,i)=>{r.d=n*length+10+(loss===n?i:-i)})
 checkCut()
 if(loss===n)break
 assert(racers.filter(r=>!r.out).length===6-2*n,'field size')
 }
 if(!loss){
 player.d=trophyDist-.1;sim(1/90)
 assert(finalRank===1&&!cutOut,'final winner')
 }else assert(cutOut&&finalRank===8-loss*2,'placed wrong')
 assert(mode==='victory'&&finalOrder.length===6,'results')
}
testDrive();tick(.05);assert(!stage&&!cutOut&&!spare&&!rail&&!charge,'reset')
console.log('Knockout finishes and restart passed')
`+checker.slice(checker.indexOf('\n`\nconst fake'))
eval(checker)
