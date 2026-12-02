import { mkdir, writeFile, access, readFile, copyFile } from 'node:fs/promises'
import { resolve, join, basename } from 'node:path'
import { randomBytes, createHash } from 'node:crypto'
import { run, requireVersion, runtime } from './runtime.mjs'

const home = runtime().env.DSH_HOME
await requireVersion()
const packages = ['AI_KNOWLEDGE_PACKAGE', 'AI_FINANCE_PACKAGE', 'AI_VIS_PACKAGE'].map(name => {
  if (!process.env[name]) throw new Error(`${name} must point to an existing .tgz package`)
  return resolve(process.env[name])
})
for (const file of packages) await access(file)
await mkdir(home, { recursive: true })
try { await writeFile(join(home, 'history-token'), randomBytes(32).toString('hex'), { flag: 'wx', mode: 0o600 }) }
catch (error) { if (error.code !== 'EEXIST') throw error }
// pnpm caches file: tarballs by path. Content-addressed names also support local
// rebuilds of the same plugin version without silently retaining old code.
const cache = join(home, 'plugin-packages')
await mkdir(cache, { recursive: true })
for (const file of packages) {
  const digest = createHash('sha256').update(await readFile(file)).digest('hex')
  const cached = join(cache, `${basename(file, '.tgz')}-${digest}.tgz`)
  if (file !== cached) await copyFile(file, cached)
  await run(['plugin', '--profile', 'web', 'add', cached, '--offline', '--ignore-scripts', '--store-dir', join(home, 'pnpm-store')])
}
console.log('Installed knowledge, finance and visualization plugins into the dedicated web profile.')
