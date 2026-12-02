import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { run, requireVersion, runtime } from './runtime.mjs'
import { loadModelConfig } from './src/model-config.mjs'
import { runtimePatch } from './src/composition.mjs'

const home = runtime().env.DSH_HOME
await requireVersion()
if (!process.env.AI_AUTH_SECRET || process.env.AI_AUTH_SECRET.length < 32) throw new Error('Set AI_AUTH_SECRET to the same dedicated signing secret as the blog')
process.env.AI_WORKSPACE_DIRECTORY = resolve(process.env.AI_WORKSPACE_DIRECTORY || join(home, 'workspace'))
await mkdir(process.env.AI_WORKSPACE_DIRECTORY, { recursive: true })
try {
  const imported = JSON.parse(await readFile(join(home, 'history-import.json'), 'utf8'))
  if (!imported.verified) throw new Error('History import is incomplete; preserve this home and retry into a new home')
} catch (error) { if (error.code !== 'ENOENT') throw error }
const workspaces = JSON.parse(process.env.AI_HISTORY_WORKSPACES || '[]')
if (!Array.isArray(workspaces) || !workspaces.length || workspaces.some(path => typeof path !== 'string' || !path)) throw new Error('Set AI_HISTORY_WORKSPACES to a JSON array of exact allowed workspace paths')
process.env.AI_HISTORY_WORKSPACES = JSON.stringify([...new Set([...workspaces, process.env.AI_WORKSPACE_DIRECTORY])])
const model = process.env.AI_MODEL_SOURCE_HOME
  ? await loadModelConfig(process.env.AI_MODEL_SOURCE_HOME, process.env.AI_MODEL_SOURCE_PROFILE || 'desktop')
  : undefined
if (model) Object.assign(process.env, model.environment)
const blog = new URL(process.env.BLOG_KNOWLEDGE_URL || '')
if (blog.username || blog.password || blog.search || blog.hash || !['https:', 'http:'].includes(blog.protocol)) throw new Error('Invalid BLOG_KNOWLEDGE_URL')
if (blog.protocol === 'http:' && !['127.0.0.1', 'localhost', 'blog'].includes(blog.hostname)) throw new Error('Remote blog MCP requires HTTPS; plain HTTP is limited to loopback or the Compose blog service')
if (!process.env.BLOG_KNOWLEDGE_TOKEN || process.env.BLOG_KNOWLEDGE_TOKEN.length < 32) throw new Error('Set BLOG_KNOWLEDGE_TOKEN (read-only credential, not the authoring token)')
process.env.AI_HISTORY_TOKEN = (await readFile(join(home, 'history-token'), 'utf8')).trim()
const port = Number(process.env.AI_HISTORY_PORT || 4319)
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid AI_HISTORY_PORT')
const patch = runtimePatch({
  modelPatch: model?.patch, historyPath: join(home, 'personal-history-search.sqlite'),
  blogUrl: blog.href, blogToken: process.env.BLOG_KNOWLEDGE_TOKEN,
  historyUrl: `http://127.0.0.1:${port}/mcp`, historyToken: process.env.AI_HISTORY_TOKEN,
})
await mkdir(home, { recursive: true })
const patchPath = join(home, 'personal-knowledge.private.patch.yml')
await writeFile(patchPath, patch, { mode: 0o600 })
const webPort = Number(process.env.HARNESS_INTERNAL_PORT || 3008)
if (!Number.isInteger(webPort) || webPort < 1 || webPort > 65535) throw new Error('Invalid HARNESS_INTERNAL_PORT')
// Native UI has its own listener. Blog requests use the internal API through Next.js.
const webArgs = ['web', '--patch', patchPath, '--no-open', '--port', String(webPort)]
if (process.env.HARNESS_WEB_HOST) webArgs.push('--host', process.env.HARNESS_WEB_HOST)
if (process.env.HARNESS_WEB_PUBLIC_URL) {
  const publicUrl = new URL(process.env.HARNESS_WEB_PUBLIC_URL)
  if (publicUrl.protocol !== 'https:' || publicUrl.username || publicUrl.password || publicUrl.search || publicUrl.hash) throw new Error('HARNESS_WEB_PUBLIC_URL must be a clean HTTPS URL')
  // An advertised URL does not grant browser trust: declare both explicitly.
  webArgs.push('--public-url', publicUrl.href, '--trusted-host', publicUrl.host)
}
await run(webArgs)
