import * as T from 'three'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
const $=id=>document.getElementById(id), PI=Math.PI, TAU=2*PI, {sin,cos,abs,min,max,sqrt}=Math, clamp=(n,a,b)=>max(a,min(b,n)), mod=(n,d)=>(n%d+d)%d
const colors=['#ff2521','#138aff','#ae40fd','#ff5899','#2bd270','#ff9d02'],names=['Hot Rod','Blue Bolt','Grape Rush','Pink Pop','Wasabi','Cheddar']
const ink='#201930'
async function logo(){
 await document.fonts.load('400 200px Lilita')
 const c=$('logo').getContext('2d')
 c.translate(650,386);c.rotate(-.083);c.transform(1,0,-.12,1,0,0)
 c.lineJoin=c.lineCap='round';c.textAlign='center'
 function word(str,y,size,w,layer){
 c.save();c.font=size+'px Lilita';c.scale(w/c.measureText(str).width,1)
 const stroke=(color,width,dy)=>{c.lineWidth=width;c.strokeStyle=color;c.strokeText(str,0,y+dy)}
 if(layer===0){stroke('#fffef3',94,34);stroke('#fffef3',94,0)}
 if(layer===1){stroke(ink,67,35);stroke(ink,67,0)}
 if(layer===2){
 stroke(str==='TOOT'?'#d64411':'#178abe',16,23)
 stroke(ink,13,5)
 let g=c.createLinearGradient(0,y-size*.66,0,y);g.addColorStop(0,str==='TOOT'?'#fff753':'#ffffff');g.addColorStop(.52,str==='TOOT'?'#ffdf17':'#fffcf0');g.addColorStop(1,str==='TOOT'?'#ffab0c':'#b9efff');c.fillStyle=g;c.fillText(str,0,y)
 }
 c.restore()
 }
 for(let l=0;l<3;l++){word('TURBO',-79,340,938,l);word('TOOT',243,427,1005,l)}
 function spark(x,y,r){c.beginPath();for(let i=0;i<8;i++){const a=i*PI/4,s=i%2?r*.35:r;c.lineTo(x+s*cos(a),y+1.25*s*sin(a))}c.closePath();c.strokeStyle='white';c.lineWidth=25;c.stroke();c.strokeStyle=ink;c.lineWidth=13;c.stroke();c.fillStyle='#ffdf24';c.fill()}
 spark(-534,-226,51);spark(525,-78,51);spark(566,-158,20)
}
logo()
// Prepare CPU resources in short tasks. No GPU or animation loop is needed in the garage.
function* buildGame(){
let renderer
const world=new T.Scene(),eye=new T.PerspectiveCamera(54,1,.1,480)
world.fog=new T.FogExp2(0xfff9d9,.0058)
const vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
{
 const sun=new T.DirectionalLight(0xfff1d6,2.14);sun.position.set(-5,9,5)
 const rim=new T.DirectionalLight(0xfff5dd,1.6);rim.position.set(3,4,-6)
 world.add(sun,rim,new T.HemisphereLight(0xfffaff,0xe6cced,1.77))
}
const mats=new Map(),geos=new Map(),group=(p,x=0,y=0,z=0)=>{let o=new T.Group();p.add(o);o.position.set(x,y,z);return o}
function geo(key,mk){if(!geos.has(key))geos.set(key,mk());return geos.get(key)}
function mat(c){if(typeof c!=='string')return c
 if(!mats.has(c))mats.set(c,new T.MeshPhongMaterial({color:c,specular:0x171421,shininess:35}))
 return mats.get(c)}
function mesh(p,g,c,x=0,y=0,z=0){let m=new T.Mesh(g,mat(c));p.add(m);m.position.set(x,y,z);return m}
function ball(p,c,x,y,z,a,b=a,d=a,n=14){let m=mesh(p,geo('s'+n,()=>new T.SphereGeometry(1,n,n*.67|0)),c,x,y,z);m.scale.set(a,b,d);return m}
function box(p,c,x,y,z,w,h,d,r=0){let g=r?geo([w,h,d,r].join(),()=>new RoundedBoxGeometry(w,h,d,1,r)):geo('b',()=>new T.BoxGeometry());let m=mesh(p,g,c,x,y,z);if(!r)m.scale.set(w,h,d);return m}
function cyl(p,c,x,y,z,r,h,axis='y',rt=r,n=18){const m=mesh(p,geo('c'+[r,h,rt,n],()=>new T.CylinderGeometry(rt,r,h,n)),c,x,y,z);if(axis==='x')m.rotation.z=-PI/2;if(axis==='z')m.rotation.x=PI/2;return m}
function ring(p,c,x,y,z,r,t,axis='z'){let m=mesh(p,geo('t'+[r,t],()=>new T.TorusGeometry(r,t,7,20)),c,x,y,z);if(axis==='x')m.rotation.y=PI/2;if(axis==='y')m.rotation.x=PI/2;return m}
function pipe(p,c,points,r){let curve=new T.CatmullRomCurve3(points.map(q=>vec(...q)));return mesh(p,new T.TubeGeometry(curve,14,r,7,false),c)}
// Batch rigid components into one vertex-colored mesh.
const combined=new T.MeshPhongMaterial({vertexColors:true,shininess:32,specular:0x15121d})
function bake(p){
 // Retain shared vertices and write directly into the final buffers.
 let vertices=0,indices=0
 p.traverse(o=>{if(o.isMesh){
 const g=o.geometry,n=g.attributes.position.count
 vertices+=n;indices+=g.index?.count??n
 }})
 if(!vertices)return p
 const pos=new T.BufferAttribute(new Float32Array(vertices*3),3)
 const norm=new T.BufferAttribute(new Float32Array(vertices*3),3)
 const tint=new T.BufferAttribute(new Uint8Array(vertices*3),3,true)
 const idx=new T.BufferAttribute(vertices>65535?new Uint32Array(indices):new Uint16Array(indices),1)
 p.updateWorldMatrix(true,true)
 const inv=p.matrixWorld.clone().invert(),m=new T.Matrix4(),normal=new T.Matrix3(),v=vec()
 let start=0,at=0
 p.traverse(o=>{
 if(!o.isMesh)return
 m.multiplyMatrices(inv,o.matrixWorld);normal.getNormalMatrix(m)
 const {attributes:a,index}=o.geometry,c=o.material.color,n=a.position.count
 for(let i=0;i<n;i++){
 v.fromBufferAttribute(a.position,i).applyMatrix4(m);pos.setXYZ(start+i,v.x,v.y,v.z)
 v.fromBufferAttribute(a.normal,i).applyNormalMatrix(normal);norm.setXYZ(start+i,v.x,v.y,v.z)
 tint.setXYZ(start+i,c.r,c.g,c.b)
 }
 for(let i=0;i<(index?.count??n);i++)idx.array[at++]=start+(index?index.array[i]:i)
 start+=n
 })
 const g=new T.BufferGeometry().setIndex(idx).setAttribute('position',pos).setAttribute('normal',norm).setAttribute('color',tint)
 p.clear();mesh(p,g,combined);return p
}
function texture(w,h,draw){let c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);let t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t}
const shadowMat=new T.MeshBasicMaterial({transparent:true,depthWrite:false,map:texture(128,128,c=>{let g=c.createRadialGradient(64,64,5,64,64,64);g.addColorStop(0,'#1c102de6');g.addColorStop(.62,'#1a102a98');g.addColorStop(1,'#13083400');c.fillStyle=g;c.fillRect(0,0,128,128)})})
function shadow(p,w,h,x=0,z=0,y=.035){let m=mesh(p,geo('plane',()=>new T.PlaneGeometry()),shadowMat,x,y,z);m.rotation.x=-PI/2;m.scale.set(w,h,1);return m}
const rubber='#201d2c',steel='#9eaec8',gold='#ffb314',cream='#fff9eb',brown='#9e471f'
function driver(parent,color){
 let p=group(parent,0,.94,-.21)
 ball(p,'#853715',0,.33,0,1.01,.54,.79,22)
 ball(p,brown,0,.94,.015,.92,.585,.757,24).rotation.z=.055
 ball(p,'#ac5023',-.045,1.435,0,.737,.446,.631,22).rotation.z=-.09
 // Curled, tapered tip
 const pts=[],idx=[],N=20
 const profile=[[-.06,1.55,.52],[-.045,1.71,.56],[.045,1.87,.49],[.14,2.02,.37],[.15,2.15,.26],[.085,2.29,.17],[-.02,2.39,.1],[-.156,2.445,.042],[-.206,2.446,.001]]
 const spline=new T.CatmullRomCurve3(profile.map(a=>vec(...a)))
 for(let i=0;i<=16;i++){let {x,y,z}=spline.getPoint(i/16),ang=max(0,(i/16-.55)*3.2)
 for(let j=0;j<N;j++){let a=TAU*j/N;pts.push(x+z*cos(a)*cos(ang),y+z*cos(a)*sin(ang),.93*z*sin(a))
 if(i){let k=(i-1)*N+j,l=(i-1)*N+(j+1)%N;idx.push(k,k+N,l,l,k+N,l+N)}}}
 const swirl=new T.BufferGeometry();swirl.setAttribute('position',new T.Float32BufferAttribute(pts,3));swirl.setIndex(idx);swirl.computeVertexNormals();mesh(p,swirl,'#b35924')
 // Speed band and scarf tails
 const band=group(p,-.04,1.535,0);band.rotation.z=-.09
 cyl(band,color,0,0,0,.759,.191,'y',.709,52).scale.z=.907
 cyl(band,cream,0,.008,0,.745,.042,'y',.733,52).scale.z=.91
 ball(band,color,.59,0,-.36,.18,.16,.17)
 for(let s of [-1,1]){let tail=box(band,color,.88,.084*s,-.62,.76,.14,.08,.037);tail.rotation.y=.56;tail.rotation.z=s*.31}
 for(const s of [-1,1]){
 let a=group(p,s*.352,1.016,.674);a.rotation.y=s*.325
 ball(a,'#fffdf6',0,0,0,.216,.281,.107)
 ball(a,'#241326',-.021,.002,.081,.14,.196,.064)
 ball(a,'#fffefa',-.06,.085,.141,.047,.061,.018)
 ball(a,'#fffefa',.022,-.072,.141,.023,.023,.012)
 ball(p,'#ff7461',s*.62,.793,.552,.142,.073,.035).rotation.y=s*.62
 pipe(p,'#4e1b14',[[s*.212,1.305,.58],[s*.346,1.361,.573],[s*.493,1.345,.506]],.038)
 }
 const lip=group(p,0,.701,.744);lip.rotation.x=-.19
 ball(lip,'#351323',0,0,0,.298,.182,.047)
 ball(lip,'#fb5255',0,-.085,.024,.185,.084,.032)
 ball(lip,cream,0,.08,.034,.235,.056,.023)
 for(let i=0;i<3;i++) ball(p,'#df8640',-.41+i*.09,1.765+i*.035,.41,.035,.021,.033)
 return bake(p)
}
function makeKart(scene,index){
 const color=colors[index],root=group(scene),body=group(root),p=group(body)
 shadow(root,4.7,5.25)
 box(p,rubber,0,.47,0,2.15,.37,3.04,.17)
 box(p,color,0,.68,-.08,2.19,.53,2.68,.22)
 box(p,'#351f32',0,1.01,-.63,1.68,.84,.59,.22).rotation.x=-.19
 box(p,color,0,.84,.985,1.57,.685,1.45,.29)
 box(p,cream,0,.85,1.006,.39,.699,1.466,.145)
 box(p,'#262236',0,.47,1.678,2.41,.335,.476,.152)
 box(p,color,0,.58,1.72,2.29,.24,.46,.106)
 box(p,cream,0,.59,1.73,.35,.245,.47,.05)
 box(p,'#39243b',0,.56,-1.49,2.12,.36,.33,.13)
 box(p,color,0,1.34,-1.482,2.61,.14,.54,.062)
 box(p,cream,0,1.347,-1.482,.396,.145,.55,.04)
 let wheel=ring(p,rubber,0,1.216,.719,.412,.048);wheel.rotation.x=.52
 cyl(p,'#454157',0,1.074,.674,.093,.32,'z').rotation.x=.67
 for(let s of [-1,1]){
 box(p,rubber,s*.74,1.025,-1.43,.125,.6,.19,.04)
 box(p,color,s*1.287,1.374,-1.492,.097,.284,.645,.04)
 box(p,color,s*1.116,.619,0,.416,.486,1.25,.134)
 box(p,gold,s*1.319,.65,0,.03,.144,.92,.013).rotation.x=-.22
 cyl(p,rubber,s*.542,.74,-1.66,.305,.68,'z')
 cyl(p,steel,s*.542,.74,-1.818,.266,.434,'z')
 ring(p,'#edf5ff',s*.542,.74,-2.035,.237,.044)
 cyl(p,'#21152b',s*.542,.74,-2.044,.198,.018,'z')
 box(p,'#ff501b',s*.912,.784,-1.419,.28,.164,.106,.045)
 pipe(p,'#753218',[[s*.775,1.36,-.18],[s*.839,1.209,.233],[s*.507,1.373,.634]],.125)
 ball(p,cream,s*.474,1.365,.627,.196,.211,.204)
 for(let f of [-1,1]){
 const wh=group(p,s*1.18,.525,f*1.082)
 cyl(wh,rubber,0,0,0,.49,.59,'x')
 for(let j of [-1,1])ring(wh,rubber,j*.232,0,0,.387,.136,'x')
 cyl(wh,'#403348',s*.326,0,0,.386,.084,'x')
 cyl(wh,gold,s*.373,0,0,.31,.06,'x')
 ring(wh,'#ffe062',s*.406,0,0,.269,.032,'x')
 cyl(wh,'#af4b16',s*.414,0,0,.152,.04,'x')
 cyl(wh,steel,s*.442,0,0,.089,.059,'x',.089,6)
 }
 }
 bake(p);const head=driver(body,color)
 return {root,body,head}
}
let seed=769;function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
// Course stations are shared by both branches so race order stays comparable.
const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t)}
const PI2=PI/2,R=78,A=R*PI2,L=204,loopLen=TAU*32,after=L+loopLen,F=after+A,B=224,
 south=F+B+A,helix=252,west=south+helix+A,length=west+254+A+48,laps=3
const forks=[F,west+15],courses=['Meadow Loop','Sunset Slalom','Twister Bay']
let course=0
function courseJumps(c){
 return c===1?[42,F+B+44,west+B+37]:c===2?[74,F+B+28,west+B+40]:[53,F+B+16,west+B+30]
}
const jumpList=courseJumps(0)
function pickupLane(c,d,i){
 return (i-1)*4.85*(c===1||c===2&&forkIndex(d)>=0?-1:1)
}
const inside=(s,a,b)=>s>=a&&s<b
function forkIndex(s){return inside(s,F,F+B)?0:inside(s,west+15,west+15+B)?1:-1}
function zone(s){
 if(inside(s,L-28,after+15))return 'loop'
 if(inside(s,south+17,south+helix-12))return 'roll'
 if(forkIndex(s)>=0)return 'fork'
 return 'road'
}
function path(d,branch=1,layout=course){
 const s=mod(d,length)
 let x=0,y=0,z=-s,yaw=0,roll=0,w=1,pitch=0
 const f=forkIndex(s)
 if(s<L){}
 else if(s<after){
 const t=(s-L)/loopLen,angle=t*TAU
 x=30*smooth(t);z=-L-32*sin(angle);y=[32,43,26][layout]*(1-cos(angle));pitch=angle
 }else if(s<F){
 yaw=(s-after)/R;x=30+R*(1-cos(yaw));z=-L-R*sin(yaw)
 }else if(s<F+B){
 yaw=PI2;x=30+R+s-F;z=-L-R
 }else if(s<south){
 const a=(s-F-B)/R;yaw=PI2+a;x=332+R*sin(a);z=-L-R*cos(a)
 }else if(s<south+helix){
 const u=s-south,t=smooth((u-34)/184),turn=TAU*t
 yaw=PI;x=410+10*sin(turn);z=-L+u
 y=19*smooth(u/64)*smooth((helix-u)/64)+9*(1-cos(turn))
 roll=-turn
 if(layout===1){
 const a=u/helix
 x=410+32*sin(TAU*a)*sin(PI*a)**2
 yaw=PI-Math.atan(32*TAU*(cos(TAU*a)*sin(PI*a)**2+.5*sin(TAU*a)**2)/helix)
 y=39*sin(PI*a)**2;roll=.76*sin(TAU*a)*sin(PI*a)
 }else if(layout===2){
 const a=u/helix
 x=410-15*sin(TAU*a)*sin(PI*a)
 y=34*sin(PI*a)**2+15*sin(TAU*a)**2
 roll=2*turn
 }
 }else if(s<west){
 const a=(s-south-helix)/R;yaw=PI+a;x=332+R*cos(a);z=48+R*sin(a)
 }else if(s<west+254){
 yaw=3*PI2;x=332-(s-west);z=126
 }else if(s<length-48){
 const a=(s-west-254)/R;yaw=3*PI2+a;x=78-R*sin(a);z=48+R*cos(a)
 }else z=length-s
 if(f>=0){
 const t=(s-forks[f])/B,high=branch===(f===0?-1:1)
 const swell=sin(t*PI)**2,ease=smooth(t*5)*smooth((1-t)*5)
 w=.5+.5*ease
 const shift=branch*(4.5+34*swell+4.5*ease)
 x+=cos(yaw)*shift;z+=sin(yaw)*shift
 y=(high?(f===0?36:26+10*sin(t*PI*3)):2.3)*swell
 roll=-branch*.47*sin(t*TAU)*sin(t*PI)
 }
 for(const a of [after,F+B,south+helix,west+254]){
 if(inside(s,a,a+A)){
 const wave=sin((s-a)*PI/A)**2
 y+=wave*7;roll+=wave*.57
 }
 }
 return {p:vec(x,y,z),yaw,roll,pitch,w}
}
// Build a continuous local frame even when the road points straight up or down.
function frameAt(d,b=1){
 const q=path(d,b),t=path(d+.025,b).p.sub(path(d-.025,b).p)
 if(t.length()>1)t.set(sin(q.yaw),0,-cos(q.yaw))
 t.normalize()
 const right=vec(cos(q.yaw),0,sin(q.yaw))
 right.addScaledVector(t,-right.dot(t)).normalize().applyAxisAngle(t,q.roll)
 const up=vec().crossVectors(right,t).normalize()
 return {p:q.p,t,right,up,w:q.w,angle:-q.yaw}
}
function at(d,x=0,y=0,b=1){
 const a=frameAt(d,b)
 const v=a.p.addScaledVector(a.right,x*a.w).addScaledVector(a.up,y)
 v.angle=a.angle;return v
}
function place(o,d,x,y=0,b=1){
 const a=frameAt(d,b)
 o.position.copy(a.p).addScaledVector(a.right,x*a.w).addScaledVector(a.up,y)
 o.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(a.right,a.up,a.t.negate()))
 return o
}
yield
const roadTex=texture(512,512,c=>{
 c.fillStyle='#faf9ff';c.fillRect(0,0,512,512)
 for(let i=0;i<5000;i++){c.fillStyle=random()>.65?'#251d451d':'#08163810';c.fillRect(random()*512,random()*512,random()*4+2,random()*5+2)}
})
roadTex.wrapS=roadTex.wrapT=T.RepeatWrapping
mesh(world,new T.PlaneGeometry(1250,1250),'#86d632',200,-.14,-70).rotation.x=-PI2
const terrain=new T.Group();world.add(terrain)
const roads=[[],[],[]],tracks=[[0,F,1],[F,F+B,-1],[F,F+B,1],[F+B,west+15,1],[west+15,west+15+B,-1],[west+15,west+15+B,1],[west+15+B,length,1]]
const colorMap=new Map()
function quad(layer,p0,p1,p2,p3,c,d0,d1){
 if(!colorMap.has(c))colorMap.set(c,new T.Color(c))
 const col=colorMap.get(c),arr=roads[layer]
 for(const [j,v] of [p0,p1,p2,p2,p1,p3].entries()){
 let k=[0,1,2,2,1,3][j]
 arr.push(v.x,v.y,v.z,col.r,col.g,col.b,k%2*2,k<2?d0/8:d1/8)
 }
}
function highRoad(s,b){return forkIndex(s)===0?b<0:b>0}
const lights=texture(64,256,c=>{
 c.fillStyle='#7466a3';c.fillRect(0,0,64,256);c.fillStyle='#fffcff';c.fillRect(0,0,64,165)
})
lights.wrapS=lights.wrapT=T.RepeatWrapping
function* roadSections(){
for(const [start,end,b] of tracks){
 const n=Math.ceil((end-start)/.91)
 let a=frameAt(start+.00001,b)
 for(let i=0;i<n;i++){
 let d=start+i*(end-start)/n,e=start+(i+1)*(end-start)/n,h=frameAt(e-.00001,b)
 let special=zone((d+e)/2),fork=special==='fork',hi=highRoad((d+e)/2,b)
 const palette=special==='loop'?['#653063','#ff3a59','#ffea37']:special==='roll'?['#302866','#00adff','#46ffff']:fork?(hi?['#643572','#fc299c','#ffabe1']:['#1b436b','#00c7ca','#46ffff']):['#65617a','#ff4039','#fffada']
 const v=(f,x,y)=>f.p.clone().addScaledVector(f.right,x*f.w).addScaledVector(f.up,y)
 function strip(l,r,y,c,layer=1,yt=y){quad(layer,v(a,l,y),v(a,r,yt),v(h,l,y),v(h,r,yt),c,d,e)}
 strip(-8,8,0,palette[0],0)
 strip(-9.1,9.1,-.66,'#322b54')
 for(let side of [-1,1]){
 const inner=fork&&side!==b&&a.w<.89
 if(!inner){
 strip(side*7.53,side*7.78,.036,palette[2])
 strip(side*7.92,side*9.1,.012,Math.floor(d/2.5)%2?palette[1]:'#fff7ed')
 strip(side*9.1,side*9.1,-.69,palette[1],1,.035)
 if(inside(d,L-12,after-5)){
 strip(side*7.16,side*8.15,.815,i%6===0?'#ffffff':'#03fdff')
 strip(side*7.16,side*7.16,.025,'#1277c3',1,.815)
 strip(side*8.15,side*8.15,.025,'#00437a',1,.815)
 }
 if(special!=='road'||a.p.y>.18){
 strip(side*8.95,side*9.1,.025,palette[1],1,.68)
 strip(side*9.1,side*9.55,.68,palette[2],2)
 strip(side*9.55,side*9.55,.68,palette[1],1,-.65)
 strip(side*9.55,side*9.1,-.65,palette[1])
 }
 }else strip(side*7.9,side*9.1,.003,palette[0])
 if(i%9<3)strip(side*2.88,side*3.06,.062,special==='road'?'#fffae7':palette[2])
 if(special!=='road'&&i%14<4){
 let k=i%14
 quad(1,v(a,side*(4.05+k*.6),.04),v(a,side*(4.93+k*.6),.04),v(h,side*(4.65+k*.6),.04),v(h,side*(5.53+k*.6),.04),palette[2],d,e)
 }
 }
 a=h
 if(i%100===99)yield
 }
}
for(let k=0;k<3;k++){
 const data=new T.InterleavedBuffer(new Float32Array(roads[k]),8),g=new T.BufferGeometry()
 for(const [name,n,start] of [['position',3,0],['color',3,3],['uv',2,6]])g.setAttribute(name,new T.InterleavedBufferAttribute(data,n,start))
 const old=terrain.children[k]
 if(old){old.geometry.dispose();old.geometry=g}
 else mesh(terrain,g,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,map:[roadTex,null,lights][k]}))
 roads[k].length=0
}
}
function layRoad(){
 const build=roadSections()
 while(!build.next().done){}
}
yield* roadSections()
yield
let stripes=group(world)
for(let i=0;i<20;i++)for(let j=0;j<3;j++)place(box(stripes,(i+j)%2?'#fffaf0':rubber,0,0,0,.811,.012,.807),j*.8, i*.8-7.6,.03)
bake(stripes)

const treePrefabs=[]
for(let i=0;i<4;i++){
 let p=new T.Group()
 cyl(p,'#985333',0,1.34,0,.38,3,'y',.256,8)
 let co=['#32ae4b','#5cc52a','#0ba864','#92d834'][i]
 ball(p,co,0,3.8,0,1.94,2.76,1.94,12)
 ball(p,co,1.13,3.52,.23,1.38,1.6,1.38,10)
 ball(p,co,-.91,3.047,-.56,1.43,1.8,1.46,10)
 treePrefabs.push(bake(p))
}
// Cull vegetation by patch instead of drawing the full course behind the camera.
function instance(proto,all){
 const patches=new Map()
 for(const v of all){
 const key=Math.floor(v.x/90)*100+Math.floor(v.z/90)
 if(!patches.has(key))patches.set(key,[])
 patches.get(key).push(v)
 }
 for(const transforms of patches.values()){
 let m=proto.children[0],inst=new T.InstancedMesh(m.geometry,m.material,transforms.length)
 transforms.forEach((v,i)=>{const a=new T.Matrix4().makeRotationY(v.angle||0);a.scale(vec(v.scale,v.scale,v.scale));a.setPosition(v.x,v.y,v.z);inst.setMatrixAt(i,a)})
 world.add(inst)
 }
}
let trees=[[],[],[],[]],bushes=[],flowers=[]
let bush=new T.Group()
for(let i=-1;i<=1;i++)ball(bush,i===0?'#62c82d':'#3bb735',i,0,0,1.22,1.31-.53*abs(i),1.2,9)
bake(bush)
let daisy=new T.Group()
for(let j=0;j<5;j++)ball(daisy,'#fffced',cos(j*TAU/5)*.167,.25+sin(j*TAU/5)*.167,0,.12,.12,.1,6)
ball(daisy,gold,0,.25,.07,.13,.13,.1,7);bake(daisy)
function planted(d){return d<152||d>length-48}
for(let s of [-1,1]){
 for(let d=0;d<length;d+=5+random()*6){
 if(!planted(d))continue;let a=at(d,s*(16+random()*11));a.angle=random()*6;a.scale=.79+random()*1.25;trees[random()*4|0].push(a)
 }
 for(let d=0;d<length;d+=3+random()*5){
 if(!planted(d))continue;let a=at(d,s*(12.5+random()*4));a.scale=.6+random()*1.2;bushes.push(a)
 }
 for(let d=0;d<length;d+=.65+random()*2){if(!planted(d))continue;let a=at(d,s*(9.6+random()*3));a.scale=.55+random()*.97;flowers.push(a)}
}
for(let i=0;i<630;i++){
 let x=random()*660-120,z=random()*600-370
 if((x>-59&&x<93&&z>-272&&z<76)||(x>276&&x<458&&z>-308&&z<139)||(x>10&&x<362&&(z<-205||z>58)))continue
 trees[i%4].push({x,y:0,z,angle:random()*6,scale:1.04+random()*1.7})
}
yield
const rotors=[],staticSet=group(world)
function mill(x,z,rot,k){
 const root=group(world,x,0,z);root.rotation.y=rot;root.scale.setScalar(k)
 cyl(root,'#fff2ce',0,8,0,4.9,17,'y',3.3,14)
 cyl(root,'#d84336',0,17.4,0,5.1,5.8,'y',.15,14)
 for(let j=0;j<8;j++){
 const o=group(root);o.rotation.y=j*PI/4
 box(o,'#654358',0,8.5,4.19,1.3,2.4,.15)
 box(o,'#ffaa30',0,8.5,4.25,.84,1.97,.15)
 }
 bake(root)
 const hub=group(root,0,14.4,4.84)
 for(let j=0;j<4;j++){
 const o=group(hub);o.rotation.z=j*PI2
 box(o,'#9b4922',0,6.11,0,.53,12.24,.42)
 box(o,cream,.96,7.99,0,2.08,8.33,.25)
 for(let z=0;z<4;z++)box(o,'#e9432d',.96,5.6+z*2,.01,2.1,.74,.3)
 }
 cyl(hub,'#ffc01b',0,0,.36,1.29,1.1,'z')
 bake(hub);rotors.push(hub)
}
mill(79,-226,-.95,1.1);mill(200,-275,-1.43,1.6);mill(387,-283,-.41,1.33)
mill(347,-28,1.61,1.52);mill(358,93,3.8,1.1);mill(206,123,1.67,1.5);mill(17,129,2.8,1.28)
const lagoon=new T.MeshBasicMaterial({color:'#53dfff'})
function lake(x,z,w,d){
 for(let [k,y,co] of [[1.1,-.114,'#ffc961'],[1.035,-.095,'#ffecb3'],[1,-.074,lagoon],[.87,-.065,'#14b8eb']]){
 let m=mesh(world,new T.CircleGeometry(1,54),co,x,y,z)
 m.rotation.x=-PI2;m.scale.set(w*k,d*k,1)
 }
 for(let i=0;i<42;i++){
 const a=random()*TAU,r=random()*.91
 box(staticSet,'#a4faff',x+cos(a)*w*r,-.04,z+sin(a)*d*r,random()*2+.66,.024,.185)
 }
}
lake(407,-84,57,84);lake(194,-327,57,25);lake(211,82,62,18);lake(78,74,40,33)
for(let i=0;i<7;i++){
 const arc=mesh(world,new T.TorusGeometry(42+1.85*i,1.08,8,64,PI),new T.MeshBasicMaterial({color:['#be71fa','#8977ff','#36c6fc','#6cfa7a','#ffef44','#ff9e1a','#ff4732'][i]}),418,-1,50)
}
for(let j of [after,F+B,south+helix,west+254]){
 for(let i=0;i<34;i++){
 let d=j+random()*A,r=(i%2?1:-1)*(21+random()*23),q=path(d),x=q.p.x+r*cos(q.yaw),z=q.p.z+r*sin(q.yaw)
 if(j===after&&x<50)continue
 if((x-78)**2/49**2+(z-74)**2/40**2<1)continue
 if((x-407)**2/61**2+(z+84)**2/88**2<1)continue
 trees[j%4|0].push({x,z,y:0,scale:.72+random()*1.23,angle:i})
 }
}
for(let j of [L,after]){
 for(let k=0;k<8;k++){
 const x=(j===L?-1:1)*(19+random()*15)+(j===L?0:30)
 trees[k%4].push({x,y:0,z:-193+random()*36,scale:1.55,angle:k})
 }
}
yield
bake(staticSet)

const shadeTrees=trees.flat(),groundShades=new T.InstancedMesh(geo('plane',()=>new T.PlaneGeometry()),shadowMat,shadeTrees.length)
shadeTrees.forEach((v,i)=>{const a=new T.Matrix4().makeRotationX(-PI/2);a.scale(vec(7.5*v.scale,6.3*v.scale,1));a.setPosition(v.x+.77,-.025,v.z-.74);groundShades.setMatrixAt(i,a)})
world.add(groundShades)
trees.forEach((t,i)=>instance(treePrefabs[i],t));instance(bush,bushes);instance(daisy,flowers)
yield
let backdrop=group(world)
for(let i=0;i<46;i++){
 let a=i*TAU/46,r=391+random()*64
 ball(backdrop,['#4fba89','#71cf75','#4ec68a','#5abd9f'][i%4],205+cos(a)*r,-6,-70+sin(a)*r,39+random()*25,55+random()*62,48,18)
}
bake(backdrop)
const sky=group(world)
for(let i=0;i<24;i++){
 let a=i*TAU/24,r=245,h=29+random()*61
 for(let j=-2;j<=2;j++){
 let x=a+j*.063
 ball(sky,'#fffcf4',cos(x)*r,h+random()*3,sin(x)*r,17,11+(2-abs(j))*7*random(),17,12)
 }}
yield
bake(sky);sky.children[0].material=new T.MeshBasicMaterial({color:0xfffdf3,fog:false})
// World-space sky keeps the horizon fixed when the kart is inverted.
const vault=new T.SphereGeometry(463,48,72),tints=[]
for(let j=0;j<vault.attributes.position.count;j++){
 const h=vault.attributes.position.getY(j)/463
 const tone=new T.Color('#fff8d5').lerp(new T.Color('#6edcff'),smooth((h+.075)/.25)).lerp(new T.Color('#159cf1'),smooth((h-.06)/.47)).lerp(new T.Color('#2361d3'),smooth((h-.45)/.55))
 tints.push(tone.r,tone.g,tone.b)
}
vault.setAttribute('color',new T.Float32BufferAttribute(tints,3))
const dome=mesh(sky,vault,new T.MeshBasicMaterial({side:T.BackSide,vertexColors:true,fog:false}))
function balloon(x,y,z,color){
 let b=group(world,x,y,z)
 for(let i=0;i<12;i++){
 let a=i*TAU/12
 ball(b,i%2?cream:color,2.55*cos(a),0,2.55*sin(a),1.69,4.94,1.69,18)
 }
 ball(b,color,0,0,0,3.52,4.91,3.52)
 cyl(b,'#9b4c23',0,-6,0,.94,1.42,'y',1.25,8)
 for(let s of [-1,1])box(b,'#724334',s,-4.88,0,.13,2,.13)
 bake(b)
}
balloon(19,21,-83,'#ff4630');balloon(-32,21,-113,'#ff9212');balloon(146,28,-45,'#fc4598');balloon(200,35,34,'#168aff')
balloon(108,43,-194,'#ffa400');balloon(240,58,-356,'#11bffa');balloon(365,57,15,'#fe6c20')
balloon(475,70,-135,'#ff407a');balloon(89,35,196,'#ff8616')
yield
const checks=texture(256,128,c=>{for(let i=0;i<8;i++)for(let j=0;j<4;j++){c.fillStyle=(i+j)%2?'#fffaf0':ink;c.fillRect(i*32,j*32,32,32)}})
const flagMat=new T.MeshBasicMaterial({map:checks,side:T.DoubleSide})
let poles=group(world)
for(let i=0;i<22;i++)for(let s of [-1,1]){
 if(!planted(i*length/22+22))continue
 let a=place(group(poles),i*length/22+22,s*10.86)
 cyl(a,cream,0,2.7,0,.089,5.6,'y',.089,8);ball(a,gold,0,5.61,0,.19,.19,.19,8)
 let flag=place(group(world),i*length/22+22,s*10.86)
 flag.rotation.y-=s*.35
 mesh(flag,new T.PlaneGeometry(2.94,1.47),flagMat,s*1.47,4.6,0)
}
bake(poles)
const props=group(world),spinners=[],boards=[]
function ringGate(d,color,r=12,spin=false,b=1){
 const g=place(group(world),d,0,3.8,b)
 ring(g,'#2c214d',0,0,0,r,.76)
 ring(g,color,0,0,.54,r,.39)
 for(let i=0;i<16;i++){
 let ang=i*TAU/16
 box(g,i%2?color:'#fffde6',r*cos(ang),r*sin(ang),.93,.62,2.4,.15).rotation.z=ang
 }
 bake(g)
 if(spin)spinners.push(g)
}
for(let j=0;j<7;j++){
 let d=south+36+j*30
 ringGate(d,['#20efff','#ff4dd0','#ffe53d'][j%3],13.9,true)
}
for(let s of forks){
 for(let side of [-1,1]){
 const high=highRoad(s+20,side),color=high?'#ff3eae':'#19f4f4'
 const sign=place(group(world),s-12,side*5,9.3);boards.push({sign,station:s-12})
 box(sign,'#281f42',0,0,0,9.52,2.94,.5,.28)
 const tex=texture(680,190,c=>{
 c.fillStyle=color;c.textAlign='center';c.font='110px Lilita';c.fillText(high?'SKY':'TUBE',340,136)
 for(let i of [118,560]){c.beginPath();c.moveTo(i+side*51,96);c.lineTo(i-side*30,39);c.lineTo(i-side*30,153);c.closePath();c.fill()}
 })
 const label=mesh(sign,new T.PlaneGeometry(9.32,2.6),new T.MeshBasicMaterial({map:tex,transparent:true}),0,0,.265)
 document.fonts.ready.then(()=>{let c=tex.image.getContext('2d');c.clearRect(175,0,330,190);c.fillStyle=color;c.textAlign='center';c.font='110px Lilita';c.fillText(high?'SKY':'TUBE',340,136);tex.needsUpdate=true})
 box(sign,'#ffe334',side*4.48,-4.6,0,.29,9.27,.33)
 if(high){
 for(let j=0;j<5;j++){
 const d=s+55+j*28,a=at(d,0,0,side)
 cyl(props,'#ea4090',a.x,a.y/2-.55,a.z,1.58,a.y-.5,'y',1.25,10)
 cyl(props,'#ffb740',a.x,a.y*.51,a.z,1.64,1.3,'y',1.64,10)
 }
 }else{
 const pipeGroup=group(world)
 for(let j=0;j<=9;j++){
 const d=s+51+13*j
 ringGate(d,j%2?'#03f6ec':'#5f86ff',11.52,false,side)
 }
 const pts=[],idx=[]
 for(let i=0;i<=80;i++){
 const a=frameAt(s+51+i*117/80,side)
 for(let j=0;j<=32;j++){
 const th=(j/32*1.34-.17)*PI
 let v=a.p.clone().addScaledVector(a.right,cos(th)*12.4).addScaledVector(a.up,3.8+12.4*sin(th))
 pts.push(v.x,v.y,v.z)
 if(i&&j){let n=i*33+j;idx.push(n-34,n-33,n,n-34,n,n-1)}
 }
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pts,3));g.setIndex(idx)
 mesh(pipeGroup,g,new T.MeshBasicMaterial({color:'#162350',side:T.DoubleSide}))
 }
 }
}
yield
const loopEdges=group(world)
for(let i=0;i<=16;i++){
 let d=L+i*loopLen/16
 for(let side of [-1,1]){
 let a=place(group(loopEdges),d,10.36*side,-.22)
 box(a,i%2?'#ffbc0a':'#fe3068',0,0,0,1.8,1.15,1.78)
 ball(a,'#fff78b',0,1.26,0,.63,.63,.63,8)
 }
}
bake(loopEdges)
for(let d of [L-23,after+13])ringGate(d,'#ffa215',13)
for(let d of [after+30,after+58,after+86,south+helix+22,south+helix+55,south+helix+88]){
 const g=place(group(props),d,-10,2.15)
 box(g,ink,0,0,0,4.2,3.3,.32)
 for(let sign of [-1,1])box(g,'#ffda14',0,sign*.59,.19,2,.56,.14).rotation.z=-sign*.681
}
bake(props)

yield
let arch=place(group(world),.8,0)
for(let s of [-1,1]){
 box(arch,'#e73530',s*9.35,3.48,0,1.18,7.15,1.05,.17)
 for(let i=0;i<3;i++)box(arch,cream,s*9.35,1+i*1.75,0,1.21,.8,1.08,.12)
}
box(arch,rubber,0,6.37,0,20.06,2.25,1.24,.249)
mesh(arch,new T.PlaneGeometry(19.45,1.74),flagMat,0,6.37,.629).material=flagMat.clone()
arch.children.at(-1).material.map=checks.clone();arch.children.at(-1).material.map.wrapS=T.RepeatWrapping;arch.children.at(-1).material.map.repeat.x=6
box(arch,'#ff3524',0,6.43,.68,8.4,2.64,.36,.175)
let startBoard,finishBoard
document.fonts.ready.then(()=>{
 function label(txt){
 return mesh(arch,new T.PlaneGeometry(7.84,2),new T.MeshBasicMaterial({transparent:true,map:texture(768,192,c=>{c.font='168px Lilita';c.textAlign='center';c.lineWidth=16;c.lineJoin='round';c.strokeStyle=ink;c.strokeText(txt,384,154,736);c.fillStyle='#ffec43';c.fillText(txt,384,154,736)})}),0,6.4,.867)
 }
 startBoard=label('START');finishBoard=label('FINISH')
})
function finish(){
 for(const r of racers)r.gap=Math.ceil(trophyDist-r.d)
 finalOrder=racers.slice().sort(raceOrder)
 finalRank=finalOrder.indexOf(racers[0])+1
 mode='victory';finishClock=0;finishD=player.d
 keys.clear();$('signal').textContent=cutOut?'KNOCKED OUT!':finalRank===1?'YOU WIN!':finalRank+icons[finalRank-1].toUpperCase()+' PLACE!';$('toast').textContent='';$('pause').hidden=true
 $('touch').hidden=true;$('weapon').hidden=true;$('aura').hidden=true;clearBattle()
 sound(356,1120,.57,.17,'triangle');sound(1700,0,.62,.22,'noise')
}
function overlays(t){
 if(mode==='victory'||mode==='finished'){
 if(cutOut)return
 for(let i=0;i<155;i++){
 let n=(i*.618)%1,age=finishClock*(.58+(i%7)*.049)
 fx.save();fx.translate((n+.065*sin(age*6+i))*W,(age-.78*((i*1.77)%1))*H)
 fx.rotate(i+age*7);fx.fillStyle=[...colors,'#ffff74','#ffffff'][i%8];fx.fillRect(-6,-3,13,6);fx.restore()
 }
 return
 }
 if(mode==='count')return
 const tags=[],size=clamp(W*.013,11,21)
 fx.font=size+'px Lilita';fx.textAlign='center';fx.textBaseline='middle'
 for(const r of racers.slice(1).sort((a,b)=>a.d-b.d)){
 let gap=r.d-player.d
 if(gap<-.2||gap>66||r.done||r.out)continue
 let v=at(r.d,r.x,r.y+4.18+r.open*3.6,r.branch).project(eye)
 let x=(v.x+1)*W*.5,y=(1-v.y)*H*.5
 if((W>750&&H>490&&x<W*.16&&y<H*.48)||abs(v.x)>.95||y<H*.1||y>H*.75||v.z>1)continue
 const name=drivers[r.id],w=fx.measureText(name).width+size*2.15,h=size*1.59
 if(tags.some(b=>abs(b.x-x)<(b.w+w)*.5+3&&abs(b.y-y)<h+4)||((mode==='count'||sayTime>0||elapsed<.75)&&abs(x-W*.5)<size*5&&y<H*.46))continue
 tags.push({x,y,w})
 fx.fillStyle='#211733e8';fx.beginPath();fx.roundRect(x-w/2,y-h/2,w,h,h/2);fx.fill()
 fx.beginPath();fx.moveTo(x-5,y+h*.45);fx.lineTo(x,y+h*.5+5);fx.lineTo(x+5,y+h*.45);fx.fill()
 fx.fillStyle=colors[r.id];fx.beginPath();fx.arc(x-w/2+.8*size,y,size*.4,0,TAU);fx.fill()
 fx.fillStyle='white';fx.fillText(name,x+.43*size,y+.05*size)
 if(r.zap>0){
 fx.strokeStyle='#ffed35';fx.lineWidth=4;fx.beginPath();fx.moveTo(x,y-h*.6)
 for(let i=1;i<7;i++)fx.lineTo(x+sin(i*33+t*80)*18,y-h*.6-i*13)
 fx.stroke()
 }
 }
 if(held&&held!=='crown'){let locked=chooseTarget();if(locked)reticle(locked)}
 if(flash>0){fx.fillStyle='rgba(200,111,255,'+flash*.42+')';fx.fillRect(0,0,W,H)}
}

let W,H,mobile,quality=1
function resolution(){
 if(!renderer)return
 renderer.setPixelRatio(quality*min(devicePixelRatio,matchMedia("(pointer:coarse)").matches?1.32:1.55,1920/max(W,H)))
 renderer.setSize(W,H,false)
}
function resize(){
 W=innerWidth;H=innerHeight;mobile=W<=H
 resolution()
 $('fx').width=W;$('fx').height=H
 eye.aspect=W/H;eye.updateProjectionMatrix()
}
onresize=resize;resize()
const items=[], racers=[], smoke=[], trophyDist=length*laps
let selection=0,mode='menu',elapsed=0,count=0,steer=0,slide=0,boost=0,gas=0,stun=0,safe=0,sayTime=0,wind=0,mute=false,prevMode='menu',puffTimer=0,holdLock=0,thrustTime=0
let keys=new Set(),lastPulse=0
const icons=['st','nd','rd','th','th','th']
const player={d:-17,x:2.7,speed:0}, rank=()=>1+racers.slice(1).filter(o=>!o.out&&o.d>player.d).length
function select(n){
 selection=mod(n,6)
 $('ride').style.color=colors[selection];$('kart').textContent=names[selection]
}
yield
const jumps=jumpList, ramps=group(world),rampSets=[]
const bonus=jumps.map((d,i)=>{
 const gate=group(world),hoop=group(gate)
 ring(hoop,'#b7410f',0,0,0,3.05,.54)
 ring(hoop,'#ffbb09',0,0,.25,3.06,.43)
 ring(hoop,'#fff55f',0,0,.54,3.08,.2)
 for(let j=0;j<10;j++){
 const a=j*TAU/10
 let x=cos(a)*3.1,y=sin(a)*3.1
 box(hoop,cream,x,y,.74,.32,.5,.13).rotation.z=a
 }
 bake(hoop)
 const icon=mesh(gate,new T.PlaneGeometry(3.2,3.2),new T.MeshBasicMaterial({map:texture(160,160,c=>{
 c.lineWidth=7;c.lineJoin='round';c.strokeStyle=ink;c.fillStyle='#ffed23'
 let p=new Path2D('M72 10 L127 10 L91 64 L136 64 L39 151 L67 91 L28 91 Z');c.fill(p);c.stroke(p)
 }),transparent:true}),0,0,0)
 return {gate,hoop,d:d+65,x:[-2.95,2.95,0][i],last:-1}
})
function flyThrough(p,old){
 if(!p.air)return
 for(let g of bonus){
 const lapNo=Math.floor(p.d/length),station=g.d+lapNo*length
 if(old<station&&p.d>=station&&abs(p.x-g.x)<3.15&&p.y>1.3){
 g.last=lapNo;gas=1;boost=max(boost,1.05);notify('RING BOOST!',.72)
 sound(810,1480,.29,.19);toot(1.38)
 }
 }
}

const rampLen=12,rampH=2.54
// Shape the ramps to match the bends and paint inset chevrons over each lane.
function layRamps(){
 for(const g of rampSets)if(g)g.visible=false
 if(rampSets[course]){rampSets[course].visible=true;return}
 const set=rampSets[course]=group(ramps)
for(const end of jumps){
 const v=[],cc=[]
 function vertex(x,t,h,c){
 const a=at(end-rampLen+t,x,h+t*rampH/rampLen)
 v.push(a.x,a.y,a.z);cc.push(c.r,c.g,c.b)
 }
 function strip(x1,x2,t1,t2,hex,h=.036,rise=0){
 const c=new T.Color(hex)
 for(let [x,t] of [[x1,t1],[x2,t1+rise],[x2,t2+rise],[x1,t1],[x2,t2+rise],[x1,t2]])vertex(x,t,h,c)
 }
 for(let j=0;j<12;j++){
 strip(-8.98,8.98,j,j+1,j%2?'#fe7811':'#ff9220')
 for(let side of [-1,1]){
 strip(side*8.15,side*8.98,j,j+1,j%2?'#231938':'#ffda0e',.066)
 strip(side*7.9,side*8.15,j,j+1,cream,.076)
 for(let x of [-5.2,0,5.2])if(j%4===0)strip(x+side*2.22,x,j+.36,j+1.88,'#fffada',.091,1.67)
 }
 }
 let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setAttribute('color',new T.Float32BufferAttribute(cc,3));g.computeVertexNormals()
 mesh(set,g,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}))
 let back=place(group(set),end,0)
 box(back,'#c64418',0,1.26,0,18,2.52,.1)
 for(let s of [-1,1]){
 const flank=place(group(set),end-6,s*8.72)
 box(flank,'#e65212',0,.28,0,.42,1.9,11.86).rotation.x=.206
 cyl(back,ink,s*8.62,2.2,0,.12,4.4)
 ball(back,gold,s*8.62,4.35,0,.27)
 }
}
}
yield
layRamps()
function canopy(root,color){
 const rig=group(root),fabric=group(rig,0,5.66,0)
 for(let i=0;i<16;i++){
 const a=i*TAU/16,c=i%2?cream:color
 const shell=new T.SphereGeometry(1,6,9,a,TAU/16,0,PI*.49)
 const pos=shell.attributes.position
 for(let k=0;k<pos.count;k++){
 let bulge=sin(PI*(k%7)/6),f=1+.046*bulge
 pos.setXYZ(k,pos.getX(k)*3.17*f,1.57*pos.getY(k)-.142*bulge,pos.getZ(k)*2.65*f)
 }
 shell.computeVertexNormals();mesh(fabric,shell,c)
 if(i%2===0){
 const x=-cos(a),z=sin(a)
 pipe(rig,cream,[[x>0?.97:-.97,1.13,z*.95],[x*2.52,3.55,z*1.98],[x*3.17,5.7,z*2.65]],.032)
 }
 }
 bake(fabric);fabric.children[0].material=combined.clone();fabric.children[0].material.side=T.DoubleSide
 rig.visible=false;return rig
}
function resetAir(r){Object.assign(r,{y:0,vy:0,flight:0,open:0,tilt:0,land:0,air:false})}
function jump(r,old,dt,me){
 let incline=0
 r.land=max(0,r.land-dt)
 if(!r.air){
 const s=mod(r.d,length)
 for(let d of jumps){
 if(s>=d-rampLen&&s<d){incline=rampH*(1-(d-s)/rampLen);break}
 if(s>=d&&s-(r.d-old)<d){
 r.air=true;r.y=rampH;r.vy=11.2+min(3,r.speed*.042);r.flight=0
 r.speed=max(r.speed,53)
 if(me){sound(390,990,.26,.13,'triangle');sound(1300,0,.33,.2,'noise')}
 break
 }
 }
 if(!r.air){r.y=incline;r.tilt+=((incline>0?-.2:0)-r.tilt)*dt*18;return}
 }
 r.flight+=dt
 if(me&&r.flight>=.25&&r.flight-dt<.25){sound(690,0,.35,.21,'noise');sound(177,59,.22,.19,'triangle')}
 r.open=clamp((r.flight-.25)*4.5,0,1)*clamp(r.y/1.45,0,1)
 r.vy=max(-6.3,r.vy-dt*32);r.y+=r.vy*dt
 r.tilt=-r.vy*.015
 if(r.y<=0){
 resetAir(r);r.land=.28
 if(me){sound(102,36,.32,.38,'triangle');sound(462,0,.195,.19,'noise')}
 }
}
const pickupColors={
 plunger:['#ff3228','#ffab54','#51162c'],
 fizz:['#4bdd28','#e3ff5e','#0f443f'],
 crown:['#ff9b06','#fff455','#6a2644'],
 shield:['#0093ff','#63ffff','#102773'],
 zap:['#c52af8','#ff9be5','#471083'],
 bean:['#ffaa19','#fff17b','#6d310b']
}
const shimmer=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
const glowTex=texture(128,128,c=>{
 const g=c.createRadialGradient(64,64,7,64,64,64)
 g.addColorStop(0,'#ffffff');g.addColorStop(.54,'#ffffff9c');g.addColorStop(1,'#ffffff00')
 c.fillStyle=g;c.fillRect(0,0,128,128)
})
function relief(p,color,coords,z,depth=.12,bev=.025){
 const curve=new T.Shape(coords.map(([x,y])=>new T.Vector2(x,y)))
 mesh(p,new T.ExtrudeGeometry(curve,{depth,bevelThickness:bev,bevelSize:bev,bevelSegments:2}),color,0,0,z)
}
// Three painted tiles wrap a beveled cube in a single draw call.
const prizeGeo=new RoundedBoxGeometry(2.46,2.46,2.46,3,.18)
{
 const uv=prizeGeo.attributes.uv
 for(let j=0;j<uv.count;j++){
 const tile=Math.floor(j*3/uv.count)
 uv.setX(j,(tile+.006+.988*uv.getX(j))/3)
 }
 prizeGeo.clearGroups()
}
function giftWrap(k,main,light,dark){
 return texture(768,256,c=>{
 const glyph=(p,color,w=10)=>{c.strokeStyle=ink;c.lineJoin='round';c.lineWidth=w;c.stroke(p);c.fillStyle=color;c.fill(p)}
 for(let i=0;i<3;i++){
 c.save();c.translate(i*256,0)
 const g=c.createLinearGradient(36,0,208,248)
 const tones=i===0?[light,main,dark,main]:i===1?['#ffffff',light,'#68fffa','#97aaff']:['#7dfffc','#30ceff','#845bff','#ff67c2',light]
 tones.forEach((v,n)=>g.addColorStop(n/(tones.length-1),v))
 c.globalAlpha=.89;c.fillStyle=g;c.fillRect(0,0,256,256);c.globalAlpha=1
 c.fillStyle='#fffdff42';c.fill(new Path2D('M0 0H120L0 120Z M0 150L150 0H180L0 180Z M100 256L256 100V131L131 256Z'))
 c.lineJoin='round'
 for(let [offset,w,col] of [[4,10,'#f3ffff'],[11,5,'#21eaff'],[18,3,'#ffffffcd']]){
 c.beginPath();c.roundRect(offset,offset,256-2*offset,256-2*offset,12);c.strokeStyle=col;c.lineWidth=w;c.stroke()
 }
 if(i===2){
 const hook=new Path2D('M53 91C52 54 88 30 134 30C180 30 207 55 203 93C201 120 181 130 158 142Q149 147 148 161H100C98 133 105 122 131 107C158 92 155 70 131 70Q108 70 105 97Z')
 const dot=new Path2D('M125 166L154 193L125 221L96 193Z')
 c.save();c.translate(0,7);glyph(hook,'#44258b',14);glyph(dot,'#44258b',13);c.restore()
 glyph(hook,'#fffff6',11);glyph(dot,'#fff789',10)
 }else if(i===0){
 if(k==='bean')glyph(new Path2D('M124 92C107 41 181 21 199 73C242 198 65 249 46 174C34 126 143 149 124 92Z'),'#ffcf15')
 else if(k==='shield'){
 glyph(new Path2D('M45 77L128 37L211 77L198 159L128 221L58 159Z'),'#f7ffff')
 glyph(new Path2D('M68 89L128 60L188 89L178 146L128 192L78 146Z'),'#16b6ff',5)
 }else if(k==='zap')glyph(new Path2D('M115 39H186L139 105H199L75 222L114 142H62Z'),'#ffea38')
 else c.drawImage(gear[k].tex.image,34,34,188,188)
 }else glyph(new Path2D('M128 38L148 106L213 128L148 150L128 218L108 150L43 128L108 106Z'),'#fffde8',6)
 c.restore()
 }
 })
}
function makePrize(k){
 const [main,light,dark]=pickupColors[k],root=new T.Group(),body=group(root)
 const cube=mesh(body,prizeGeo,new T.MeshBasicMaterial({map:giftWrap(k,main,light,dark),transparent:true,depthWrite:false}))
 cube.renderOrder=2
 const halo=new T.MeshBasicMaterial({map:glowTex,color:main,transparent:true,opacity:.67,depthWrite:false,blending:T.AdditiveBlending})
 mesh(body,new T.PlaneGeometry(6.3,6.3),halo,0,0,-.55)
 const glints=group(body)
 for(const [x,y,r] of [[-1.42,1.19,.25],[1.6,.48,.18],[1.25,-1.2,.23],[-1.88,-.43,.17]]){
 const pts=[]
 for(let a=0;a<8;a++){let v=a%2?r*.225:r;pts.push([x+v*cos(a*PI/4),y+1.4*v*sin(a*PI/4)])}
 relief(glints,'#fffbe3',pts,1.46,.022,.008)
 }
 bake(glints);glints.children[0].material=shimmer;glints.children[0].renderOrder=3
 const base=group(root)
 ring(base,light,0,.12,0,1.26,.055,'y')
 ring(base,main,0,.101,0,1.47,.038,'y')
 bake(base);base.children[0].material=shimmer
 const pool=mesh(root,new T.PlaneGeometry(4.3,4.3),halo,0,.093,0)
 pool.rotation.x=-PI2
 if(k==='bean')root.scale.setScalar(.78)
 return root
}
function animatePrize(it,t,gap){
 const spin=t*3+it.x*.53+it.d*.42,body=it.m.children[0]
 body.position.y=2.24+.15*sin(spin)
 const [cube,halo,glints]=body.children
 const near=smooth((63-gap)/46)
 const axis=it.x<0?-1:1
 const angle=gap*.035
 cube.rotation.set(.11+.12*cos(spin*.63),axis*((1-near)*angle+near*(.61+.125*sin(spin*.73))),.14*sin(spin*.61))
 halo.scale.setScalar(1+.12*cos(spin))
 glints.scale.setScalar(1+.145*cos(spin*1.53))
}
yield
const powers={shield:makePrize('shield'),zap:makePrize('zap')}
const drivers=['Rocco','Bubbles','Plop','Pinky','Pickles','Nacho']
let shield=0,flash=0,finishClock=0,finalRank=0,finalOrder=[],finishD=0
const bubble=new T.MeshPhongMaterial({color:0x5feaff,transparent:true,opacity:.22,depthWrite:false,shininess:80})
const shieldOrb=ball(world,bubble,0,0,0,2.35,2.35,2.56)
ring(shieldOrb,new T.MeshBasicMaterial({color:0x98fbff,transparent:true,opacity:.7}),0,0,0,1,.019,'y')
shieldOrb.visible=false
function lightning(){
 // Only strike racers in front. A leader gets a short defensive pulse instead.
 const ahead=racers.slice(1).filter(r=>!r.done&&!r.out&&r.d>player.d)
 if(!ahead.length){
 shield=max(shield,1.8);notify('SHOCK GUARD!');sound(284,1370,.41,.19)
 return
 }
 flash=.34
 for(const r of ahead){r.stall=max(r.stall,.78);r.speed*=.68;r.zap=.82}
 sound(2300,0,.36,.33,'noise');sound(600,49,.46,.17,'sawtooth');notify('STINK SHOCK!',1.06)
}

yield
const bean=makePrize('bean')
const slick=new T.Group()
ball(slick,'#341d48',0,.032,0,1.66,.038,1.47,13)
ball(slick,'#341d48',1.14,.033,.678,.85,.042,.7,12)
ball(slick,'#341d48',-1.42,.033,-.44,.68,.043,.6,12)
ball(slick,'#8440a7',-.645,.062,.27,.68,.02,.31,12)
ball(slick,'#b563ea',.45,.063,-.61,.26,.02,.16,10)
bake(slick)
let pad=new T.Group()
box(pad,'#118679',0,0,0,4,.075,5)
box(pad,'#36e05a',0,.035,0,3.8,.044,4.82)
for(let i=-1;i<2;i++)for(let s of [-1,1])box(pad,'#f8ff70',s*.789,.07,i*1.52,1.883,.018,.58).rotation.y=-s*.456
bake(pad)
// A shared row lock prevents a lane change from collecting a second cube.
function prizeRow(d,lanes,b=1){
 const row={last:-1}
 lanes.forEach((kind,i)=>{
 if(!kind)return
 const x=pickupLane(course,d,i),y=(kind==='bean'||powers[kind])?0:.069
 const m=place((powers[kind]||{bean,pad,slick}[kind]).clone(),d,x,y,b)
 world.add(m);items.push({d,x,kind,m,b,row,i,y,last:-1})
 })
}

for(let i=0;i<6;i++){
 yield
 let k=makeKart(world,i)
 k.chute=canopy(k.root,colors[i]);racers.push({k,id:i})
 k.root.visible=false
}
// Pickups and shots share the same 3D course frame as the karts.
yield
const gear={
 plunger:{name:'Plunger',color:'#ff493e',count:1,path:'M51 135 L125 34 Q142 24 149 46 L75 149Z',body:'M18 127 Q43 98 72 92 L79 83 L115 109 L109 120 Q111 145 99 174 L86 177 L15 140Z'},
 fizz:{name:'Fizz blast',color:'#86ff4b',count:3},
 crown:{name:'Invincible',color:'#ffb20b',count:1,path:'M20 53 L62 94 L96 25 L130 94 L172 53 L148 151 L44 151Z'}
}
function badgeArt(k){
 return texture(192,192,c=>{
 const glyph=(p,co)=>{c.lineWidth=9;c.lineJoin='round';c.strokeStyle=ink;c.fillStyle=co;c.fill(p);c.stroke(p)}
 const dot=(x,y,r,co,stroke=true)=>{let p=new Path2D();p.arc(x,y,r,0,TAU);if(stroke)glyph(p,co);else{c.fillStyle=co;c.fill(p)}}
 if(k==='plunger'){
 glyph(new Path2D(gear[k].path),'#ffd368');glyph(new Path2D(gear[k].body),'#ff3e37')
 c.lineWidth=9;c.strokeStyle='#ffaf78';c.beginPath();c.moveTo(44,125);c.lineTo(82,146);c.stroke()
 }else if(k==='fizz'){
 for(let [x,y,r] of [[125,64,43],[127,133,33],[62,112,48]]){
 dot(x,y,r,'#62f54c');dot(x-r*.19,y-r*.19,r*.67,'#bbff54',false);dot(x-r*.27,y-r*.32,r*.24,'#fff',false)
 }
 }else{
 glyph(new Path2D(gear[k].path),'#ffdb23');glyph(new Path2D('M42 133H150V162H42Z'),'#ff9412')
 for(let [x,y] of [[22,52],[96,28],[170,52]])dot(x,y,13,'#fff891')
 dot(96,104,17,'#ff496a')
 }
 })
}
for(const [k,g] of Object.entries(gear)){
 g.tex=badgeArt(k)
 powers[k]=makePrize(k)
}
// Leave every boosted landing clear. Gold rings supply the airborne boosts.
// Five weapon decisions per lap, with the only crown inside the loop exit turn.
prizeRow(22,['plunger','fizz','plunger'])
prizeRow(L+loopLen/2,['bean',null,'shield'])
prizeRow(after+34,['fizz','plunger','crown'])
prizeRow(south+116,['plunger','fizz','bean'])
prizeRow(south+212,['pad',null,'slick'])
prizeRow(west-61,['bean',null,'shield'])
for(const [i,f] of forks.entries()){
 const sky=i===0?-1:1,tube=-sky
 // The upper path rewards aiming for a weapon. The lower path trades that
 // choice for a fast line. Each branch has a clear lane into the next jump.
 prizeRow(f+78,i===0?['fizz','bean','plunger']:['zap','plunger','bean'],sky)
 prizeRow(f+78,['bean','fizz','pad'],tube)
 prizeRow(f+173,['pad',null,'bean'],sky)
 prizeRow(f+173,['slick',null,'pad'],tube)
}
const crownSeconds=4,shieldSeconds=3
let dangerLane=0,held='',ammo=0,invincible=0,cooldown=0,nextAttack=0,warning=0,ambusher=null,victims=0
const shots=[],sparks=[],proj={}
yield
const red=new T.Group()
cyl(red,'#eba14c',0,0,.33,.15,1.98,'z')
cyl(red,cream,0,0,.98,.17,.48,'z')
cyl(red,'#e42b24',0,0,-.55,.91,.86,'z',.29)
ring(red,'#ff6045',0,0,-1,.87,.136)
ball(red,'#ffb01c',0,0,1.33,.26,.26,.31,12)
proj.plunger=bake(red)
const green=new T.Group()
ball(green,'#61df26',0,0,0,.78,.78,.78,15)
for(let i=0;i<5;i++)ball(green,'#bcff32',.53*cos(i*TAU/5),.53*sin(i*TAU/5),.07,.42,.42,.42,9)
ball(green,'#ffffcd',-.285,.27,.68,.209,.209,.18,9)
proj.fizz=bake(green)
const uni=new T.Group();world.add(uni);uni.visible=false
const spectrum=['#ff3253','#ff9c18','#ffef44','#78ff36','#24e6ff','#b967ff']
for(let j=0;j<12;j++){
 const m=new T.MeshBasicMaterial({color:spectrum[j%6]})
 let p=group(uni);p.rotation.y=j*TAU/12
 const gem=mesh(p,geo('gem',()=>new T.OctahedronGeometry(.24)),m,2.17,0,0);gem.scale.y=1.73
}
for(let j=0;j<3;j++){
 let band=ring(uni,new T.MeshBasicMaterial({color:spectrum[j*2],transparent:true,opacity:.85}),0,0,0,2.25,.042,'y')
 band.rotation.y=j*PI/3;band.rotation.x+=.34
}
for(let j=0;j<65;j++){
 const m=mesh(world,geo('spark',()=>new T.OctahedronGeometry(.24)),new T.MeshBasicMaterial({color:0xffffff}))
 sparks.push({m,t:0});m.visible=false
}
let sparkId=0
function scatter(pos,co,n=15,trail=false){
 for(let i=0;i<n;i++){
 let sp=sparks[sparkId++%sparks.length],m=sp.m
 sp.t=sp.life=.21+Math.random()*.26;m.visible=true;m.position.copy(pos);m.material.color.set(i%4===0?'#fff5a2':co)
 sp.dir=vec(Math.random()-.5,Math.random()-.5,Math.random()-.5).normalize().multiplyScalar(5+Math.random()*7)
 if(trail){sp.life=sp.t=.155;sp.dir.multiplyScalar(.65)}
 sp.trail=trail;m.scale.setScalar(trail?.74:1.5)
 }
}
function clearBattle(){
 held='';ammo=invincible=cooldown=warning=victims=0;ambusher=null;nextAttack=9.6
 for(let shot of shots)world.remove(shot.m)
 shots.length=0
 for(let sp of sparks){sp.t=0;sp.m.visible=false}
 uni.visible=false
}
function grab(k){
 if(held){
 if(!spare){spare=k;notify('BACKUP ITEM!',.55);chirp()}
 return
 }
 held=k;ammo=gear[k].count
 sound(495,1390,.23,.21);sound(883,1517,.16,.12,'triangle',.11)
 notify(gear[k].name.toUpperCase()+'  •  '+(touchUI()?'TAP ITEM':'PRESS F'),.98)
}
function chooseTarget(){
 const available=racers.slice(1).filter(r=>!r.done&&!r.out&&sameRoute(player,r)&&abs(r.d-player.d)<240)
 const ahead=available.filter(r=>r.d>=player.d)
 const targets=ahead.length?ahead:available
 const fresh=targets.filter(r=>r.zap<=0&&!shots.some(s=>!s.enemy&&s.dest===r))
 return (fresh.length?fresh:targets).sort((a,b)=>abs(a.d-player.d)-abs(b.d-player.d))[0]
}
function launch(kind,source,dest,enemy=false){
 const dir=dest.d<source.d?-1:1,model=proj[kind].clone()
 world.add(model)
 const flight=enemy?.82:clamp(abs(dest.d-source.d)/83+.255,.38,1.33)
 const shot={m:model,kind,enemy,dir,d:source.d+dir*1.72,x:source.x,y:source.y+1.79,b:source.branch,dest,flight,t:0,fixedX:enemy?dest.x:null}
 shots.push(shot);model.visible=false
 sound(kind==='plunger'?265:442,84,.27,.21,'triangle');sound(1300,0,.2,.17,'noise')
}
function useItem(){
 if(link){if(mode==='racing')link.pulses|=64;return}
 if(mode!=='racing'||cooldown>0)return
 if(!held){notify('GRAB AN ITEM!',.65);return}
 if(held==='crown'){
 if(invincible>0)return
 invincible=crownSeconds;safe=0;stun=0;flash=0;scatter(at(player.d,player.x,player.y+1.6,player.branch),'#ffed3b',32)
 notify('INVINCIBLE!',1.05);sound(296,1610,.46,.22,'triangle')
 }else{
 const target=chooseTarget()
 if(!target){notify('NO RIVAL IN RANGE',.66);return}
 launch(held,player,target)
 notify((target.d<player.d?'REAR SHOT • ':'TARGET • ')+drivers[target.id].toUpperCase(),.4)
 }
 if(--ammo===0){held=spare;spare='';ammo=held?gear[held].count:0}
 cooldown=.24
}
function battle(dt){
 invincible=max(0,invincible-dt);cooldown-=dt
 if(elapsed>=nextAttack&&player.speed>8){
 const enemies=racers.slice(1).filter(r=>!r.done&&!r.out&&r.stall<=0&&sameRoute(player,r)&&r.d<player.d&&player.d-r.d<56)
 if(enemies.length){
 ambusher=enemies[0];dangerLane=player.x;warning=1.32;nextAttack=elapsed+10.7
 }else nextAttack=elapsed+.9
 }
 if(warning>0){
 warning-=dt
 if(warning<=0&&ambusher&&!ambusher.done&&!ambusher.out&&sameRoute(player,ambusher)&&abs(ambusher.d-player.d)<95){
 launch('fizz',ambusher,player,true);shots.at(-1).fixedX=dangerLane
 }
 }
 for(let i=shots.length-1;i>=0;i--){
 const s=shots[i],r=s.dest
 s.t+=dt
 const f=clamp(s.t/s.flight,0,1),v=clamp(dt/(s.flight-s.t+dt),0,1)
 s.d+=(r.d-s.d)*v+dt*r.speed*(1-v)
 s.x+=((s.fixedX??r.x)-s.x)*v
 s.y+=(r.y+1.4-s.y)*v
 if(forkIndex(mod(s.d,length))>=0&&forkIndex(mod(r.d,length))>=0)s.b=r.branch
 const pos=at(s.d,s.x,s.y+sin(f*PI)*(s.kind==='plunger'?2.8:1.55),s.b)
 s.m.visible=true;place(s.m,s.d,s.x,0,s.b);s.m.position.copy(pos);s.m.rotateY(s.dir<0?PI:0);s.m.rotateZ(f*TAU*1.75)
 if(f<1&&!r.done&&!r.out)continue
 world.remove(s.m);shots.splice(i,1)
 if(r.done||r.out)continue
 if(s.enemy){
 if(abs(r.x-s.fixedX)>2.6){notify('DODGED!',.59);continue}
 if(invincible>0||shield>0||safe>0){notify('BLOCKED!',.67);sound(678,1172,.19,.15)}
 else{stun=.5;safe=1.2;r.speed*=.69;notify('SPLAT!',.75);sound(215,51,.34,.25,'sawtooth')}
 }else{
 // A volley can hit successive karts without repeatedly stopping one kart.
 if(r.zap<=0){
 r.stall=max(r.stall,s.kind==='plunger'?1.15:.56);r.speed*=s.kind==='plunger'?.51:.72
 }
 r.zap=.55;victims++
 notify(drivers[r.id].toUpperCase()+' HIT!',.72)
 sound(360,51,.23,.22,'triangle');sound(1100,0,.24,.21,'noise')
 }
 scatter(pos,gear[s.kind].color)
 }
 for(const sp of sparks)if(sp.t>0){
 sp.t-=dt;sp.m.position.addScaledVector(sp.dir,dt);sp.m.scale.setScalar((sp.trail?.88:1.48)*max(0,sp.t/sp.life));sp.m.visible=sp.t>0
 }
}
function renderGear(t){
 uni.visible=invincible>0
 if(uni.visible){
 place(uni,player.d,player.x,player.y+1.31,player.branch).rotateY(t*4.5)
 for(let i=0;i<12;i++)uni.children[i].position.y=.61*sin(t*7+i*.82)
 }
 const warningText=warning>0||shots.some(s=>s.enemy)
 const g=gear[held],key=held+ammo+spare+touchUI()
 if($('weapon').dataset.key!==key){
 $('weapon').dataset.key=key
 $('spare').hidden=!spare
 if(spare){const slot=$('spare').getContext('2d');slot.clearRect(0,0,192,192);slot.drawImage(gear[spare].tex.image,0,0)}
 const face=$('weaponArt').getContext('2d')
 face.clearRect(0,0,192,192)
 if(g)face.drawImage(g.tex.image,0,0)
 $('weapon').classList.toggle('empty',!g)
 $('weapon').style.setProperty('--item',g?.color||'#e4e6f4')
 $('fireText').textContent=g?(touchUI()?(held==='crown'?'USE':'FIRE'):(held==='crown'?'F  USE':'F  FIRE')):'ITEM'
 $('rounds').textContent=ammo>1?'×'+ammo:''
 $('weapon').setAttribute('aria-label',g?'Use '+g.name:'Empty item slot')
 }
 const badge=$('aura')
 badge.hidden=invincible<=0&&!warningText
 if(!badge.hidden){
 badge.classList.toggle('danger',invincible<=0)
 badge.textContent=invincible>0?'INVINCIBLE  '+Math.ceil(invincible)+'s':'INCOMING!  DODGE'
 }
}

yield
const cloud=new T.Group()
ball(cloud,'#ffffff',0,0,0,.81,.82,.96,10)
for(let i=0;i<5;i++){
 let a=i*TAU/5
 ball(cloud,'#ffffff',.65*cos(a),.53*sin(a),.12*sin(2*a),.57,.51,.66,9)
}
bake(cloud)
for(let i=0;i<64;i++){
 let m=mesh(world,cloud.children[0].geometry,'#bfee33');m.rotation.set(0,i,i*.75);m.visible=false;smoke.push({m,t:0})
}
let smokeI=0
function puff(r,superGas=false,small=false){
 const o=smoke[smokeI++%smoke.length],m=o.m,side=smokeI%2?1:-1
 const a=at(r.d-1.98,r.x+(.56+Math.random()*.103)*side,.716+r.y,r.branch)
 m.position.copy(a);m.visible=true;o.t=0;o.life=small?.28:superGas?.44:.37;o.radius=small?.38:superGas?.83:.565
 const f=frameAt(r.d,r.branch),v=f.t.multiplyScalar(-4).addScaledVector(f.right,side*(2.25+Math.random()*1.8)).addScaledVector(f.up,.54)
 o.vx=v.x;o.vz=v.z;o.vy=v.y
 m.material=mat(!small&&invincible>0?spectrum[smokeI%6]:(superGas?['#fff726','#fffec4','#afff16']:['#a6ef1f','#71d830','#e6ff47'])[Math.random()*3|0])
 m.scale.setScalar(.23)
}
function particles(dt){
 for(let o of smoke)if(o.m.visible){
 let m=o.m;o.t+=dt;let f=o.t/o.life
 if(f>=1){m.visible=false;continue}
 m.position.x+=o.vx*dt;m.position.z+=o.vz*dt;m.position.y+=o.vy*dt
 m.scale.setScalar(o.radius*(.45+.73*sin(f*PI))*min(1,(1-f)*3))
 }
}
let score,scoreGain,scoreBuffer,scoreStart=0,scoreOffset=0,scoreOn=true
// The offline build embeds audio. The web build requests it only on demand.
let scoreLoading=false
async function audioBytes(source){
 if(!source.startsWith('https://')&&!source.startsWith('/site-assets/'))return Uint8Array.from(atob(source),c=>c.charCodeAt(0)).buffer
 const response=await fetch(source,{credentials:'omit',redirect:'error'})
 if(!response.ok)throw Error('Audio unavailable')
 return response.arrayBuffer()
}
function loadScore(){
 scoreLoading=true
 scoreGain=audio.createGain();scoreGain.gain.value=.29;scoreGain.connect(bus)
 audioBytes('RACE_MUSIC').then(data=>audio.decodeAudioData(data))
 .then(buffer=>{scoreBuffer=buffer;syncMusic()})
 .catch(()=>{scoreOn=false;scoreLoading=false;scoreGain.disconnect();$('music').hidden=true})
}
function syncMusic(reset=false){
 const play=!mute&&scoreOn&&['count','racing','victory'].includes(mode)
 if(score&&(!play||reset)){
 scoreOffset=(scoreOffset+audio.currentTime-scoreStart)%scoreBuffer.duration
 score.stop();score=null
 }
 if(reset)scoreOffset=0
 if(play&&audio&&!scoreBuffer&&!scoreLoading)loadScore()
 if(play&&scoreBuffer&&!score){
 score=audio.createBufferSource();score.buffer=scoreBuffer;score.loop=true;score.connect(scoreGain)
 scoreStart=audio.currentTime;score.start(0,scoreOffset)
 }
}
$('music').onclick=()=>{
 scoreOn=!scoreOn
 $('music').classList.toggle('off',!scoreOn)
 $('music').setAttribute('aria-label',scoreOn?'Music off':'Music on')
 audioOn();syncMusic()
}
const touchQuery=matchMedia('(pointer:coarse),(max-width:720px),(max-height:490px)'),touchUI=()=>touchQuery.matches
let autoDrive=false
function updateAuto(){
 $('auto').textContent=autoDrive?'Auto fart on':'Auto fart off'
 $('auto').setAttribute('aria-pressed',String(autoDrive))
 $('pedal').textContent=autoDrive?'BRAKE':'FART'
 $('pedal').dataset.key=autoDrive?'ArrowDown':'ArrowUp'
 $('pedal').classList.toggle('braking',autoDrive)
}
$('auto').onclick=()=>{autoDrive=!autoDrive;updateAuto()}
$('weapon').onclick=e=>{e.preventDefault();audioOn();useItem()}
function reticle(r){
 let v=at(r.d,r.x,r.y+1.6,r.branch).project(eye)
 let x=(v.x+1)*W*.5,y=(1-v.y)*H*.5
 if(v.z>1||v.z<0||abs(v.x)>.98||y>H*.81||y<H*.16||r.d-player.d>75||r.d<player.d+3)return
 const size=clamp(H*2.35/(r.d-player.d+12),14,68)
 fx.save();fx.translate(x,y)
 for(let i=0;i<4;i++){
 fx.rotate(PI2);fx.beginPath();fx.moveTo(-size,-size*.49);fx.lineTo(-size,-size);fx.lineTo(-size*.49,-size)
 fx.lineJoin='round';fx.lineCap='round';fx.lineWidth=5;fx.strokeStyle=ink;fx.stroke();fx.lineWidth=2.7;fx.strokeStyle=gear[held].color;fx.stroke()
 }
 fx.restore()
}

let audio,bus,noise
function audioOn(){
 if(mute)return
 try{
 if(!audio){
 audio=new AudioContext();decodeFarts();bus=audio.createGain();bus.gain.value=.43;bus.connect(audio.destination)
 noise=audio.createBuffer(1,audio.sampleRate,audio.sampleRate)
 let d=noise.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1
 }
 if(audio.state==='suspended')audio.resume()
 }catch{}
}
function sound(freq,end,len,vol=.16,type='sine',delay=0){
 if(!audio||mute)return
 let now=audio.currentTime+delay,g=audio.createGain(),o=type==='noise'?audio.createBufferSource():audio.createOscillator()
 g.connect(bus);g.gain.setValueAtTime(.0001,now);g.gain.exponentialRampToValueAtTime(vol,now+.011);g.gain.exponentialRampToValueAtTime(.0001,now+len)
 if(type==='noise'){o.buffer=noise;o.loop=true;let f=audio.createBiquadFilter();f.type='lowpass';f.frequency.value=freq;o.connect(f);f.connect(g)}
 else{o.type=type;o.frequency.setValueAtTime(freq,now);o.frequency.exponentialRampToValueAtTime(end,now+len);o.connect(g)}
 o.start(now);o.stop(now+len+.01)
}
let samples,previousClip=-1,activeSound
function decodeFarts(){
 audioBytes('FART_SAMPLES').then(data=>audio.decodeAudioData(data)).then(b=>samples=b).catch(()=>{})
}
function cutSound(){
 if(!activeSound)return
 const {g,o}=activeSound,now=audio.currentTime
 g.gain.cancelScheduledValues(now);g.gain.setTargetAtTime(0,now,.015)
 o.stop(now+.08);activeSound=null
}
function toot(power=1){
 if(mute||!audio)return
 if(!samples){sound(106,45,.28,.12,'triangle');return}
 const big=power>1.36
 if(activeSound?.big&&!big&&activeSound.end>audio.currentTime)return
 cutSound()
 const options=[[.125,.71],[1.245,.49],[.14,.42],[1.31,.378]]
 const index=big?4:thrustTime<.045?0:(previousClip+1+Math.floor(Math.random()*3))%4
 previousClip=index
 const [from,dur]=big?[1.715,2.597]:options[index]
 const o=audio.createBufferSource(),g=audio.createGain(),now=audio.currentTime
 o.buffer=samples;o.connect(g);g.connect(bus)
 const rate=big?1.12:.84+player.speed*.0047+Math.random()*.19
 o.playbackRate.value=rate
 let length=dur/rate
 const vol=big?1.03:thrustTime<.055?.94:.49
 g.gain.setValueAtTime(0,now);g.gain.linearRampToValueAtTime(vol,now+.017);g.gain.setValueAtTime(vol,now+length*.76);g.gain.linearRampToValueAtTime(0,now+length-.003)
 o.start(now,from,dur)
 activeSound={o,g,end:now+length,big};lastPulse=length+(big?0:.036+Math.random()*.11)
}

function chirp(){sound(510,865,.117,.18)}
function notify(s,t=.92){$('toast').textContent=s;sayTime=t}
function triggerBoost(){
 if(mode!=='racing'||stun>0||boost>.1)return
 if(gas<.999){notify('GRAB A BEAN!',.66);return}
 gas=0;boost=1.85;player.speed=max(82,player.speed);notify('SUPER FART!',1.2);toot(1.42)
}
function format(t){let n=Math.floor(t*100);return Math.floor(n/6000)+':'+String(Math.floor(n/100)%60).padStart(2,'0')+'.'+String(n%100).padStart(2,'0')}
function panel(kind){
 $('dialog').hidden=false;$('back').hidden=kind==='help';$('retry').hidden=kind!=='pause'
 if(kind==='help'){
 mode='help';$('heading').textContent='How to play'
 const guide=Object.entries(gear).map(([k,g],i)=>'<div><img alt="" src="'+g.tex.image.toDataURL()+'"><b>'+g.name+'</b>'+['Homing shot','3 shots',crownSeconds+' seconds'][i]+'</div>').join('')
 const commands=touchUI()?
 '<p>Hold FART to accelerate or enable Auto fart before racing. Steer with the arrows and tap BOOST for a super fart.</p><p>Tap an item to use it. Hold DRIFT while steering or tap TRICK in the air.</p>':
 '<div class="row"><span>Fart &amp; go</span><kbd>↑ &nbsp; or &nbsp; W</kbd></div><div class="row"><span>Steer</span><kbd>← → &nbsp; or &nbsp; A D</kbd></div><div class="row"><span>Brake</span><kbd>↓ &nbsp; or &nbsp; S</kbd></div><div class="row"><span>Super fart</span><kbd>Space</kbd></div><div class="row"><span>Fire or use item</span><kbd>F &nbsp; or &nbsp; X</kbd></div><div class="row"><span>Drift / air trick</span><kbd>Shift or C</kbd></div><div class="row"><span>Pause</span><kbd>Esc</kbd></div>'
 $('info').innerHTML=commands+'<div class="guide">'+guide+'</div><p>Hold drift as you steer. Release on sparks for a boost, or slide onto a cyan loop rail. Spin in the air for a landing boost. Follow closely to catch a slipstream.</p><p>Join a live race at speed with a 3-second shield. Bots fill open seats. Stay for the next track or choose Friends on the main menu to share a private race. Tap Online for offline modes. Knockout cuts the last two racers each lap. Classic keeps all six in play.</p><p>Take one cube per row. Carry two. Shots seek a fresh rival ahead or fire behind you. Steer away from incoming shots.</p><p>Beans refill boost. Shields block hits for 3 seconds. Bolts slow racers ahead or guard the leader. Aim for gold rings in the air. Find the crown just after the loop.</p>'
 $('primary').textContent='Got it';$('primary').onclick=menu
 }else if(kind==='pause'){
 prevMode=mode;mode='pause';syncMusic();cutSound();keys.clear();holdLock=0;thrustTime=0
 $('heading').textContent='Paused';$('info').innerHTML='Lap '+lap()+' of 3  •  '+format(elapsed)+'<button id="pausedMusic" class="pill"></button>'
 const mb=$('pausedMusic');mb.textContent=scoreOn?'Music on':'Music off'
 mb.onclick=()=>{$('music').click();mb.textContent=scoreOn?'Music on':'Music off'}
 $('primary').textContent='Resume';$('primary').onclick=resume
 }else{
 mode='finished';syncMusic(true);keys.clear()
 let best;const storageKey=networkRace?'tootOnlineBest':knockout?'tootDuelBest':'turboTootLoopBest'
 try{best=Number(localStorage.getItem(storageKey));if(!cutOut&&(!best||elapsed<best))localStorage.setItem(storageKey,elapsed)}catch{}
 const pos=finalRank||rank()
 $('heading').textContent=cutOut?(networkRace?'Time up':'Knocked out'):pos===1?'You won!':pos+icons[pos-1]+' place'
 $('info').innerHTML='<div class="row">Race time <strong>'+format(elapsed)+'</strong></div><div class="row">Best time <strong>'+format(min(best||elapsed,elapsed))+'</strong></div>'
 if(cutOut)$('info').textContent=networkRace?'Race time expired':'Eliminated on lap '+stage+' • '+format(elapsed)
 $('info').innerHTML+='<div class="results">'+finalOrder.map((r,j)=>'<div class="result'+(j===pos-1?' you':'')+'"><b>'+(j+1)+'</b><i style="background:'+colors[r.id]+'"></i><span>'+(j===pos-1?'You':drivers[r.id])+'</span><span>'+(r.out?'Out':r.done?format(r.done):r.gap+' m left')+'</span></div>').join('')+'</div>'
 $('primary').textContent='Race again';$('primary').onclick=start
 sound(295,1199,.52,.24,'triangle');sound(1200,100,.42,.3,'noise')
 }
}
function resume(){audioOn();mode=prevMode;syncMusic();$('dialog').hidden=true}
function pause(){
 if(link){
 if(mode==='finished'){menu();return}
 if(!link.state){menu();return}
 keys.clear()
 $('dialog').hidden=!$('dialog').hidden
 $('heading').textContent='Online race';$('info').textContent='The race keeps going while this menu is open.'
 $('primary').hidden=false;$('primary').textContent='Resume';$('primary').onclick=()=>{$('dialog').hidden=true}
 $('retry').hidden=true;$('back').hidden=false
 return
 }
 if(mode==='pause')resume();else if(['count','racing'].includes(mode))panel('pause')}
function viewMode(racing){
 clearBattle()
 $('garage').hidden=racing;$('world').hidden=!racing
 $('menu').hidden=racing;$('hud').hidden=!racing;$('full').hidden=racing||!document.fullscreenEnabled;$('pause').hidden=!racing;$('dialog').hidden=true
 cutSound();dome.visible=racing;shieldOrb.visible=false;ramps.visible=racing;arch.visible=true
 for(const g of bonus){g.gate.visible=racing;g.last=-1}
 for(let b of boards)b.sign.visible=true
 $('touch').hidden=false;$('weapon').hidden=false
 for(let r of racers)r.k.root.visible=racing
 for(let o of smoke)o.m.visible=false
 for(let it of items){it.last=it.row.last=-1;it.m.visible=racing}
 $('fx').getContext('2d').clearRect(0,0,W,H)
}
function menu(){
 leaveRoom();chooseCourse(0)
 if(networkRace)select(preferred)
 networkRace=false;drivers.splice(0,6,...baseNames);showType()
 $('primary').hidden=false;$('retry').onclick=start;$('retry').textContent='Restart race'
 mode='menu';syncMusic(true);viewMode(false);updateAuto();keys.clear();for(const b of document.querySelectorAll('.down'))b.classList.remove('down')}
// Online races use a server clock. Only the controls travel upstream.
const localPort=typeof location!=='undefined'&&location.hostname==='127.0.0.1'&&document.querySelector('meta[name=local-arena]')?.content
const localArena=/^[0-9]{1,5}$/.test(localPort)
const hosted=localArena||typeof location!=='undefined'&&location.origin==='https://turbotoot.tsilva.eu'
const baseNames=drivers.slice()
let online=hosted,link=null,networkRace=false,preferred=0
let invite=hosted&&location.hash.match(/^#room\/([0-9a-f]{24})$/)?.[1]||''
function showType(){
 $('raceType').textContent=online?(invite?'Friends':'Online'):knockout?'Knockout':'Classic'
 $('raceType').setAttribute('aria-pressed',String(knockout))
 $('raceType').dataset.online=online?'yes':'no'
 $('friends').hidden=!online||!!invite
}
function leaveRoom(){
 const old=link
 link=null
 if(old){clearInterval(old.timer);old.ws?.close()}
}
function netDialog(title,info,label,action){
 mode='help';syncMusic(true);viewMode(false);keys.clear()
 $('dialog').hidden=false;$('heading').textContent=title;$('info').textContent=info
 $('retry').hidden=true;$('back').hidden=false;$('primary').hidden=false
 $('primary').textContent=label;$('primary').onclick=action
}
function networkError(){
 const fallback=!invite&&!link?.joined
 leaveRoom()
 if(fallback){
 chooseCourse(0);$('primary').hidden=false
 beginRace()
 notify('OFFLINE • RACING BOTS',2.4)
 return
 }
 netDialog('Race unavailable',invite?'This room may have started or filled up. Try public matchmaking.':'Could not reach the race server. You can retry or race offline.',
   invite?'Join public race':'Try again',()=>{invite='';history.replaceState(null,'','/');start()})
 $('retry').hidden=false;$('retry').textContent='Play offline'
 $('retry').onclick=()=>{online=knockout=false;showType();start()}
}
$('friends').onclick=()=>{
 invite=Array.from(crypto.getRandomValues(new Uint8Array(12)),n=>n.toString(16).padStart(2,'0')).join('')
 history.replaceState(null,'','#room/'+invite);start()
}
function liveResults(room,state){
 const mine=state.grid[state.id][13],next=courses[(course+1)%courses.length]
 if(mode!=='finished'){
 mode='finished';syncMusic(true);sound(295,1199,.52,.24,'triangle')
 $('dialog').hidden=false;$('primary').hidden=$('retry').hidden=true;$('back').hidden=false
 $('touch').hidden=$('weapon').hidden=$('pause').hidden=true
 keys.clear();room.pulses=0
 if(mine&&!state.late&&!state.waiting){
 const key='tootOnlineBest'+(course||'')
 try{if(mine<(Number(localStorage.getItem(key))||Infinity))localStorage.setItem(key,mine)}catch{}
 }
 }
 const left=state.next||state.remaining
 if(room.results===left+':'+state.over)return
 room.results=left+':'+state.over
 netFrame(0,true)
 finalOrder=racers.slice().sort(raceOrder)
 finalRank=finalOrder.indexOf(racers[0])+1
 $('heading').textContent=state.waiting?'Joining next':!mine?'Time up':finalRank===1?'You won!':finalRank+icons[finalRank-1]+' place'
 $('info').innerHTML='<div class="nextRace">'+(state.over?'Next up':'Finishing')+' • '+(state.over?next:courses[course])+' <b>'+left+'s</b></div>'+
 '<div class="results">'+finalOrder.map((r,j)=>{
 const you=r.id===state.id&&!state.waiting
 return '<div class="result'+(you?' you':'')+'"><b>'+(j+1)+'</b><i style="background:'+colors[r.id]+'"></i><span>'+(you?'You':baseNames[r.id])+'</span><span>'+(r.done?format(r.done):Math.ceil(max(0,trophyDist-r.d))+' m left')+'</span></div>'
 }).join('')+'</div>'+(state.over?'Starting automatically':next+' starts after the results')
}
function joinRoom(){
 leaveRoom();audioOn();showType()
 netDialog(invite?'Friends race':'Joining race','Connecting…','',()=>{})
 $('primary').hidden=true
 const room=link={last:performance.now(),sent:0,bits:-1,pulses:0,serial:0}
 try{
 const ws=room.ws=new WebSocket(localArena?'ws://127.0.0.1:'+localPort+'/ws':'wss://turbotoot-arena.eng-tiago-silva.workers.dev/ws','toot2-'+selection+(invite?'-'+invite:''))
 ws.onclose=ws.onerror=()=>{if(link===room)networkError()}
 ws.onmessage=e=>{
 if(link!==room)return
 const state=JSON.parse(e.data)
 room.joined=true;room.last=performance.now()
 if(state.t< -2.25){
 const people=state.grid.reduce((n,r)=>n+r[1],0)
 $('heading').textContent=invite?'Friends race':'Online race'
 $('info').innerHTML='<div class="gridSeats">'+state.grid.map(([id,human])=>'<i style="background:'+colors[id]+'">'+(id===state.id?'YOU':human?'LIVE':'BOT')+'</i>').join('')+'</div><p>'+people+' online • '+(6-people)+' bots • Starting in '+Math.ceil(-state.t)+'s</p>'
 $('primary').hidden=false
 $('primary').textContent=room.copied?'Link copied!':'Copy invite link'
 $('primary').onclick=async()=>{
 const current=link
 try{await navigator.clipboard.writeText(location.href);if(link===current){current.copied=true;$('primary').textContent='Link copied!'}}
 catch{$('primary').textContent='Share this page URL'}
 }
 return
 }
 const fresh=room.state?.round!==state.round
 if(fresh){
 if(!room.state){preferred=selection;select(state.id)}
 const gasDown=keys.has('ArrowUp')
 chooseCourse(state.course);beginRace();networkRace=true
 if(gasDown)keys.add('ArrowUp')
 room.serial=0;room.results='';room.bits=-1;room.pulses=0
 $('standings').dataset.order=''
 $('toast').classList.remove('prompt')
 if(state.t>=0)notify(state.late?'JOINED • SHIELD 3s':autoDrive?courses[course]:touchUI()?'HOLD FART TO GO':'HOLD ↑ TO FART',1.7)
 }
 bufferState(room,state)
 room.state=state
 for(const [id,human] of state.grid){
 const name=baseNames[id]+(human?' • LIVE':' • BOT')
 if(drivers[id]!==name){drivers[id]=name;$('standings').dataset.order=''}
 }
 if(fresh)netFrame(0,true)
 if(state.over||state.waiting||state.grid[state.id][13]){liveResults(room,state);return}
 const time=max(0,state.t),old=mode
 mode=state.t<0?'count':'racing'
 if(old!==mode)sound(760,760,.48,.21,'square')
 if(Math.ceil(-state.t/.75)!==Math.ceil(count/.75)&&state.t<0)sound(360,360,.31,.26,'square')
 count=-state.t
 setLabel('signal',state.t<0?Math.ceil(count/.75):time<.75?'GO!':'')
 if(state.t<0)$('toast').textContent=autoDrive?'AUTO FART ON':touchUI()?'HOLD FART TO GO':'HOLD ↑ TO FART'
 const [serial,message,index,cycle]=state.own.slice(18)
 ;[held,spare,ammo,gas,boost,shield,invincible,stun,,,driftDir,charge,hop,trick,trickTime,draft,,rail]=state.own
 if(serial!==room.serial){room.serial=serial;if(!fresh){notify(message);chirp()}}
 if(index>=0)items[index].last=cycle
 }
 room.timer=setInterval(()=>{
 if(link!==room)return
 const now=performance.now()
 if(now-room.last>(room.joined?6500:3500)){networkError();return}
 if(ws.readyState!==1)return
 const input=Number(autoDrive||keys.has('ArrowUp'))+2*keys.has('ArrowDown')+4*keys.has('ArrowLeft')+8*keys.has('ArrowRight')+
 16*(keys.has('KeyC')||keys.has('ShiftLeft')||keys.has('ShiftRight'))
 if(room.bits===input&&!room.pulses&&now-room.sent<1000)return
 ws.send(String(input|room.pulses));room.sent=now;room.bits=input;room.pulses=0
 },40)
 }catch{networkError()}
}
// Run one presentation clock between 20 Hz snapshots. Correct clock drift slowly,
// without imparting the arrival jitter of each packet to the chase camera.
function bufferState(room,state){
 if(!room.frames||room.state.round!==state.round||state.t-room.cursor>.4){
 room.frames=[];room.cursor=state.t-.075;room.rate=1
 }
 const q=room.frames
 if(q.length&&state.t===q[q.length-1].t)q.pop()
 q.push(state)
 if(q.length>9)q.shift()
}
function netFrame(dt,snap=false){
 const q=link.frames,latest=link.state
 if(snap)link.cursor=latest.t-.075
 else{
 const error=latest.t-link.cursor-dt-.05
 link.rate+=(clamp(error*.9,-.05,.05)+1-link.rate)*min(1,dt*4)
 link.cursor=min(latest.t+.055,link.cursor+dt*link.rate)
 }
 const t=snap?latest.t:link.cursor
 while(q.length>2&&q[1].t<=t)q.shift()
 const prev=q[0],state=q[1]||prev
 const mix=state===prev?1:clamp((t-prev.t)/(state.t-prev.t),0,1)
 const lerp=(a,b)=>a+(b-a)*mix
 elapsed=max(0,t)
 for(const r of racers){
 const a=prev.grid[r.id],b=state.grid[r.id]
 const read=i=>lerp(a[i],b[i])
 const d=read(2)+(b[13]?0:b[4]*max(0,t-state.t))
 r.d=snap?d:max(r.d,d)
 // A fork remaps the lane coordinate. Change reference frames at the seam.
 const f=forkIndex(mod(r.d,length))
 const lane=f===forkIndex(mod(b[2],length))?b:a
 r.x=forkIndex(mod(a[2],length))===forkIndex(mod(b[2],length))?read(3):lane[3]
 r.branch=lane[5];r.speed=read(4);r.y=read(6);r.open=read(7);r.tilt=read(8)
 r.land=read(9);r.air=!!b[10];r.drift=read(11);r.zap=read(12);r.done=b[13]
 }
 const own=i=>lerp(prev.own[i],state.own[i])
 if(prev.own[7]>=state.own[7])stun=own(7)
 if(prev.own[12]>=state.own[12])hop=own(12)
 steer=own(8);slide=own(9);lean=own(16)
 if(prev.own[13]===state.own[13]&&trick===state.own[13])trickTime=own(14)
 const {k,id,...position}=racers[0]
 Object.assign(player,position)
 for(let i=0;i<state.shots.length;i++){
 const shotState=state.shots[i],old=prev.shots[i]
 const [kind,target,,,,b,dir]=shotState
 const same=old&&old[0]===kind&&old[1]===target&&old[5]===b&&old[7]<=shotState[7]
 const coord=j=>same?lerp(old[j],shotState[j]):shotState[j]
 const d=coord(2),x=coord(3),y=coord(4),f=coord(7)
 if(shots[i]?.kind!==kind){
 if(shots[i])world.remove(shots[i].m)
 const m=proj[kind].clone();world.add(m);shots[i]={m,kind}
 sound(395,84,.27,.15,'triangle')
 }
 const shot=shots[i];shot.enemy=target===selection
 place(shot.m,d,x,y+sin(f*PI)*2,b);shot.m.rotateY(dir<0?PI:0);shot.m.rotateZ(f*TAU*1.75)
 }
 while(shots.length>state.shots.length)world.remove(shots.pop().m)
 if(mode!=='racing')return
 if((sayTime-=dt)<=0)setLabel('toast','')
 lastPulse-=dt
 if((autoDrive||keys.has('ArrowUp')||boost>0)&&!keys.has('ArrowDown')&&stun<=0){
 if(lastPulse<=0)toot(boost>0?1.32:1)
 if((puffTimer-=dt)<=0){puff(player,boost>0);puffTimer=.035}
 }
 particles(dt)
}
function start(){
 $('primary').hidden=false;$('retry').textContent='Restart race';$('retry').onclick=start
 if(networkRace){select(preferred);networkRace=false}
 drivers.splice(0,6,...baseNames);$('standings').dataset.order=''
 if(online)return joinRoom()
 chooseCourse(0);beginRace()
}
function beginRace(){
 if(!renderer){
 renderer=new T.WebGLRenderer({canvas:$('world'),alpha:false,antialias:true,powerPreference:'high-performance'})
 resolution()
 }
 timings.length=0;pan=0
 if(!running){running=true;previous=0;requestAnimationFrame(frame)}
 audioOn();resetMoves();viewMode(true);mode='count';syncMusic(true);$('signal').classList.remove('finish');count=2.25;elapsed=0;boost=stun=safe=steer=slide=sayTime=wind=puffTimer=holdLock=thrustTime=0;gas=1;shield=flash=finishClock=finalRank=0;finalOrder=[]
 keys.clear();$('toast').textContent='';$('signal').textContent='3'
 const lineup=racers.slice().sort((a,b)=>mod(a.id-selection,6)-mod(b.id-selection,6))
 racers.splice(0,6,...lineup)
 for(let i=0;i<6;i++){
 const r=racers[i]
 Object.assign(r,{branch:1,d:-19+Math.floor(i/2)*7+i%2*.85,x:i%2?-2.8:2.8,speed:0,out:0,stall:0,drift:0})
 resetAir(r);r.done=0;r.zap=0;r.k.chute.visible=false;r.k.body.rotation.set(0,0,0);r.k.head.rotation.set(0,0,0)
 }
 Object.assign(player,{branch:1,x:2.8,d:-19,speed:0,done:0});resetAir(player)
 sound(360,360,.31,.26,'square');lastPulse=0
}
$('raceType').onclick=()=>{
 if(online){online=false;if(invite){invite='';history.replaceState(null,'','/')}}
 else if(!knockout)knockout=true
 else{knockout=false;online=hosted}
 showType();chirp()
}
$('start').onclick=start;$('help').onclick=()=>{audioOn();chirp();panel('help')};$('back').onclick=menu;$('pause').onclick=pause;$('retry').onclick=start
$('prev').onclick=()=>{audioOn();chirp();select(selection-1)};$('next').onclick=()=>{audioOn();chirp();select(selection+1)}
$('full').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.()
$('sound').onclick=()=>{
 mute=!mute;$('speaker').setAttribute('href',mute?'#quiet':'#audio');$('sound').setAttribute('aria-label',mute?'Unmute':'Mute')
 audioOn();if(bus)bus.gain.value=mute?0:.43;syncMusic();chirp()
}
document.addEventListener('click',e=>e.target.closest('button')?.blur())
if(!document.fullscreenEnabled)$('full').hidden=true
const keyMap={KeyW:'ArrowUp',KeyA:'ArrowLeft',KeyS:'ArrowDown',KeyD:'ArrowRight'}
function press(code){
 if(code==='Escape'||code==='KeyP'){if(mode==='help')menu();else pause();return}
 if(mode==='victory')return
 if(mode==='menu'){if(code==='ArrowLeft')$('prev').click();if(code==='ArrowRight')$('next').click();if(['Enter','Space'].includes(code))start();return}
 if(link&&code==='ArrowUp'&&(!link.state||mode==='finished')){keys.add(code);return}
 if(!$('dialog').hidden){if(!$('primary').hidden&&(code==='Enter'||code==='Space'))$('primary').click();return}
 if(!keys.has(code)&&code==='ArrowUp'){holdLock=.17;if(mode==='racing')lastPulse=0}
 if(link){
 if(['KeyC','ShiftLeft','ShiftRight'].includes(code))link.pulses|=128
 if(code==='Space')link.pulses|=32
 if(code==='KeyF'||code==='KeyX')link.pulses|=64
 keys.add(code);return
 }
 if(['KeyC','ShiftLeft','ShiftRight'].includes(code)&&!keys.has(code))stuntPress()
 keys.add(code);if(code==='Space')triggerBoost();if(code==='KeyF'||code==='KeyX')useItem()
}
onkeydown=e=>{
 let code=keyMap[e.code]||e.code
 if(e.altKey||e.metaKey||e.ctrlKey||!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Escape','KeyP','Space','Enter','KeyF','KeyX','KeyC','ShiftLeft','ShiftRight'].includes(code))return
 if(e.target.tagName==='BUTTON'&&(code==='Enter'||code==='Space'))return
 e.preventDefault();if(!e.repeat){audioOn();press(code)}
}
onkeyup=e=>keys.delete(keyMap[e.code]||e.code)
for(let b of document.querySelectorAll('[data-key]')){
 b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);audioOn();press(b.dataset.key);b.classList.add('down')}
 b.onlostpointercapture=b.onpointerup=b.onpointercancel=()=>{keys.delete(b.dataset.key);b.classList.remove('down')}
}
onblur=()=>{keys.clear();if(link)return;if(mode==='racing'||mode==='count')pause()}
document.onvisibilitychange=()=>{if(document.hidden)onblur()}
function laneChoice(r,old,me){
 const s=mod(r.d,length)
 for(let j=0;j<forks.length;j++){
 const d=forks[j]
 if(s>=d&&s-(r.d-old)<d){
 r.branch=r.x<0?-1:1
 r.x=clamp((r.x-r.branch*4.5)*1.6,-6.8,6.8)
 if(me){slide=0;notify(highRoad(s,r.branch)?'SKY BRIDGE!':'TURBO TUBE!',.66);sound(430,978,.26,.12,'triangle')}
 }
 if(s>=d+B&&s-(r.d-old)<d+B){
 r.x=clamp(r.branch*4.5+r.x*.5,-7.3,7.3)
 r.branch=1
 }
 }
}
function sameRoute(a,b){
 return a.branch===b.branch||forkIndex(mod(a.d,length))<0||forkIndex(mod(b.d,length))<0
}
function cue(s){
 for(let f of forks)if(s>=f-131&&s<f)return '←  PICK A SIDE  →'
 if(inside(s,L-56,after))return 'LOOP DE LOOP'
 if(inside(s,south+24,south+helix-24))return ['CORKSCREW','SKY SLALOM','DOUBLE ROLL'][course]
 return ''
}

// One stunt input controls a powerslide, a rail ride, or an aerial spin.
let driftDir=0,charge=0,hop=0,trick=0,trickTime=0,draft=0,draftLock=0,lean=0,rail=0,ride=0,tail=0
let knockout=false,stage=0,cutOut=false,spare=''
const sparkColors=['#fff5c3','#43e7ff','#ff9c24','#fa55ff']
const tier=()=>charge>=1.36?3:charge>=.81?2:charge>=.38?1:0
function resetMoves(){
 driftDir=charge=hop=trick=trickTime=draft=draftLock=lean=rail=ride=tail=stage=0
 cutOut=false;spare=''
}
function thrust(label,seconds){
 boost=max(boost,seconds);player.speed=max(91,player.speed)
 notify(label,.63);toot(1.39)
 sound(440,1210,.24,.14,'triangle')
}
function stuntPress(){
 if(mode!=='racing'||stun>0)return
 if(player.air){
 if(!trick&&player.y>1.3){trick=steer<0?-1:1;trickTime=0;sound(530,1530,.32,.17);notify('SPIN!',.52)}
 }else if(player.speed>18){hop=.29;sound(211,552,.21,.16,'triangle')}
}
function moves(dt,p,turn,brake,sector){
 const pressed=keys.has('KeyC')||keys.has('ShiftLeft')||keys.has('ShiftRight')
 hop=max(0,hop-dt);draftLock-=dt;tail-=dt
 if(trick)trickTime+=dt
 const can=pressed&&!p.air&&p.speed>22&&!brake&&stun<=0
 const grind=can&&inside(sector,L-12,after-5)
 if(rail&&(!grind||turn===-rail)){
 if(ride>.28&&stun<=0&&!brake)thrust('RAIL BOOST!',.92)
 slide=-rail*10;rail=ride=0
 }
 if(!rail&&grind&&abs(p.x)>6.42&&turn===Math.sign(p.x)){
 rail=turn;ride=0;charge=driftDir=0;notify('RAIL RIDE!',.66)
 }
 if(rail){
 ride+=dt
 p.x+=(rail*7.66-p.x)*min(1,dt*17)
 slide=0
 }else if(can){
 if(turn&&!driftDir){driftDir=turn;hop=.29}
 if(driftDir){
 const old=tier()
 charge=min(1.55,charge+dt*(turn===driftDir?1.32:turn?.47:.82))
 if(tier()!==old)sound(410+tier()*191,755+tier()*230,.18,.16)
 }
 }else if(driftDir){
 const n=tier()
 if(n&&stun<=0&&!brake)thrust(['','DRIFT BOOST!','SUPER DRIFT!','MEGA DRIFT!'][n],[0,.49,.93,1.45][n])
 charge=driftDir=0
 }
 lean+=((rail?rail*.47:driftDir)-lean)*(1-Math.exp(-dt*12))
 if((rail||driftDir)&&tail<=0){
 tail=.041
 for(let side of [-1,1])scatter(at(p.d-1.25,p.x+side*1.22,.39+(rail?.78:0),p.branch),rail?'#00ffeb':sparkColors[tier()],3,true)
 }
 const inWake=!p.air&&!brake&&p.speed>29&&stun<=0&&boost<=0&&draftLock<0&&racers.slice(1).some(r=>!r.done&&!r.out&&sameRoute(p,r)&&r.d-p.d>3&&r.d-p.d<23&&abs(r.x-p.x)<2.33&&abs(p.y-r.y)<2)
 draft=clamp(draft+dt*(inWake?1:-2.7),0,.76)
 if(draft>=.76){draft=0;draftLock=3;thrust('SLIPSTREAM!',.8)}
}
function checkCut(){
 if(!knockout||stage>=2)return
 const line=(stage+1)*length,limit=4-stage*2
 const order=racers.filter(r=>!r.out).sort((a,b)=>b.d-a.d)
 if(order[limit-1].d<line)return
 stage++
 for(let [i,r] of order.entries())if(i>=limit){
 r.out=i+1;r.k.root.visible=false
 }
 if(racers[0].out){
 racers[0].k.root.visible=true;cutOut=true;finish()
 }else{
 notify(stage===1?'TOP FOUR!':'FINAL DUEL!',1.15)
 sound(510,1450,.34,.19,'triangle')
 }
}
function raceOrder(a,b){
 return (a.out||0)-(b.out||0)||(a.done||Infinity)-(b.done||Infinity)||b.d-a.d
}

const lap=()=>clamp(1+Math.floor(player.d/length),1,laps)
function sim(dt){
 if(mode==='count'){
 $('toast').classList.add('prompt')
 if(sayTime>0)$('toast').textContent='OFFLINE • RACING BOTS'
 else if(count>0.3)$('toast').textContent=(autoDrive||keys.has('ArrowUp'))?'':(touchUI()?'HOLD FART TO GO':'HOLD ↑ TO FART')
 else $('toast').textContent=''
 const old=Math.ceil(count/.75);count-=dt
 if(Math.ceil(count/.75)!==old){
 if(count>0){$('signal').textContent=Math.ceil(count/.75);sound(360,360,.31,.26,'square')}
 else{mode='racing';$('toast').classList.remove('prompt');$('signal').textContent='GO!';sound(760,760,.48,.21,'square')}
 }
 return
 }
 elapsed+=dt;shield-=dt;flash-=dt;holdLock-=dt;boost-=dt;safe-=dt;stun-=dt;lastPulse-=dt
 if(elapsed>.75)$('signal').textContent=''
 if((sayTime-=dt)<=0)$('toast').textContent=''
 const p=player,brake=keys.has('ArrowDown'),acc=(autoDrive||keys.has('ArrowUp')||holdLock>0||boost>0)&&!brake&&stun<=0
 const turn=Number(keys.has('ArrowRight'))-Number(keys.has('ArrowLeft'))
 steer+=(turn-steer)*(1-Math.exp(-dt*12))
 const sector=mod(p.d,length),toss=zone(sector)
 moves(dt,p,turn,brake,sector)
 const bend=toss==='road'||course===1&&toss==='roll'?(path(p.d+4,1,course).yaw-path(p.d-4,1,course).yaw)/8:0
 const bendForce=abs(bend)<.05?-bend:0
 const off=abs(p.x)>7.1&&!p.air&&!rail,limit=boost>0?117:rail?108:invincible>0?96:off?59:83
 if(acc){
 thrustTime+=dt
 if(lastPulse<=0)toot(boost>0?1.32:1)
 p.speed+=dt*(p.speed<limit?(boost>0?96:62)*(1-.47*p.speed/limit)+sin(thrustTime*31)*5:-min(60,6*(p.speed-limit)))
 }else{thrustTime=0;p.speed=max(0,p.speed-dt*(brake?74:stun>0?14:12))}
 gas=min(1,gas+dt*.043*min(1,p.speed/25))
 let target=(driftDir?steer*6.6+driftDir*1.6:steer*(p.air?15:19))*min(1,p.speed/15)+clamp(bendForce*p.speed*p.speed*(p.air?.019:.092),-6.7,6.7)
 slide+=((stun>0||rail?0:target)-slide)*(1-Math.exp(-dt*8.6))
 p.x+=dt*slide
 if(abs(p.x)>8.06){p.x=Math.sign(p.x)*8.06;slide=-Math.sign(p.x)*9;if(safe<0&&!p.air&&shield<=0&&invincible<=0){charge=driftDir=0;p.speed*=.83;safe=.76;sound(120,32,.24,.31,'triangle')}}
 let oldLap=lap(),oldD=p.d
 p.d+=dt*p.speed*(1-.038*abs(steer))*clamp(1-bendForce*p.x,.9,1.1)
 laneChoice(p,oldD,true)
 jump(p,oldD,dt,true);flyThrough(p,oldD)
 if(rail)p.y=.81
 if(trick&&!p.air){
 if(trickTime>=.32&&stun<=0)thrust('TRICK BOOST!',1.03)
 trick=0
 }
 if(lap()!==oldLap)notify(lap()===3?'FINAL LAP!':'LAP 2!',1.1)
 for(let it of items){
 const cycle=Math.floor((p.d-it.d+length*.5)/length),gap=p.d-it.d-cycle*length
 if((forkIndex(it.d)>=0&&it.b!==p.branch)||p.air||cycle<0||it.row.last===cycle||gap< -1.5||gap>1.5||abs(p.x-it.x)>(it.kind==='bean'?1.88:gear[it.kind]?2.4:2.35))continue
 if(gear[it.kind]&&held&&spare)continue
 if(it.kind==='crown'&&(held==='crown'||spare==='crown'||invincible>0))continue
 it.last=it.row.last=cycle
 if(pickupColors[it.kind])scatter(at(it.d,it.x,1.9,it.b),pickupColors[it.kind][1],18)
 if(powers[it.kind]){
 it.m.visible=false
 if(gear[it.kind]){grab(it.kind)}
 else if(it.kind==='shield'){shield=shieldSeconds;notify('BUBBLE SHIELD!');sound(284,1370,.41,.19)}
 else lightning()
 }else if(it.kind==='bean'){
 gas=1;it.m.visible=false;notify('BOOST READY!');sound(720,1460,.28,.22)
 }else if(it.kind==='pad'){boost=max(boost,.88);notify('TURBO!',.55);toot(1.4)}
 else if(safe<0&&boost<0&&shield<=0&&invincible<=0){
 stun=.59;safe=1.15;p.speed*=.63;slide*=-1;notify('SLIP!',.66);sound(770,78,.6,.18,'triangle')
 }
 }
 Object.assign(racers[0],player)
 for(let i=1;i<6;i++){
 const r=racers[i];if(r.out)continue;r.stall-=dt;r.zap-=dt
 if(r.done){
 r.d=min(trophyDist+70,r.d+dt*r.speed)
 if(r.d>=trophyDist+70)r.k.root.visible=false
 continue
 }
 const prior=r.d
 const lead=r.d-p.d
 const goal=clamp(68.9+i*2.48-lead*.215+sin(elapsed*1.6+i*34)*4.3+max(0,p.speed-83)*.72,48,112)
 r.speed+=clamp((r.stall>0?38:goal)-r.speed,-53*dt,(37+i*2.9)*dt)
 let lane=sin(i*3.1+r.d*.017+i*.7)*4.41
 for(const f of forks){let ahead=f-mod(r.d,length);if(ahead<105&&ahead>0)lane=(i+Math.floor(r.d/length))%2?4:-4}
 for(let j=0;j<6;j++){
 const other=racers[j];if(j===i||!sameRoute(r,other)||other.done||other.out||other.d<r.d||other.d-r.d>8||abs(other.x-r.x)>3.15)continue
 lane+=r.x>other.x?3.7:-3.7
 }
 r.drift+=(clamp((lane-r.x)*1.85,-6,6)-r.drift)*dt*6
 r.x=clamp(r.x+r.drift*dt,-6.5,6.5);r.d+=dt*r.speed
 laneChoice(r,prior,false);jump(r,prior,dt,false)
 if(r.d>=trophyDist){r.done=elapsed-dt*(r.d-trophyDist)/max(.001,r.d-prior);continue}
 if(sameRoute(r,p)&&abs(r.y-p.y)<2.35&&abs(r.d-p.d)<3.27&&abs(p.x-r.x)<2.57&&safe<0&&stun<0){
 let dir=p.x>=r.x?1:-1
 if(invincible>0||shield>0||boost>0||r.d<=p.d){r.stall=1.15;r.speed*=.6;r.x=clamp(r.x-dir*1.8,-7,7)}
 else{p.speed*=.81;slide=dir*12;p.x+=.39*dir;r.x-=dir*.64}
 safe=.52;sound(138,35,.23,.27,'triangle')
 }
 }
 checkCut();if(cutOut)return
 battle(dt)
 puffTimer-=dt
 if(puffTimer<=0){
 if(acc){puff(p,boost>0);puff(p,boost>0)}
 for(let i=1;i<6;i++){let r=racers[i];if(!r.done&&!r.out&&abs(r.d-p.d)<41&&Math.random()<.54)puff(r,false,true)}
 puffTimer=boost>0?.018:.027
 }
 particles(dt)
 if(p.d>=trophyDist){elapsed-=(p.d-trophyDist)/max(.01,p.d-oldD)*dt;racers[0].done=elapsed;finish()}
}
const map=$('map').getContext('2d')
let roadMap
function chooseCourse(c){
 if(course===c)return
 course=c
 jumps.splice(0,3,...courseJumps(c))
 layRoad();layRamps();drawMap()
 loopEdges.scale.y=[32,43,26][c]/32
 spinners.forEach((g,i)=>place(g,south+36+i*30,0,3.8))
 bonus.forEach((g,i)=>g.d=jumps[i]+65)
 for(const it of items){
 it.x=pickupLane(c,it.d,it.i)
 place(it.m,it.d,it.x,it.y,it.b)
 }
 world.fog.color.set([0xfff9d9,0xffbe88,0xb7baff][c])
 dome.material.color.set([0xffffff,0xff9278,0xbd96ff][c])
 terrain.children[0].material.color.set([0xffffff,0xffc190,0x88d7ff][c])
}
function mapCoord(d,b=1){
 const p=at(d,0,0,b)
 return [65+p.x*.64,209+p.z*.64]
}
function drawMap(){
roadMap=new Path2D()
for(let [s,e,b] of tracks){
 roadMap.moveTo(...mapCoord(s+.005,b))
 for(let i=1;i<=128;i++)roadMap.lineTo(...mapCoord(s+(e-s)*i/128-.005,b))
}
}
drawMap()
function setLabel(id,value){
 const el=$(id);value=String(value)
 if(el.textContent!==value)el.textContent=value
}
let nextMap=0
function hud(){
 const pos=finalRank||rank(),speed=Math.round(player.speed*3.6)
 if($('rank').dataset.pos!=pos){$('rank').innerHTML=pos+'<small>'+icons[pos-1].toUpperCase()+'</small>';$('rank').dataset.pos=pos}
 const order=finalOrder.length?finalOrder:[...racers].sort(raceOrder)
 const sequence=order.map(r=>r.id+'_'+r.out).join('')+'-'+selection
 if($('standings').dataset.order!==sequence){
 $('standings').dataset.order=sequence
 $('standings').innerHTML=order.filter(r=>!r.out).map((r,j)=>'<div class="'+(r.id===selection?'mine':'')+'">'+(j+1)+'<i style="background:'+colors[r.id]+'"></i>'+(r.id===selection?'You':drivers[r.id])+'</div>').join('')
 }
 setLabel('lap','LAP '+lap()+' / 3')
 setLabel('timer',link?.state?courses[course]+' • '+(link.state.remaining<=18?link.state.remaining+'s left':format(elapsed)):format(elapsed))
 if($('speed').dataset.n!=speed){$('speed').innerHTML=speed+' <small>KM/H</small>';$('speed').dataset.n=speed}
 $('bar').style.transform='scaleX('+gas+')'
 setLabel('boostLabel',gas>=.999?(touchUI()?'BOOST READY':'SPACE  •  BOOST'):'SUPER FART')
 const n=tier()
 setLabel('stunt',player.air?'TRICK':'DRIFT')
 $('stunt').style.background=rail?'#40ffff':driftDir?sparkColors[n]:'#68e2ff'
 $('status').style.color=driftDir?sparkColors[n]:'#96faff'
 setLabel('status',(rail?'RAIL RIDE':driftDir?('DRIFT '+(n?'★'.repeat(n):'...')):draft>.14?'DRAFTING':player.air&&!trick?(touchUI()?'TAP TRICK':'C  •  TRICK'):knockout&&stage<2?'STAY IN TOP '+(4-2*stage):'')||cue(mod(player.d,length))||(shield>0?'SHIELD  '+Math.ceil(shield)+'s':player.air?'GLIDING':lap()===3&&player.d>trophyDist-180&&player.d<trophyDist?Math.ceil(trophyDist-player.d)+' m TO FINISH':''))
 if(elapsed<nextMap&&nextMap-elapsed<.06)return
 nextMap=elapsed+.05
 map.clearRect(0,0,400,320);map.lineJoin='round'
 map.lineWidth=23;map.strokeStyle='#261d38bb';map.stroke(roadMap)
 map.lineWidth=11;map.strokeStyle='#fffbec';map.stroke(roadMap)
 map.fillStyle=ink;map.fillRect(51,205,28,8)
 for(let d of jumps){let a=at(d);map.fillStyle='#ffae13';map.fillRect(58+a.x*.64,202+a.z*.64,14,14)}
 for(let i=5;i>=0;i--){
 let r=racers[i];if(r.out)continue;let a=at(r.done?0:r.d,0,0,r.branch)
 map.fillStyle=colors[r.id];map.strokeStyle=i?ink:'#fff';map.lineWidth=i?4:6;map.beginPath();map.arc(65+a.x*.64,209+a.z*.64,i?9:15,0,TAU);map.fill();map.stroke()
 }
}
const fx=$('fx').getContext('2d')
function race(t,dt){
 for(let {sign,station} of boards)sign.visible=mod(player.d-station,length)>24
 arch.visible=mod(player.d,length)<1.9||mod(player.d,length)>25||finalRank>0
 for(let g of bonus){
 g.gate.visible=player.d-g.last*length-g.d>44||g.last<0
 place(g.gate,g.d,g.x,6.34)
 g.hoop.rotation.z=t*1.98
 }
 for(const hub of rotors)hub.rotation.z=t*1.65
 if(startBoard){startBoard.visible=player.d<10;finishBoard.visible=!startBoard.visible}
 if(mode==='victory'){
 finishClock+=dt;particles(dt*.42)
 $('signal').classList.add('finish')
 for(const r of racers.slice(1))if(r.k.root.visible)r.d+=dt*3.1
 racers[0].d=finishD+min(5,finishClock*5.2)
 if(finishClock>1.93)panel('finished')
 }
 for(let [i,r] of racers.entries()){
 let k=r.k
 if(i){
 const behind=player.d-r.d
 // Keep overtaken drivers clear of the chase camera.
 k.root.visible=!r.out&&behind>-210&&behind<8&&(!r.done||r.d<trophyDist+70)&&(behind<2.6||abs(r.x-player.x)>2.85)
 if(!k.root.visible)continue
 }
 place(k.root,r.d,r.x,.04,r.branch)
 k.root.rotateY(PI-(i?r.drift*.031:steer*.211+slide*.009+lean*.43))
 if(!i&&trick)k.root.rotateY(trick*TAU*smooth(trickTime/.55))
 if(!i&&stun>0)k.root.rotateY(TAU*stun/.59)
 k.body.rotation.z=i?-r.drift*.009:-steer*.105-lean*.112
 k.body.rotation.x=r.tilt
 k.body.position.y=r.y+(!i&&!r.air?.41*sin(PI*hop/.29):0)-.125*sin(PI*r.land/.28)+.018*sin(elapsed*31+i)*r.speed/40
 if(i&&r.zap>0)k.root.rotateY(TAU*r.zap/1.14)
 k.chute.visible=r.open>.015
 if(k.chute.visible){
 k.chute.position.y=r.y;k.chute.rotation.z=.036*sin(t*5+i)-.012*r.drift
 const width=i?r.open*(.82-.21*clamp((player.d-r.d)/4,0,1)):r.open
 k.chute.scale.set(width,.44+.56*r.open,width)
 }
 k.head.rotation.z=i?0:-steer*.125;k.head.rotation.y=i?0:finalRank?PI*clamp(finishClock*2,0,1):steer*.25+PI*clamp(min((2.15-boost)*5,(boost-1.22)*4),0,1)
 }
 renderGear(t)
 shieldOrb.visible=shield>0&&invincible<=0
 if(shieldOrb.visible){place(shieldOrb,player.d,player.x,player.y+1.53,player.branch); bubble.opacity=.145+.053*sin(t*8)}
 for(const it of items){
 const gap=mod(it.d-player.d+length*.5,length)-length*.5
 it.m.visible=gap>-6&&gap<166&&(it.last<0||!powers[it.kind]&&it.kind!=='bean'||player.d-it.d-it.last*length>44)
 if(it.m.visible&&(it.kind==='bean'||powers[it.kind]))animatePrize(it,t,gap)
 }
 let pull=cutOut?smooth(finishClock*.56):clamp((player.d-trophyDist+60)/60,0,1),p=racers[0],fly=clamp(p.y/4.5,0,1),s=mod(p.d,length)
 const f=frameAt(p.d,p.branch)
 const depth=10.72+3.6*fly+9*pull+.78*abs(lean)+wind*.48
 wind+=((boost>0?1:0)-wind)*min(1,dt*6)
 const head=f.p.clone().addScaledVector(f.right,p.x*f.w)
 const lift=5.81+1.6*pull+p.y*.92+1.64*fly+.18*wind
 eye.position.copy(head).addScaledVector(f.t,-depth).addScaledVector(f.up,lift).addScaledVector(f.right,-p.x*(.12+.4*pull)-lean*1.05)
 eye.up.copy(f.up)
 const aim=head.clone().addScaledVector(f.up,2.34+fly*.57+p.y*.88).addScaledVector(f.t,2)
 const look=p.d+min(19,p.speed*.21)
 const ahead=forkIndex(mod(look,length))===forkIndex(s)?at(look,p.x,0,p.branch).sub(head).dot(f.right):0
 pan+=(clamp(ahead*.31,-1.45,1.45)-pan)*(1-Math.exp(-dt*17))
 aim.addScaledVector(f.right,pan+lean*.64)
 eye.lookAt(aim)
 eye.rotateZ(-steer*.026-lean*.049)
 eye.fov=(mobile?75:57)+fly*6+wind*8+player.speed*.071;eye.updateProjectionMatrix()
 lights.offset.y=-t*1.6
 spinners.forEach((g,i)=>g.rotateZ(dt*(i%2?.87:-.87)))

 sky.position.copy(eye.position);renderer.render(world,eye)
 hud()
 fx.clearRect(0,0,W,H)
 const streaks=max(wind,draft*.9,rail?.6:0,.21*smooth((player.speed-65)/20))
 if(streaks>.05&&!finalRank){
 fx.save();fx.translate(W*.5,H*.4);fx.scale(W,H);fx.fillStyle='rgba(255,255,209,'+streaks*.71+')'
 for(let i=0;i<48;i++){
 const a=i*TAU/48,r=.34+.32*mod(i*.347+t*2.7,1)
 fx.beginPath();fx.moveTo(cos(a)*r,sin(a)*r);fx.lineTo(cos(a+.009)*(r+.162),sin(a+.009)*(r+.162));fx.lineTo(cos(a-.009)*(r+.162),sin(a-.009)*(r+.162));fx.fill()
 }
 fx.restore()
 }
 overlays(t)
}
let running=false,previous=0,painted=0,pan=0
const diagnostic=typeof location!=='undefined'&&location.hash==='#diagnostics'
const timings=[]
function trackFrame(ms){
 if(ms<=0)return
 timings.push(ms)
 if(timings.length<120)return
 timings.sort((a,b)=>a-b)
 const median=timings[60],slow=timings[113]
 if(diagnostic)console.info('Toot frames',JSON.stringify({median,p95:slow,triangles:renderer.info.render.triangles,quality}))
 timings.length=0
 if(median>20&&quality>.7){quality=max(.7,quality-.15);resolution()}
}
function frame(ms){
 if(mode==='menu'||mode==='help'){running=false;return}
 requestAnimationFrame(frame)
 if((mode==='pause'||mode==='finished')&&ms-painted<50)return
 painted=ms
 if(mode==='racing'&&previous)trackFrame(ms-previous)
 const dt=previous?clamp((ms-previous)*.001,0,.1):0;previous=ms
 let left=dt
 if(link?.state){if(mode!=='finished')netFrame(dt)}
 else while(left>0&&(mode==='racing'||mode==='count')){let sub=min(left,1/90);sim(sub);left-=sub}
 race(elapsed,mode==='pause'?0:dt)
}
menu()
}

const preparation=buildGame()
function prepare(event){
 const until=performance.now()+6
 do{
 if(preparation.next().done){
 for(const type of inputs)document.removeEventListener(type,prepare,true)
 return
 }
 }while(event||performance.now()<until)
 setTimeout(prepare,0)
}
// Finish on demand if the player acts before background preparation completes.
const inputs=['pointerdown','keydown','click']
for(const type of inputs)document.addEventListener(type,prepare,true)
prepare()
