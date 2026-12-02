import test from 'node:test'
import assert from 'node:assert/strict'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import { createHistoryProvider } from '../src/history.mjs'
import { startHistoryMcp } from '../src/mcp.mjs'
import { runtime } from '../runtime.mjs'

test('history enforces workspace scope before reading and strips reasoning/tool payloads', async () => {
  let disposed = 0, reads = 0
  const service = {
    searchSessions: async request => {
      assert.deepEqual(request.sessionFilters, [{ kind: 'cwd', values: ['/allowed'] }])
      assert.deepEqual(request.eventFilters, [{ kind: 'type', values: ['user/message', 'assistant/message'] }])
      return { items: [{ header: { id: 'ok', cwd: '/allowed' }, bestMatch: { seq: 2, snippet: 'match', time: 1 } }, { header: { id: 'secret', cwd: '/other' }, bestMatch: {} }] }
    },
    observeSession: async id => ({ header: { cwd: id === 'ok' ? '/allowed' : '/other' }, [Symbol.dispose]() { disposed++ } }),
    readEvent: async () => { reads++; return { session: { cwd: '/allowed' }, target: { type: 'assistant/message', data: { message: { role: 'assistant', content: 'verified text', reasoning: 'private trace', toolCalls: ['secret tool argument'] } } } } },
  }
  const provider = createHistoryProvider(service, ['/allowed'])
  assert.equal((await provider.search('match', 8)).results.length, 1)
  assert.deepEqual(await provider.read('secret', 2), { found: false })
  assert.equal(reads, 1) // Search validates the public event; denied read makes no new call.
  const result = await provider.read('ok', 2, undefined, 0, 8)
  assert.equal(result.content, 'verified')
  assert.equal(result.nextOffset, 8)
  assert.equal(disposed, 2)
  assert.ok(!JSON.stringify(result).includes('private trace'))
  service.readEvent = async () => ({ session: { cwd: '/allowed' }, target: { type: 'user/message', data: { source: { kind: 'plugin' }, content: 'private runtime context' } } })
  assert.deepEqual(await provider.read('ok', 2), { found: false })
  assert.deepEqual((await provider.search('match', 8)).results, [])
  await assert.rejects(createHistoryProvider(service, []).search('x', 8), /WORKSPACES_REQUIRED/)
})

test('real HTTP MCP handshake, tool call, authentication and origin rejection', async () => {
  const token = 'b'.repeat(64)
  const service = await startHistoryMcp({ search: async () => ({ results: [] }), read: async () => ({ found: false }) }, { token, port: 0 })
  const url = new URL(`http://127.0.0.1:${service.port}/mcp`)
  const client = new Client({ name: 'integration', version: '1' })
  try {
    assert.equal((await fetch(url, { method: 'POST' })).status, 401)
    assert.equal((await fetch(url, { method: 'POST', headers: { Authorization: `Bearer ${token}`, Origin: 'https://evil.example' } })).status, 401)
    await client.connect(new StreamableHTTPClientTransport(url, { requestInit: { headers: { Authorization: `Bearer ${token}` } } }))
    assert.deepEqual((await client.listTools()).tools.map(tool => tool.name).sort(), ['read_chat', 'search_chats'])
    const result = await client.callTool({ name: 'search_chats', arguments: { query: 'test' } })
    assert.deepEqual(JSON.parse(result.content[0].text), { results: [] })
  } finally { await client.close(); await service.close() }
})

test('launcher refuses implicit home or unconfigured executable', () => {
  assert.throws(() => runtime({}), /dedicated/)
  assert.throws(() => runtime({ DSH_HOME: '/somewhere' }), /DSH_INSTALL_DIR/)
})
