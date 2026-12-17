import { defaultScope, digest, equalSecret, oauthConfig, scopes } from './config'
import { consentPage } from './consent'
import { randomToken, type GrantStore } from './grants'
import { errorResponse, privateHeaders, readForm, uniqueParams } from './http'

const cookieName = '__Host-mcp-consent'
const cookieOptions = 'Path=/; Secure; HttpOnly; SameSite=Strict'

type Login = () => Promise<{ user?: { id?: string, email?: string | null } } | null>

export async function authorize(request: Request, store: GrantStore, login: Login, config = oauthConfig()) {
  if (!config) return errorResponse('temporarily_unavailable', 503)
  const { searchParams: params, search } = new URL(request.url)
  if (search.length > 8192 || !uniqueParams(params) || params.get('client_id') !== config.clientId ||
    params.get('redirect_uri') !== config.redirect) return errorResponse('invalid_request')

  // Redirect only to the exact pre-registered callback, on both success and failure.
  const { redirect, issuer } = config
  function finish(key: 'code' | 'error', value: string) {
    const target = new URL(redirect)
    target.searchParams.set(key, value)
    target.searchParams.set('iss', issuer)
    if (params.has('state')) target.searchParams.set('state', params.get('state')!)
    return new Response(null, { status: 303, headers: {
      ...privateHeaders, Location: target.href, 'Set-Cookie': `${cookieName}=; ${cookieOptions}; Max-Age=0`,
    } })
  }
  if (params.get('response_type') !== 'code') return finish('error', 'unsupported_response_type')
  if (params.get('resource') !== config.resource) return finish('error', 'invalid_target')
  const challenge = params.get('code_challenge')
  if (params.get('code_challenge_method') !== 'S256' || !challenge || !/^[a-zA-Z0-9_-]{43}$/.test(challenge)) {
    return finish('error', 'invalid_request')
  }
  const requested = (params.get('scope') ?? defaultScope).split(' ')
  const allowed = scopes.filter(s => requested.includes(s))
  if (!allowed.length || allowed.length !== requested.length ||
    (!allowed.includes('blog:read') && allowed.some(s => s === 'blog:write' || s === 'blog:publish'))) {
    return finish('error', 'invalid_scope')
  }

  const session = await login()
  if (!session?.user && request.method === 'GET') {
    const url = new URL('/zh/login', config.issuer)
    url.searchParams.set('callbackUrl', '/oauth/authorize' + search)
    return new Response(null, { status: 303, headers: { ...privateHeaders, Location: url.href } })
  }
  const userId = session?.user?.id
  const admin = process.env.ADMIN_EMAIL?.trim().toLowerCase()
  if (!userId || !admin || session.user?.email?.trim().toLowerCase() !== admin) return errorResponse('access_denied', 403)

  // Bind the form to this browser, current user, exact request (including PKCE and state) and client.
  const binding = (nonce: string) => digest(JSON.stringify([nonce, userId, config.binding, params.toString()]))
  if (request.method === 'GET') {
    const nonce = randomToken()
    return new Response(consentPage(allowed, binding(nonce)), { headers: {
      ...privateHeaders, 'Content-Type': 'text/html; charset=utf-8',
      // Keep Origin on the same-site form POST, but never leak the request to ChatGPT.
      'Referrer-Policy': 'strict-origin',
      'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'self' https://chatgpt.com",
      'Set-Cookie': `${cookieName}=${nonce}; ${cookieOptions}; Max-Age=600`,
    } })
  }
  if (request.headers.get('origin') !== config.issuer) return errorResponse('access_denied', 403)
  const cookie = request.headers.get('cookie')?.split(/;\s*/).find(v => v.startsWith(cookieName + '='))
  const nonce = cookie?.slice(cookieName.length + 1)
  const form = await readForm(request)
  if (!nonce || !form || !equalSecret(form.get('csrf') ?? '', binding(nonce))) return errorResponse('access_denied', 403)
  const approved = allowed.filter(s => form.get(s) === 'yes')
  if (form.get('decision') !== 'allow' || !approved.length) return finish('error', 'access_denied')
  if (!approved.includes('blog:read') && approved.some(s => s === 'blog:write' || s === 'blog:publish')) {
    return finish('error', 'invalid_scope')
  }
  const code = await store.issue(config, userId, challenge, approved)
  return finish('code', code)
}
