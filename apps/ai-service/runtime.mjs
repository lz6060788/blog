import { spawn } from 'node:child_process'
import { resolve, join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const root = fileURLToPath(new URL('.', import.meta.url))
export function runtime(env = process.env) {
  // Never silently use the user's default DSH_HOME or patch the desktop profile.
  if (!env.DSH_HOME) throw new Error('Set DSH_HOME to a dedicated AI workspace directory')
  const home = resolve(env.DSH_HOME)
  if (env.DSH_INSTALL_DIR) {
    return { command: join(env.DSH_INSTALL_DIR, 'DeepSeek Harness.exe'), prefix: ['--expose-internals', join(env.DSH_INSTALL_DIR, 'resources/app.asar/dsh/node_modules/@deepseek-ai/dsh-desktop-host/lib/cli.js')], env: { ...env, DSH_HOME: home, ELECTRON_RUN_AS_NODE: '1' } }
  }
  if (!env.DSH_CLI_JS) throw new Error('Set DSH_INSTALL_DIR (Windows desktop runtime) or DSH_CLI_JS (standalone CLI bin.js)')
  return { command: process.execPath, prefix: [resolve(env.DSH_CLI_JS)], env: { ...env, DSH_HOME: home } }
}
export async function run(args, { capture = false } = {}) {
  const config = runtime()
  return new Promise((resolveRun, reject) => {
    const child = spawn(config.command, [...config.prefix, ...args], { cwd: root, env: config.env, windowsHide: true, stdio: capture ? ['ignore', 'pipe', 'pipe'] : 'inherit' })
    let output = ''
    if (capture) { child.stdout.on('data', chunk => { output += chunk }); child.stderr.on('data', chunk => { output += chunk }) }
    child.on('error', reject)
    child.on('close', code => code === 0 ? resolveRun(output.trim()) : reject(new Error(`DSH command failed (${code}): ${capture ? output.replace(/([?&]token=)[^\s]+/g, '$1[redacted]') : 'see local process output'}`)))
  })
}
export async function requireVersion() {
  const version = await run(['--version'], { capture: true })
  if (version !== '0.2.1-rc.3') throw new Error(`Expected DSH 0.2.1-rc.3; received ${version}`)
}
