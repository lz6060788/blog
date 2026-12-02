import test from 'node:test'
import assert from 'node:assert/strict'
import { PGlite } from '@electric-sql/pglite'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js'
import { blogSearchQuery, excerptAround } from '../server/knowledge/query'
import { createKnowledgeMcpServer } from '../server/knowledge/mcp'
import { knowledgeAuthStatus } from '../server/knowledge/auth'
import { limitedJson } from '../server/knowledge/body'
import { aiServiceUrl as aiWorkspaceUrl, isAiOwner, issueAiAccess } from '../lib/ai-service'

test('keyword retrieval ranks exact Chinese title, excludes unpublished data and treats wildcards literally', async () => {
  const db = new PGlite()
  try {
    await db.exec('CREATE TABLE posts (id text, title text, excerpt text, content text, published boolean, "updatedAt" text)')
    for (const row of [
      ['public', '知识检索', '', '隔离测试用的检索说明', true, '2026-01-01'],
      ['other', '其他', '', '这里提到知识检索', true, '2026-01-02'],
      ['private', '知识检索', '', '不能返回的测试草稿', false, '2026-01-03'],
      ['wildcard', '比例', '', '30%_sample', true, '2026-01-04'],
    ]) await db.query('INSERT INTO posts VALUES ($1,$2,$3,$4,$5,$6)', row)
    const execute = async (query: string) => { const q = blogSearchQuery(query, 8); return (await db.query<{ id: string }>(q.text, q.values)).rows.map(row => row.id) }
    assert.deepEqual(await execute('知识检索'), ['public', 'other'])
    assert.deepEqual(await execute('%_'), ['wildcard'])
    assert.deepEqual(await execute("' OR true --"), [])
    assert.ok(excerptAround('a'.repeat(1000) + '知识检索', '知识检索').includes('知识检索'))
  } finally { await db.close() }
})

test('MCP has only search/read tools and sanitizes backend failures', async () => {
  const server = createKnowledgeMcpServer({ search: async () => ({ results: [] }), read: async () => { throw new Error('secret database connection') } })
  const client = new Client({ name: 'knowledge-test', version: '1' })
  const [a, b] = InMemoryTransport.createLinkedPair()
  await server.connect(a); await client.connect(b)
  try {
    const { tools } = await client.listTools()
    assert.deepEqual(tools.map(tool => tool.name).sort(), ['read_post', 'search_posts'])
    assert.ok(tools.every(tool => tool.annotations?.readOnlyHint))
    const result = await client.callTool({ name: 'read_post', arguments: { id: 'missing' } })
    assert.equal(result.isError, true)
    assert.ok(!JSON.stringify(result).includes('secret database'))
    const invalid = await client.callTool({ name: 'search_posts', arguments: { query: 'x', limit: 1000 } })
    assert.equal(invalid.isError, true)
  } finally { await client.close(); await server.close() }
})

test('read MCP fails closed, protects browser origin, and entry URLs cannot contain credentials', async () => {
  const token = 'a'.repeat(64)
  const request = (authorization: string, origin?: string) => new Request('https://blog.example/api/knowledge/mcp', { headers: { authorization, ...(origin ? { origin } : {}) } })
  assert.equal(knowledgeAuthStatus(request(`Bearer ${token}`), ''), 503)
  assert.equal(knowledgeAuthStatus(request(token), token), 401)
  assert.equal(knowledgeAuthStatus(request('Bearer nope'), token), 401)
  assert.equal(knowledgeAuthStatus(request(`Bearer ${token}`, 'https://evil.example'), token), 403)
  assert.equal(knowledgeAuthStatus(request(`Bearer ${token}`), token), 200)
  assert.equal(aiWorkspaceUrl('https://ai.example/?token=secret'), null)
  assert.equal(aiWorkspaceUrl('javascript:alert(1)'), null)
  assert.equal(aiWorkspaceUrl('http://public.example'), null)
  assert.equal(aiWorkspaceUrl('http://127.0.0.1:8787'), 'http://127.0.0.1:8787')
  assert.equal(aiWorkspaceUrl('http://ai:8787'), 'http://ai:8787')
  assert.equal(aiWorkspaceUrl('http://10.1.2.3:8787'), 'http://10.1.2.3:8787')
  assert.equal(aiWorkspaceUrl('http://10.evil.example'), null)
  await assert.rejects(limitedJson(new Request('https://blog.example', { method: 'POST', body: 'x'.repeat(100) }), 50), /BODY_TOO_LARGE/)
})

test('blog access grants only the configured owner and signs short-lived scoped tokens', async () => {
  assert.equal(isAiOwner(undefined, 'owner@example.test'), false)
  assert.equal(isAiOwner('other@example.test', 'owner@example.test'), false)
  assert.equal(isAiOwner('Owner@Example.Test', 'owner@example.test'), true)
  const modulePath = '../apps/ai-service/src/access.mjs'
  const { verifyAccess } = await import(modulePath)
  const secret = 'isolated-auth-fixture-'.repeat(3), now = Date.now()
  const access = issueAiAccess('fixture-owner', secret, now)
  const claim = verifyAccess(access.token, secret, now)
  assert.equal(claim.scope, 'owner')
  assert.equal(claim.aud, 'blog-ai')
  assert.equal(claim.exp - claim.iat, 300)
  assert.equal(verifyAccess(access.token, secret, now + 301000), null)
  assert.ok(!access.token.includes('fixture-owner'))
})
