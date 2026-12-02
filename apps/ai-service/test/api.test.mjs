import test from 'node:test'
import assert from 'node:assert/strict'
import { createHmac } from 'node:crypto'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { startApi } from '../src/api.mjs'
import { openOwnership } from '../src/session-ownership.mjs'
import { verifyAccess } from '../src/access.mjs'
import { visibleMessages } from '../src/harness-adapter.mjs'

const secret = 'test-secret-'.repeat(5)
function token(owner, overrides = {}) {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url')
  const now = Math.floor(Date.now() / 1000)
  const body = Buffer.from(JSON.stringify({ iss: 'blog', aud: 'blog-ai', scope: 'owner', app: 'blog', preset: 'personal-knowledge', sub: owner.repeat(64), iat: now, exp: now + 300, ...overrides })).toString('base64url')
  return `${header}.${body}.${createHmac('sha256', secret).update(`${header}.${body}`).digest('base64url')}`
}

test('access rejects tampering, wrong audience, expiry and excessive lifetime', () => {
  assert.equal(verifyAccess(token('a'), secret).sub, 'a'.repeat(64))
  assert.equal(verifyAccess(token('a'), 'wrong'.repeat(10)), null)
  assert.equal(verifyAccess(token('a', { aud: 'other' }), secret), null)
  assert.equal(verifyAccess(token('a', { app: 'other' }), secret), null)
  assert.equal(verifyAccess(token('a', { preset: 'coding' }), secret), null)
  assert.equal(verifyAccess(token('a', { exp: 1 }), secret), null)
  assert.equal(verifyAccess(token('a', { exp: Math.floor(Date.now()/1000) + 600 }), secret), null)
  assert.deepEqual(visibleMessages({ events: [{ seq: 1, type: 'assistant/message', data: { message: { content: [{ type: 'reasoning', text: 'secret' }, { type: 'text', text: 'answer' }], toolCalls: [{ secret: true }] } } }] }), [{ seq: 1, role: 'assistant', text: 'answer' }])
  assert.deepEqual(visibleMessages({ events: [
    { seq: 1, type: 'user/message', data: { source: { kind: 'user' }, content: 'question' } },
    { seq: 2, type: 'user/message', data: { source: { kind: 'plugin', plugin: 'runtime-context' }, content: 'private path' } },
    { seq: 3, type: 'user/message', data: { source: { kind: 'agent-instructions' }, content: 'internal instructions' } },
  ] }), [{ seq: 1, role: 'user', text: 'question' }])
})

test('independent HTTP API uses live plugin models, streams replies and isolates owned sessions', async () => {
  const root = await mkdtemp(join(tmpdir(), 'blog-ai-api-'))
  let api
  try {
    const path = join(root, 'ownership.json'), ownership = await openOwnership(path)
    let model = 'first-plugin-model', selected, created = 0, promptCount = 0
    const harness = {
      models: async () => ({ groups: [{ id: 'plugin', name: 'Plugin', models: [{ id: model }] }], default: { provider: 'plugin', model }, failures: [] }),
      create: async (options) => { assert.deepEqual(options, { agentPreset: 'personal-knowledge' }); return { sessionId: `native-${++created}` } },
      selectModel: async (_id, value) => { if (value.model !== model) throw new Error('private upstream secret'); selected = value; return { selected: value } },
      read: async () => [{ seq: 1, role: 'assistant', text: 'persisted' }],
      prompt: async (_id, text, emit) => { promptCount++; emit('delta', { text: 'streamed' }); return [{ seq: 1, role: 'user', text }, { seq: 2, role: 'assistant', text: 'streamed' }] },
      cancel: async () => ({ accepted: true }), finance: async () => [],
    }
    api = await startApi({ harness, ownership, secret, port: 0, search: async () => ({ results: [], failures: [] }) })
    const base = `http://127.0.0.1:${api.port}`
    const request = (route, options = {}, owner = 'a') => fetch(base + route, { ...options, headers: { Authorization: `Bearer ${token(owner)}`, 'Content-Type': 'application/json', ...options.headers } })
    assert.equal((await fetch(base + '/v1/models')).status, 401)
    assert.equal((await request('/v1/models', { headers: { Origin: 'https://evil.example' } })).status, 403)
    assert.equal((await request('/v1/models', { headers: { Origin: 'https://blog.example' } })).status, 403)
    assert.equal((await request('/v1/models')).headers.get('Access-Control-Allow-Origin'), null)
    assert.equal((await (await request('/v1/models')).json()).groups[0].models[0].id, model)
    model = 'newly-loaded-plugin'
    assert.equal((await (await request('/v1/models')).json()).groups[0].models[0].id, model)
    assert.equal((await request('/v1/sessions', { method: 'POST', body: '{}' })).status, 400)
    assert.equal((await request('/v1/sessions', { method: 'POST', body: '{"context":"blog","agentPreset":"coding"}' })).status, 400)
    assert.equal(created, 0)
    const session = await (await request('/v1/sessions', { method: 'POST', body: '{"context":"blog"}' })).json()
    assert.equal((await request(`/v1/sessions/${session.id}`, {}, 'b')).status, 404)
    assert.equal((await request(`/v1/sessions/${session.id}/messages`, { method: 'POST', body: JSON.stringify({ text: 'secret' }) }, 'b')).status, 404)
    assert.equal(promptCount, 0)
    const choice = { provider: 'plugin', model }
    assert.equal((await request(`/v1/sessions/${session.id}/model`, { method: 'PUT', body: JSON.stringify(choice) })).status, 200)
    assert.deepEqual(selected, choice)
    const unavailable = await request(`/v1/sessions/${session.id}/model`, { method: 'PUT', body: JSON.stringify({ ...choice, model: 'removed-model' }) })
    assert.equal(unavailable.status, 502); assert.ok(!(await unavailable.text()).includes('private upstream'))
    const response = await request(`/v1/sessions/${session.id}/messages`, { method: 'POST', body: JSON.stringify({ text: 'question' }) })
    const stream = await response.text()
    assert.match(stream, /event: delta/); assert.match(stream, /event: done/); assert.match(stream, /streamed/)
    assert.equal((await openOwnership(path)).get('a'.repeat(64), session.id).title, 'question')
    assert.deepEqual((await (await request('/v1/sessions', {}, 'b')).json()).sessions, [])
  } finally {
    await api?.close()
    if (!root.startsWith(join(tmpdir(), 'blog-ai-api-'))) throw new Error('Unexpected cleanup path')
    await rm(root, { recursive: true, force: true })
  }
})
