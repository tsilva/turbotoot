const fs=require('fs')
let checker=fs.readFileSync('check.cjs','utf8')
checker=checker.slice(0,checker.indexOf('let mind'))+`
function assert(ok,label){if(!ok)throw Error(label)}
for(let sign of [-1,1]){
 let prev=frameAt(0,sign),maxStep=0
 for(let d=.25;d<length;d+=.25){
 const f=frameAt(d,sign)
 assert(f.up.dot(prev.up)>.99,'alignment at '+d)
 assert(Math.abs(f.up.dot(f.t))<.0001,'frame not orthogonal')
 prev=f
 }
 for(let [i,d] of forks.entries()){
 start();mode='racing';player.d=d-.1;player.x=sign*4;player.speed=83
 keys.add('ArrowUp');sim(1/90)
 assert(player.branch===sign,'steering')
 let v=at(d+B/2,0,0,sign)
 assert((v.y>10)===highRoad(d+30,sign),'wrong route')
 console.log('fork',i,'branch',sign,'height',v.y)
 while(player.d<d+B)sim(1/90)
 assert(player.branch===1&&player.x*sign>0,'failed merge')
 }
}
for(const [d,expect] of [[L,1],[L+loopLen/2,-1],[after,1],[south+helix/2,-1],[south+helix,1]]){
 let m=frameAt(d)
 assert(m.up.y*expect>.95,'not inverted at '+d)
 console.log('Up at',d,m.up.y)
}
for(let g of bonus){
 start();mode='racing';player.d=g.d-.21;player.x=g.x;player.speed=73;gas=0;player.air=true;player.y=3.48
 sim(1/90)
 assert(boost>1&&gas===1,'bonus failed')
}
console.log('air boosts passed')
`+checker.slice(checker.indexOf('\n`\nconst fake'))
eval(checker)
