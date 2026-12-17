import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import test from 'node:test'
import { createWechatSigner, wechatSignature } from '../server/services/wechat-sign'

const origin = 'https://static.theirises.cn'
const home = origin + '/life-is-like-a-boat/'
const endpoint = 'https://blog.theirises.cn/api/wechat/sign'
const credentials = { appId: 'wx-test', appSecret: 'test-secret' }
const secondOrigin = 'https://another.example'
const secondPage = secondOrigin + '/share'
const token = { access_token: 'token+/=', expires_in: 7200 }
const ticket = { errcode: 0, ticket: 'test-ticket', expires_in: 7200 }

function request(url: string, headers: Record<string, string> = {}, body = JSON.stringify({ url })) {
  return new Request(endpoint, {
    method: 'POST', body, headers: {
      Origin: origin, 'Content-Type': 'application/json; charset=UTF-8', ...headers,
    },
  })
}

test('matches the published WeChat JS-SDK signature example', () => {
  const value = wechatSignature(
    'sM4AOVdWfPE4DxkXGEs8VMCPGGVi4C3VM0P37wVUCFvkVAy_90u5h9nbSlYy3-Sl-HhTdfl2fzFy1AOcHKP7qg',
    'Wm3WZYTPz0wzccnW', 1414587457, 'http://mp.weixin.qq.com?params=value',
  )
  assert.equal(value, '0f9de62fce790f9a083d5c99e95740ceb90c27ed')
})

test('the public route binds each allowed page to its own origin and signs the unmodified launch URL', async (t) => {
  const previous = {
    WECHAT_APP_ID: process.env.WECHAT_APP_ID, WECHAT_APP_SECRET: process.env.WECHAT_APP_SECRET,
    WECHAT_SIGN_ALLOWED_PAGES: process.env.WECHAT_SIGN_ALLOWED_PAGES,
  }
  process.env.WECHAT_APP_ID = credentials.appId
  process.env.WECHAT_APP_SECRET = credentials.appSecret
  process.env.WECHAT_SIGN_ALLOWED_PAGES = [
    home, home + 'index.html', secondPage, 'http://unsafe.example/', 'https://bad.example/*',
    'https://user:pass@credentials.example/', 'https://invalid.example/#hash', 'https://[invalid',
  ].join(', ')
  t.after(() => {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
  })
  const calls: string[] = []
  t.mock.method(globalThis, 'fetch', async (input: string, init: RequestInit) => {
    calls.push(input)
    assert.equal(init.redirect, 'error')
    assert.equal(init.cache, 'no-store')
    assert.ok(init.signal)
    if (calls.length === 1) {
      assert.equal(input, 'https://api.weixin.qq.com/cgi-bin/stable_token')
      assert.equal(init.method, 'POST')
      assert.deepEqual(JSON.parse(String(init.body)), {
        grant_type: 'client_credential', appid: credentials.appId, secret: credentials.appSecret, force_refresh: false,
      })
      return Response.json(token)
    }
    assert.equal(input, 'https://api.weixin.qq.com/cgi-bin/ticket/getticket?access_token=token%2B%2F%3D&type=jsapi')
    return Response.json(ticket)
  })
  const { OPTIONS, POST } = await import('../app/api/wechat/sign/route')
  const preflight = (source: string) => OPTIONS(new Request(endpoint, {
    method: 'OPTIONS',
    headers: { Origin: source, 'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': 'content-type' },
  }))
  for (const source of [origin, secondOrigin]) {
    const res = preflight(source)
    assert.equal(res.status, 204)
    assert.equal(res.headers.get('access-control-allow-origin'), source)
    assert.equal(res.headers.get('access-control-allow-methods'), 'POST')
    assert.equal(res.headers.get('access-control-allow-headers'), 'Content-Type')
    assert.equal(res.headers.get('vary'), 'Origin')
    assert.equal(res.headers.has('access-control-allow-credentials'), false)
  }
  const attacker = origin + '.example'
  for (const source of [attacker, 'null', 'http://unsafe.example', 'https://credentials.example', 'https://bad.example', 'https://invalid.example']) {
    for (const res of [preflight(source), await POST(request(home, { Origin: source }))]) {
      assert.equal(res.status, 403)
      assert.equal(res.headers.has('access-control-allow-origin'), false)
    }
  }
  assert.equal((await POST(request(secondPage))).status, 403)
  assert.equal((await POST(request(home, { Origin: secondOrigin }))).status, 403)
  const noOrigin = request('https://unknown.example/')
  noOrigin.headers.delete('origin')
  assert.equal((await POST(noOrigin)).status, 403)
  assert.equal((await POST(request(home, { 'Content-Type': 'text/plain' }))).status, 415)
  for (const body of ['{', 'null', '{}', '{"url":123}']) {
    assert.equal((await POST(request(home, {}, body))).status, 400)
  }
  assert.equal((await POST(request(home, { 'Content-Length': '8193' }))).status, 413)
  assert.equal((await POST(request(home + '?q=' + '海'.repeat(3000)))).status, 413)
  for (const url of [
    home.replace('https:', 'http:'), home.replace(origin, attacker), home + 'another.html',
    home + 'x/../index.html', home + '%2e%2e/', home + '?x=1#fragment', home + '?q=\n',
    'https://static.theirises.cn@attacker.example/life-is-like-a-boat/',
  ]) {
    assert.equal((await POST(request(url))).status, 403, url)
  }
  assert.equal(calls.length, 0)
  for (const url of [home, home + 'index.html?z=%2f+a&from=timeline&z=%23&empty=&key', secondPage + '?a=1']) {
    const source = new URL(url).origin
    const response = await POST(request(url, { Origin: source }))
    assert.equal(response.status, 200)
    assert.equal(response.headers.get('cache-control'), 'no-store')
    assert.equal(response.headers.get('access-control-allow-origin'), source)
    assert.equal(response.headers.get('vary'), 'Origin')
    const payload = await response.json()
    assert.deepEqual(Object.keys(payload).sort(), ['appId', 'nonceStr', 'signature', 'timestamp'])
    assert.equal(payload.appId, credentials.appId)
    assert.ok(Number.isInteger(payload.timestamp))
    assert.match(payload.nonceStr, /^[a-f0-9]{32}$/)
    const input = `jsapi_ticket=${ticket.ticket}&noncestr=${payload.nonceStr}&timestamp=${payload.timestamp}&url=${url}`
    assert.equal(payload.signature, createHash('sha1').update(input).digest('hex'))
  }
  const serverRequest = request(secondPage)
  serverRequest.headers.delete('origin')
  const response = await POST(serverRequest)
  assert.equal(response.status, 200)
  assert.equal(response.headers.has('access-control-allow-origin'), false)
  assert.equal(calls.length, 2)
})

test('concurrent signatures share refreshes and respect separate token and ticket lifetimes', async () => {
  let now = 1700000000000
  let tokens = 0, tickets = 0
  const sign = createWechatSigner({
    ...credentials, now: () => now,
    fetcher: async (url) => {
      if (String(url).endsWith('stable_token')) {
        tokens++
        return Response.json(token)
      }
      tickets++
      return Response.json({ ...ticket, expires_in: 100 })
    },
  })
  const results = await Promise.all(Array.from({ length: 12 }, () => sign(home)))
  assert.equal(new Set(results.map((item) => item?.nonceStr)).size, 12)
  assert.equal(results[0]?.timestamp, 1700000000)
  assert.deepEqual([tokens, tickets], [1, 1])
  now += 91000
  await Promise.all([sign(home), sign(home)])
  assert.deepEqual([tokens, tickets], [1, 2])
  now += 7200000
  await sign(home)
  assert.deepEqual([tokens, tickets], [2, 3])
})

test('an invalid token is discarded and retried once, then failures back off without leaking credentials', async (t) => {
  const logs = t.mock.method(console, 'error', () => {})
  let now = 0
  const invalid = { errcode: 42001, errmsg: 'private-message' }
  const replies = [token, invalid, token, invalid, token, ticket]
  const sign = createWechatSigner({ ...credentials, now: () => now, fetcher: async () => Response.json(replies.shift()) })
  await assert.rejects(sign(home), /^Error: WeChat signature unavailable$/)
  assert.equal(replies.length, 2)
  assert.equal(await sign(home), null)
  assert.equal(logs.mock.callCount(), 1)
  assert.doesNotMatch(JSON.stringify(logs.mock.calls[0].arguments), /private-message|test-secret|token\+/)
  now = 5000
  assert.equal((await sign(home))?.appId, credentials.appId)
  assert.equal(replies.length, 0)
})

test('network failures, non-JSON responses and malformed credentials never produce a signature', async (t) => {
  const logs = t.mock.method(console, 'error', () => {})
  for (const fetcher of [
    async () => { throw new Error('test-secret') },
    async () => new Response('test-secret', { status: 502 }),
    async () => new Response('test-secret'),
    async () => Response.json({ ...token, expires_in: 0 }),
    async () => Response.json({ ...token, errcode: 'test-secret' }),
    async () => Response.json(token),
  ]) {
    const sign = createWechatSigner({ ...credentials, fetcher })
    await assert.rejects(sign(home), /^Error: WeChat signature unavailable$/)
  }
  assert.doesNotMatch(JSON.stringify(logs.mock.calls.map((call) => call.arguments)), /test-secret|token\+/)
})
