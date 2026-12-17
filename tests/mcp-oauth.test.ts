import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { readFile, readdir } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'
import { drizzle } from 'drizzle-orm/pglite'
import { eq } from 'drizzle-orm'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js'
import { OAuthMetadataSchema, OAuthProtectedResourceMetadataSchema, OAuthTokensSchema } from '@modelcontextprotocol/sdk/shared/auth.js'
import { loginTarget } from '../lib/auth-redirect'
import * as schema from '../server/db/schema'
import { authorize } from '../server/mcp/oauth/authorize'
import { authenticateHeader, defaultScope, digest, metadata, oauthConfig, scopes } from '../server/mcp/oauth/config'
import { GrantStore, randomToken } from '../server/mcp/oauth/grants'
import { tokenResponse } from '../server/mcp/oauth/http'

const admin = { id: 'oauth-test', email: 'owner@example.invalid' }
const login = async () => ({ user: admin })
Object.assign(process.env, {
  DATABASE_URL: 'postgres://unused:unused@127.0.0.1:1/unused',
  BLOG_PUBLIC_URL: 'https://blog.example.invalid', ADMIN_EMAIL: admin.email.toUpperCase(),
  BLOG_MCP_OAUTH_CLIENT_ID: 'chatgpt', BLOG_MCP_OAUTH_CLIENT_SECRET: randomToken(),
  BLOG_MCP_API_TOKEN: randomToken(), BLOG_MCP_OAUTH_REDIRECT_URI: '',
})
const config = oauthConfig()!
const { issuer, clientId, secret, resource, redirect } = config
const memory = new PGlite()
const database = drizzle(memory, { schema }) as unknown as typeof import('../server/db').db
const store = new GrantStore(database)
const verifier = randomToken()
const challenge = digest(verifier)
const state = 'abc/+=&你好'
const basic = 'Basic ' + Buffer.from(clientId + ':' + secret).toString('base64')
const bearer = (token: string) => new Request(resource, { headers: { authorization: 'Bearer ' + token } })

before(async () => {
  for (const file of (await readdir('drizzle')).filter(name => /^\d+.*\.sql$/.test(name)).sort()) {
    await memory.exec(await readFile('drizzle/' + file, 'utf8'))
  }
  await database.insert(schema.users).values({ ...admin, name: 'Administrator' })
})
after(async () => { await memory.close() })

function authUrl(overrides: Record<string, string> = {}) {
  const query = new URLSearchParams({
    response_type: 'code', client_id: clientId, redirect_uri: redirect, resource, state,
    code_challenge: challenge, code_challenge_method: 'S256', ...overrides,
  })
  return issuer + '/oauth/authorize?' + query
}

async function consent(url = authUrl()) {
  const response = await authorize(new Request(url), store, login)
  assert.equal(response.status, 200)
  const html = await response.text()
  const csrf = html.match(/name="csrf" value="([^"]+)"/)![1]
  const cookie = response.headers.get('set-cookie')!.split(';')[0]
  const send = (values: Record<string, string> = {}, origin = issuer, target = url) =>
    authorize(new Request(target, {
      method: 'POST', headers: { origin, cookie },
      body: new URLSearchParams({ csrf, decision: 'allow', 'blog:read': 'yes', ...values }),
    }), store, login)
  return { send, html }
}

function tokenForm(params: Record<string, string>, auth = basic, action: 'token' | 'revoke' = 'token') {
  return tokenResponse(new Request(issuer + '/oauth/' + action, {
    method: 'POST', headers: { authorization: auth }, body: new URLSearchParams(params),
  }), store, action)
}

function exchange(code: string, overrides: Record<string, string> = {}) {
  return tokenForm({ grant_type: 'authorization_code', code, resource, code_verifier: verifier, redirect_uri: redirect, ...overrides })
}

test('OAuth discovery advertises the exact MCP resource, static Basic client, S256 and supported scopes', async () => {
  const server = OAuthMetadataSchema.parse(await metadata('server').json())
  const protectedResource = OAuthProtectedResourceMetadataSchema.parse(await metadata('resource').json())
  assert.deepEqual(protectedResource.authorization_servers, [issuer])
  assert.deepEqual(protectedResource.scopes_supported, scopes)
  assert.equal(protectedResource.resource, resource)
  assert.equal(server.issuer, issuer)
  assert.equal(server.authorization_response_iss_parameter_supported, true)
  assert.deepEqual(server.code_challenge_methods_supported, ['S256'])
  assert.deepEqual(server.token_endpoint_auth_methods_supported, ['client_secret_basic'])
  assert.equal(server.registration_endpoint, undefined)
  assert.ok(!JSON.stringify(server).includes(secret))
  assert.equal(metadata('resource', null).status, 404)
  assert.equal(authenticateHeader(null), 'Bearer realm="personal-blog-mcp"')
  const { POST } = await import('../app/api/mcp/route')
  const denied = await POST(new Request(resource, { method: 'POST' }))
  assert.equal(denied.status, 401)
  assert.ok(denied.headers.get('www-authenticate')?.includes(issuer + '/.well-known/oauth-protected-resource/api/mcp'))
  assert.ok(denied.headers.get('www-authenticate')?.includes(defaultScope))
  assert.equal(oauthConfig({ ...process.env, BLOG_MCP_OAUTH_CLIENT_SECRET: process.env.BLOG_MCP_API_TOKEN }), null)
  assert.equal(oauthConfig({ ...process.env, BLOG_PUBLIC_URL: 'http://blog.example.invalid' }), null)
  assert.equal(oauthConfig({ ...process.env, BLOG_MCP_OAUTH_REDIRECT_URI: 'https://chatgpt.com.evil.invalid/' }), null)
  const custom = oauthConfig({ ...process.env, BLOG_MCP_OAUTH_REDIRECT_URI: 'https://chatgpt.com/connector/oauth/cb-1' })!
  assert.equal((await metadata('server', custom).json()).authorization_response_iss_parameter_supported, false)
})

test('login round-trip keeps the complete local consent URL and rejects external redirects and non-admin sessions', async () => {
  const url = authUrl()
  const response = await authorize(new Request(url), store, async () => null)
  const loginUrl = new URL(response.headers.get('location')!)
  assert.equal(loginUrl.pathname, '/zh/login')
  assert.equal(issuer + loginTarget(loginUrl.searchParams.get('callbackUrl')), url)
  assert.equal(issuer + loginTarget(loginUrl.href, issuer), url)
  assert.equal(issuer + loginTarget(url, issuer), url)
  for (const target of ['//evil.invalid/admin', issuer + '.evil.invalid/admin', 'javascript:alert(1)', '/login?callbackUrl=//evil.invalid']) {
    assert.equal(loginTarget(target, issuer), '/admin')
  }
  assert.equal(loginTarget('/admin/analytics'), '/admin/analytics')
  assert.equal((await authorize(new Request(url), store, async () => ({ user: { id: admin.id, email: 'else@example.invalid' } }))).status, 403)
})

test('invalid redirect never redirects, request binding and CSRF prevent silent authorization', async () => {
  for (const url of [authUrl({ redirect_uri: redirect + '/extra' }), authUrl({ client_id: 'other' }), authUrl() + '&client_id=other']) {
    const response = await authorize(new Request(url), store, login)
    assert.equal(response.status, 400)
    assert.equal(response.headers.has('location'), false)
  }
  const invalidRequests: Record<string, string>[] = [
    { code_challenge_method: 'plain' }, { code_challenge: '' }, { scope: 'unknown' }, { resource: issuer },
  ]
  for (const overrides of invalidRequests) {
    const response = await authorize(new Request(authUrl(overrides)), store, login)
    const target = new URL(response.headers.get('location')!)
    assert.ok(target.searchParams.has('error'))
    assert.equal(target.searchParams.get('iss'), issuer)
    assert.equal(target.searchParams.get('state'), state)
  }
  const { send, html } = await consent()
  assert.doesNotMatch(html, /blog:publish/)
  assert.equal((await send({ csrf: 'wrong' })).status, 403)
  assert.equal((await send({}, 'https://other.invalid')).status, 403)
  assert.equal((await send({}, issuer, authUrl({ state: 'swapped' }))).status, 403)
  const denial = new URL((await send({ decision: 'deny' })).headers.get('location')!)
  assert.equal(denial.searchParams.get('error'), 'access_denied')
  assert.equal(denial.searchParams.get('iss'), issuer)
  assert.equal(denial.searchParams.get('state'), state)
  const all = await consent(authUrl({ scope: scopes.join(' ') }))
  assert.match(all.html, /name="blog:publish"[^>]*>/)
  assert.doesNotMatch(all.html, /name="blog:publish"[^>]*checked/)
})

test('authorization code, refresh, revocation and active administrator checks use the real migrated database', async () => {
  const { authenticateMcpRequest } = await import('../server/mcp/auth')
  const { send } = await consent()
  const callback = new URL((await send({ 'blog:publish': 'yes' })).headers.get('location')!)
  assert.equal(callback.origin + callback.pathname, redirect)
  assert.equal(callback.searchParams.get('state'), state)
  assert.equal(callback.searchParams.get('iss'), issuer)
  const code = callback.searchParams.get('code')!
  assert.equal((await tokenForm({}, 'Basic YmFk')).status, 401)
  assert.equal((await exchange(code, { code_verifier: randomToken() })).status, 400)
  assert.equal((await exchange(code, { redirect_uri: redirect + '2' })).status, 400)
  assert.equal((await exchange(code, { resource: issuer })).status, 400)
  const exchanges = await Promise.all([exchange(code), exchange(code)])
  assert.deepEqual(exchanges.map(r => r.status).sort(), [200, 400])
  const tokens = OAuthTokensSchema.parse(await exchanges.find(r => r.ok)!.json())
  assert.equal(tokens.scope, 'blog:read')
  const raw = JSON.stringify(await database.select().from(schema.mcpGrants))
  for (const value of [code, tokens.access_token, tokens.refresh_token!, secret]) assert.ok(!raw.includes(value))
  assert.deepEqual(await authenticateMcpRequest(bearer(tokens.access_token), database), { userId: admin.id, scopes: ['blog:read'] })
  assert.equal(await store.authenticate(config, tokens.access_token, 'replacement@example.invalid'), null)
  assert.equal(await store.authenticate({ ...config, binding: 'another-client' }, tokens.access_token, admin.email), null)
  const refresh = { grant_type: 'refresh_token', resource, refresh_token: tokens.refresh_token! }
  assert.equal((await tokenForm({ ...refresh, scope: 'blog:read blog:publish' })).status, 400)
  const rotated = OAuthTokensSchema.parse(await (await tokenForm(refresh)).json())
  assert.notEqual(rotated.refresh_token, tokens.refresh_token)
  assert.equal((await tokenForm(refresh)).status, 400)
  await assert.rejects(authenticateMcpRequest(bearer(tokens.access_token), database), { status: 401 })
  assert.equal((await authenticateMcpRequest(bearer(rotated.access_token), database)).userId, admin.id)
  for (let i = 0; i < 2; i++) {
    assert.equal((await tokenForm({ token: rotated.access_token }, basic, 'revoke')).status, 200)
  }
  assert.equal((await tokenForm({ ...refresh, refresh_token: rotated.refresh_token! })).status, 400)
  await assert.rejects(authenticateMcpRequest(bearer(rotated.access_token), database), { status: 401 })
})

test('expired access tokens and codes fail closed, Codex still works when OAuth is disabled', async () => {
  const { authenticateMcpRequest } = await import('../server/mcp/auth')
  const code = await store.issue(config, admin.id, challenge, ['blog:read'])
  const table = schema.mcpGrants
  await database.update(table).set({ expiresAt: new Date(0) }).where(eq(table.codeHash, digest(code)))
  assert.equal((await exchange(code)).status, 400)
  const valid = await store.issue(config, admin.id, challenge, ['blog:read'])
  const token = await (await exchange(valid)).json()
  await database.update(table).set({ accessExpiresAt: new Date(0) }).where(eq(table.codeHash, digest(valid)))
  await assert.rejects(authenticateMcpRequest(bearer(token.access_token), database), { status: 401 })
  const codex = bearer(process.env.BLOG_MCP_API_TOKEN!)
  assert.deepEqual(await authenticateMcpRequest(codex, database), { userId: admin.id })
  delete process.env.BLOG_MCP_OAUTH_CLIENT_SECRET
  try {
    assert.deepEqual(await authenticateMcpRequest(codex, database), { userId: admin.id })
    await assert.rejects(authenticateMcpRequest(bearer(randomToken()), database), { status: 401 })
  } finally { process.env.BLOG_MCP_OAUTH_CLIENT_SECRET = secret }
})

test('explicit publishing consent also works without a Codex token, revoking refresh removes access', async () => {
  const { authenticateMcpRequest } = await import('../server/mcp/auth')
  const { send } = await consent(authUrl({ scope: scopes.join(' ') }))
  const approved = await send({ 'blog:publish': 'yes' })
  const code = new URL(approved.headers.get('location')!).searchParams.get('code')!
  const tokens = OAuthTokensSchema.parse(await (await exchange(code)).json())
  assert.equal(tokens.scope, 'blog:read blog:publish')
  const codex = process.env.BLOG_MCP_API_TOKEN!
  delete process.env.BLOG_MCP_API_TOKEN
  try {
    const access = bearer(tokens.access_token)
    assert.deepEqual((await authenticateMcpRequest(access, database)).scopes, ['blog:read', 'blog:publish'])
    assert.equal((await tokenForm({ token: tokens.refresh_token! }, basic, 'revoke')).status, 200)
    await assert.rejects(authenticateMcpRequest(access, database), { status: 401 })
  } finally { process.env.BLOG_MCP_API_TOKEN = codex }
})

test('scope filtering covers discovery and direct tool calls, Codex retains the complete catalog', async t => {
  const { createBlogMcpServer } = await import('../server/mcp/server')
  const { mcpUploadService } = await import('../server/services/mcp-upload.service')
  let draftOnly: boolean | undefined
  t.mock.method(mcpUploadService, 'uploadCover', async (input: Parameters<typeof mcpUploadService.uploadCover>[0]) => {
    draftOnly = input.draftOnly
    throw new Error('Stop before any external file operation')
  })
  for (const granted of [undefined, ['blog:read'] as const, ['blog:read', 'blog:write', 'blog:upload'] as const, scopes]) {
    const server = createBlogMcpServer(admin.id, granted && [...granted])
    const client = new Client({ name: 'test', version: '1' })
    const [a, b] = InMemoryTransport.createLinkedPair()
    await server.connect(a)
    await client.connect(b)
    try {
      const { tools } = await client.listTools()
      const names = tools.map(tool => tool.name)
      assert.ok(names.includes('get_post'))
      if (names.includes('upload_post_cover')) {
        draftOnly = undefined
        await client.callTool({ name: 'upload_post_cover', arguments: {
          postId: '0f385b05-54ab-47e7-8054-2a26f78360ff', cover: { base64: 'eA==', mime_type: 'image/png' },
        } })
        assert.equal(draftOnly, Boolean(granted && granted !== scopes))
      }
      if (!granted || granted === scopes) {
        assert.equal(names.length, 18)
        assert.ok(names.includes('publish_post') && names.includes('unpublish_post'))
      } else {
        assert.equal(names.includes('create_post_draft'), granted.length === 3)
        assert.equal(names.includes('upload_file'), granted.length === 3)
        assert.ok(!names.includes('publish_post') && !names.includes('unpublish_post'))
        const denied = await client.callTool({ name: 'publish_post', arguments: { confirm: true } })
        assert.equal(denied.isError, true)
        assert.match(JSON.stringify(denied.content), /not found|unknown tool/i)
      }
      if (granted && names.includes('upload_file')) {
        const upload = tools.find(t => t.name === 'upload_file')!
        assert.deepEqual(upload._meta?.['openai/fileParams'], ['file'])
        assert.deepEqual(upload._meta?.securitySchemes, [{ type: 'oauth2', scopes: ['blog:upload'] }])
      }
    } finally { await client.close(); await server.close() }
  }
})
