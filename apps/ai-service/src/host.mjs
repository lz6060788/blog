import { createHistoryProvider } from './history.mjs'
import { startHistoryMcp } from './mcp.mjs'
import { join } from 'node:path'
import { openOwnership } from './session-ownership.mjs'
import { createHarnessAdapter } from './harness-adapter.mjs'
import { createSearch } from './search.mjs'
import { startApi } from './api.mjs'

export const name = 'personal-knowledge'
export const inject = ['sessionQuery', 'sessionController', 'agents']

export async function apply(ctx) {
  const allowedWorkspaces = JSON.parse(process.env.AI_HISTORY_WORKSPACES || '[]')
  if (!Array.isArray(allowedWorkspaces) || !allowedWorkspaces.length || allowedWorkspaces.some(value => typeof value !== 'string' || !value)) {
    throw new Error('AI_HISTORY_WORKSPACES must be a nonempty JSON array of exact workspace paths')
  }
  const service = await startHistoryMcp(createHistoryProvider(ctx.sessionQuery, allowedWorkspaces), {
    token: process.env.AI_HISTORY_TOKEN, port: Number(process.env.AI_HISTORY_PORT || 4319),
  })
  ctx.effect(() => () => service.close())
  const api = await startApi({
    harness: createHarnessAdapter(ctx, process.env.AI_WORKSPACE_DIRECTORY),
    ownership: await openOwnership(join(process.env.DSH_HOME, 'blog-ai-sessions.json')),
    search: createSearch(process.env), secret: process.env.AI_AUTH_SECRET,
    port: Number(process.env.AI_API_PORT || 8787), host: process.env.AI_API_HOST || '127.0.0.1',
  })
  ctx.effect(() => () => api.close())
}
