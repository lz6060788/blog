import test from 'node:test'
import assert from 'node:assert/strict'
import { proxyAi } from '../lib/ai-proxy'

const base = 'https://blog.example'
const options = { user: { id: 'owner-id', email: 'owner@example.com' }, adminEmail: 'owner@example.com', serviceUrl: 'http://ai:8787', secret: 'test-only-secret-'.repeat(3), publicUrl: base }
function request(path: string, method = 'GET', body?: string, headers = {}) {
  return new Request(`${base}/api/ai/${path}`, { method, body, headers: { 'Content-Type': 'application/json', Origin: base, ...headers } })
}

test('BFF keeps credentials server-side, chooses Blog context and streams without buffering', async () => {
  let upstreamRequest: RequestInit | undefined
  const response = await proxyAi(request('v1/sessions', 'POST', '{}', { Cookie: 'private-cookie', Authorization: 'untrusted-token' }), ['v1', 'sessions'], {
    ...options, fetcher: (async (url, init) => {
      assert.equal(url, 'http://ai:8787/v1/sessions'); upstreamRequest = init
      const headers = new Headers(init?.headers)
      assert.equal(headers.get('cookie'), null); assert.equal(headers.get('origin'), null)
      const jwt = headers.get('authorization')!.slice(7)
      const claims = JSON.parse(Buffer.from(jwt.split('.')[1], 'base64url').toString())
      assert.equal(claims.app, 'blog'); assert.equal(claims.preset, 'personal-knowledge')
      assert.equal(init?.redirect, 'error')
      return Response.json({ id: 'session-id' }, { status: 201, headers: { 'set-cookie': 'upstream-cookie', 'Access-Control-Allow-Origin': '*' } })
    }) as typeof fetch,
  })
  assert.equal(upstreamRequest?.body, '{"context":"blog"}')
  assert.equal(response.status, 201); assert.equal(response.headers.get('set-cookie'), null)
  assert.equal(response.headers.get('Access-Control-Allow-Origin'), null)
  assert.deepEqual(await response.json(), { id: 'session-id' })

  let input: ReadableStreamDefaultController<Uint8Array>, signal: AbortSignal | null | undefined, cancelled = false
  const stream = await proxyAi(request('v1/sessions/id/messages', 'POST', '{"text":"hello"}'), ['v1', 'sessions', 'id', 'messages'], {
    ...options, fetcher: (async (_url, init) => {
      signal = init?.signal
      return new Response(new ReadableStream({ start(controller) { input = controller }, cancel() { cancelled = true } }), { headers: { 'content-type': 'text/event-stream' } })
    }) as typeof fetch,
  })
  input!.enqueue(new TextEncoder().encode('event: delta\ndata: {"text":"hello"}\n\n'))
  const reader = stream.body!.getReader()
  assert.match(new TextDecoder().decode((await reader.read()).value), /event: delta/)
  await reader.cancel(); assert.equal(signal?.aborted, true); assert.equal(cancelled, true)
})

test('BFF rejects unauthenticated, cross-origin, oversized or arbitrary capability requests before forwarding', async () => {
  const settings = { ...options, fetcher: (async () => { throw new Error('must not fetch') }) as typeof fetch }
  assert.equal((await proxyAi(request('v1/models'), ['v1', 'models'], { ...settings, user: null })).status, 401)
  assert.equal((await proxyAi(request('v1/models'), ['v1', 'models'], { ...settings, user: { email: 'visitor@example.com' } })).status, 401)
  assert.equal((await proxyAi(request('v1/sessions', 'POST', '{}', { Origin: 'https://evil.example' }), ['v1', 'sessions'], settings)).status, 403)
  const noOrigin = request('v1/sessions', 'POST', '{}'); noOrigin.headers.delete('origin')
  assert.equal((await proxyAi(noOrigin, ['v1', 'sessions'], settings)).status, 403)
  for (const body of ['{"agentPreset":"coding"}', '{"mcpUrl":"http://evil"}', 'null', '[]']) {
    assert.equal((await proxyAi(request('v1/sessions', 'POST', body), ['v1', 'sessions'], settings)).status, 400)
  }
  assert.equal((await proxyAi(request('v1/sessions', 'POST', JSON.stringify({ large: 'x'.repeat(21000) })), ['v1', 'sessions'], settings)).status, 413)
  assert.equal((await proxyAi(request('admin/config'), ['admin', 'config'], settings)).status, 404)
  assert.equal((await proxyAi(request('v1/models?url=http://evil'), ['v1', 'models'], settings)).status, 404)
  const failed = await proxyAi(request('v1/models'), ['v1', 'models'], { ...options, fetcher: (async () => new Response('private credentials / paths', { status: 500 })) as typeof fetch })
  assert.equal(failed.status, 502); assert.ok(!(await failed.text()).includes('private credentials'))
})
