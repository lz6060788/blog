import test from 'node:test'
import assert from 'node:assert/strict'
import yaml from 'js-yaml'
import { runtimePatch } from '../src/composition.mjs'
import { createHarnessAdapter } from '../src/harness-adapter.mjs'

test('only the explicit Blog preset carries its MCP clients and persona; host default stays untouched', async () => {
  const rows = yaml.load(runtimePatch({ blogUrl: 'http://blog:3000/mcp', blogToken: 'blog-secret', historyUrl: 'http://127.0.0.1:4319/mcp', historyToken: 'history-secret', historyPath: '/data/search.sqlite' }))
  assert.ok(rows.every(row => row.id !== 'agent-preset-registry'))
  const host = rows.flatMap(row => row.insert || [])
  assert.deepEqual(host.map(row => row.name), ['@deepseek-ai/dsh-agent-preset'])
  assert.deepEqual(host[0].config.plugins.filter(row => row.name.endsWith('/dsh-mcp-client')).map(row => row.config.serverName), ['blog', 'history'])
  const calls = []
  const adapter = createHarnessAdapter({ sessionController: { create: args => calls.push(args) } }, '/workspace')
  await adapter.create({ agentPreset: 'personal-knowledge' }); await adapter.create()
  assert.deepEqual(calls, [{ cwd: '/workspace', agentPreset: 'personal-knowledge' }, { cwd: '/workspace' }])
})
