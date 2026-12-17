import { equalSecret, oauthConfig, scopes } from './config'
import type { GrantStore } from './grants'

export const privateHeaders = {
  'Cache-Control': 'no-store',
  Pragma: 'no-cache',
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'X-Robots-Tag': 'noindex, nofollow',
}

export function errorResponse(error: string, status = 400) {
  return Response.json({ error }, {
    status,
    headers: {
      ...privateHeaders,
      ...(status === 401 ? { 'WWW-Authenticate': 'Basic realm="MCP OAuth"' } : {}),
    },
  })
}

export function uniqueParams(params: URLSearchParams) {
  return new Set(params.keys()).size === Array.from(params.keys()).length
}

export async function readForm(request: Request) {
  const mediaType = request.headers.get('content-type')?.split(';')[0].trim().toLowerCase()
  if (mediaType !== 'application/x-www-form-urlencoded' || !request.body) return null
  const reader = request.body.getReader()
  const chunks: Uint8Array[] = []
  let size = 0
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.byteLength
      if (size > 16384) {
        await reader.cancel()
        return null
      }
      chunks.push(value)
    }
    const params = new URLSearchParams(Buffer.concat(chunks).toString('utf8'))
    return uniqueParams(params) ? params : null
  } finally {
    reader.releaseLock()
  }
}

// Accept one authentication scheme, with URL-unreserved client credentials.
export async function tokenResponse(request: Request, store: GrantStore, action: 'token' | 'revoke', config = oauthConfig()) {
  if (!config) return errorResponse('temporarily_unavailable', 503)
  const basic = request.headers.get('authorization')?.match(/^Basic ([A-Za-z0-9+/]+=*)$/i)
  if (!basic || !equalSecret(Buffer.from(basic[1], 'base64').toString('utf8'), `${config.clientId}:${config.secret}`)) {
    return errorResponse('invalid_client', 401)
  }
  const params = await readForm(request)
  if (!params || params.has('client_secret') || params.has('client_assertion') ||
    (params.has('client_id') && params.get('client_id') !== config.clientId)) return errorResponse('invalid_request')

  if (action === 'revoke') {
    const token = params.get('token')
    if (!token) return errorResponse('invalid_request')
    await store.revoke(config, token)
    return new Response(null, { headers: privateHeaders })
  }

  const grantType = params.get('grant_type')
  if (grantType !== 'authorization_code' && grantType !== 'refresh_token') return errorResponse('unsupported_grant_type')
  if (params.get('resource') !== config.resource) return errorResponse('invalid_target')
  let result
  if (grantType === 'authorization_code') {
    const code = params.get('code')
    const verifier = params.get('code_verifier')
    if (!code || !verifier || !/^[A-Za-z0-9._~-]{43,128}$/.test(verifier) ||
      params.get('redirect_uri') !== config.redirect) return errorResponse('invalid_grant')
    result = await store.exchange(config, { code, verifier })
  } else {
    const refresh = params.get('refresh_token')
    if (!refresh) return errorResponse('invalid_request')
    const requested = params.get('scope')?.split(' ')
    const scope = requested ? scopes.filter(s => requested.includes(s)).join(' ') : null
    if (requested && requested.some(s => !scopes.some(known => s === known))) return errorResponse('invalid_scope')
    result = await store.exchange(config, { refresh, scope })
  }
  if (!result) return errorResponse('invalid_grant')
  return Response.json(result, { headers: privateHeaders })
}
