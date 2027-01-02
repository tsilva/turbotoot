const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const {execFileSync} = require('node:child_process')
const esbuild = require('esbuild')

module.exports = function monitored(sounds, music, license) {
  const {GITHUB_SHA, RUNNER_TEMP, DELIVERY_ACTIONS, PUBLIC_GA_MEASUREMENT_ID, PUBLIC_SENTRY_DSN} = process.env
  assert.ok(path.isAbsolute(DELIVERY_ACTIONS) && path.isAbsolute(RUNNER_TEMP))
  assert.match(GITHUB_SHA, /^[a-f0-9]{40}$/)
  assert.match(PUBLIC_SENTRY_DSN, /^https:\/\/[a-f0-9]+@o\d+\.ingest\.de\.sentry\.io\/\d+$/)
  assert.match(PUBLIC_GA_MEASUREMENT_ID, /^G-[A-Z0-9]{8,16}$/)
  execFileSync(process.execPath, [path.join(__dirname, 'monitor-check.cjs')], {
    env:{DELIVERY_ACTIONS}, stdio:'inherit', timeout:15000
  })
  const tools = path.join(DELIVERY_ACTIONS,'sentry-browser-assets')
  const scratch = path.join(RUNNER_TEMP, 'sentry-browser-assets')
  fs.mkdirSync(scratch, {mode:0o700})
  const js = path.join(scratch,'game.js')
  const source = fs.readFileSync('game.js','utf8').replace('FART_SAMPLES',sounds).replace('RACE_MUSIC',music)
  esbuild.buildSync({
    stdin:{ contents:"import './scripts/monitor.js'\n" + source, sourcefile:'game.js', resolveDir:process.cwd() },
    outfile:js, bundle:true, minify:true, legalComments:'inline', sourcemap:'external',
    nodePaths:[path.join(tools,'node_modules')],
    banner:{js:'/*!\n' + license + '\n*/'},
    define:{
      PUBLIC_GA_MEASUREMENT_ID:JSON.stringify(PUBLIC_GA_MEASUREMENT_ID),
      PUBLIC_SENTRY_DSN:JSON.stringify(PUBLIC_SENTRY_DSN),
      GAME_REVISION:JSON.stringify(GITHUB_SHA),
      __SENTRY_DEBUG__:'false', __SENTRY_TRACING__:'false'
    }
  })
  execFileSync(path.join(tools,'node_modules/.bin/sentry-cli'),['sourcemaps','inject',scratch],{
    env:{PATH:process.env.PATH,HOME:RUNNER_TEMP}, cwd:scratch
  })
  const code=fs.readFileSync(js,'utf8')
  assert.match(code,/^\/\/# debugId=[0-9a-f-]{36}$/m)
  assert.doesNotMatch(code,/^\/\/# sourceMappingURL=/m)
  return code
}
