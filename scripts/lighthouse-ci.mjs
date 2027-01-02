import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

if (process.env.GITHUB_ACTIONS !== 'true' || process.env.GITHUB_REPOSITORY !== 'tsilva/turbotoot') {
  throw Error('Run the production audit from the GitHub Actions workflow.')
}
execFileSync('pnpm', ['install', '--frozen-lockfile', '--ignore-scripts'], {
  cwd: fileURLToPath(new URL('./lighthouse/', import.meta.url)), stdio:'inherit'
})
const {runAudit} = await import('./lighthouse/audit.mjs')
await runAudit()
