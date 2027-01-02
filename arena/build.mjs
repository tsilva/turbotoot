// Bundle the same racing rules as the offline game without shipping any renderer to the Worker.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {buildSync} from 'esbuild'
const game=readFileSync('game.js','utf8')
function part(begin,end){
  const first=game.indexOf(begin), last=game.indexOf(end,first+1)
  if(first<0||last<=first||game.lastIndexOf(begin)!==first)throw Error('Missing or ambiguous game section '+begin)
  return game.slice(first,last)
}
const rules=[
  part('const smooth=t=>','// Build a continuous local frame'),
  part('function highRoad(','\n'),
  part('function resetAir(','function jump('),
  part('function sameRoute(','function cue('),
  part('const rampLen=','\n'),
  part('const crownSeconds=','\n')
].join('\n')
const seat=[
  part('function jump(','const pickupColors'),
  part('function laneChoice(','function sameRoute('),
  part('prizeRow(22,','const crownSeconds='),
  part('function flyThrough(','const rampLen='),
  part('function grab(','function launch('),
  part('function triggerBoost(','function format('),
  part('let driftDir=','function checkCut('),
  part('const lap=()=>','function sim('),
  'function drive(dt){',
  part(' elapsed+=dt;shield-=dt;', ' Object.assign(racers[0],player)'),
  '}'
].join('\n')
const revision=process.env.GITHUB_SHA||'local'
if(!/^(local|[0-9a-f]{40})$/.test(revision))throw Error('Invalid revision')
const src=readFileSync('arena/worker.mjs','utf8').replace('// COURSE RULES',()=>rules).replace('// DRIVER RULES',()=>seat)
mkdirSync('dist/arena',{recursive:true})
const result=buildSync({stdin:{contents:src,resolveDir:process.cwd()},bundle:true,format:'esm',platform:'neutral',
  define:{REVISION:JSON.stringify(revision)},write:false,external:['cloudflare:workers'],target:'es2022'})
writeFileSync('dist/arena/arena.mjs',result.outputFiles[0].contents)
