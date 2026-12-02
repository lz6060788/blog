import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'

export async function callReadMcp(url, token, name, args, signal) {
  const client = new Client({ name: 'blog-ai-service', version: '0.2.0' })
  try {
    await client.connect(new StreamableHTTPClientTransport(new URL(url), { requestInit: { headers: { Authorization: `Bearer ${token}` }, signal } }))
    const result = await client.callTool({ name, arguments: args }, undefined, { signal, timeout: 15000 })
    if (result.isError) throw new Error('MCP source unavailable')
    return JSON.parse(result.content.find(item => item.type === 'text')?.text || '{}')
  } finally { await client.close() }
}

export function createSearch(env) {
  const sources = {
    blog: { url: env.BLOG_KNOWLEDGE_URL, token: env.BLOG_KNOWLEDGE_TOKEN, tool: 'search_posts' },
    history: { url: `http://127.0.0.1:${env.AI_HISTORY_PORT || 4319}/mcp`, token: env.AI_HISTORY_TOKEN, tool: 'search_chats' },
  }
  return async (query, selected, signal) => {
    const results = [], failures = []
    await Promise.all(selected.map(async source => {
      try {
        const config = sources[source]
        const value = await callReadMcp(config.url, config.token, config.tool, { query, limit: 8 }, signal)
        for (const item of value.results || []) results.push({ ...item, source })
      } catch { failures.push(source) }
    }))
    return { results, failures }
  }
}
