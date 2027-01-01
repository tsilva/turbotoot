const fs=require('node:fs'),bundle=require('esbuild').buildSync({entryPoints:['game.js'],bundle:true,minify:true,write:false,legalComments:'none'}).outputFiles[0].text
const read=(path,fmt='utf8')=>fs.readFileSync(path,fmt)
let html=read('game.html').replace('SCRIPT_HERE',()=>bundle.replaceAll('</script','<\\/script'))
html=html.replace('FART_SAMPLES',read('farts.wav','base64'))
html=html.replace('RACE_MUSIC',read('race.mp3','base64'))
let licenses=read('node_modules/three/LICENSE')
for(const [font,weight] of [['lilita-one',400],['nunito',900]]){
 let p='node_modules/@fontsource/'+font+'/'
 html=html.replace(font+'_BASE64',read(p+'files/'+font+'-latin-'+weight+'-normal.woff2','base64'))
 licenses+='\n'+read(p+'LICENSE')
}
fs.mkdirSync('dist',{recursive:true});fs.writeFileSync('dist/index.html',html+'\n<!--\n'+licenses+'\n-->')
