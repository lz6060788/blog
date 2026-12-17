import { createHash, createHmac, timingSafeEqual } from 'node:crypto'
import type { OAuthMetadata, OAuthProtectedResourceMetadata } from '@modelcontextprotocol/sdk/shared/auth.js'

export const scopes = ['blog:read', 'blog:write', 'blog:upload', 'blog:publish'] as const
export type Scope = typeof scopes[number]
export const defaultScope = scopes.slice(0, 3).join(' ')
export const resourceMetadataPath = '/.well-known/oauth-protected-resource/api/mcp'
const stableRedirect = 'https://chatgpt.com/connector_platform_oauth_redirect'

export function digest(value: string) {
  return createHash('sha256').update(value).digest('base64url')
}

export function equalSecret(a: string, b: string) {
  return timingSafeEqual(createHash('sha256').update(a).digest(), createHash('sha256').update(b).digest())
}

// A single, pre-registered confidential client. Never derive the issuer from a Host header.
export function oauthConfig(env = process.env) {
  const issuer = env.BLOG_PUBLIC_URL
  const clientId = env.BLOG_MCP_OAUTH_CLIENT_ID
  const secret = env.BLOG_MCP_OAUTH_CLIENT_SECRET
  const redirect = env.BLOG_MCP_OAUTH_REDIRECT_URI || stableRedirect
  if (!issuer || !URL.canParse(issuer) || new URL(issuer).origin !== issuer || !issuer.startsWith('https://')) return null
  if (!clientId || !/^[a-zA-Z0-9._~-]{1,128}$/.test(clientId)) return null
  if (!secret || !/^[a-zA-Z0-9._~-]{32,256}$/.test(secret) ||
      [env.BLOG_MCP_API_TOKEN, env.AUTH_SECRET, env.NEXTAUTH_SECRET, env.BLOG_KNOWLEDGE_TOKEN].includes(secret)) return null
  if (redirect !== stableRedirect && !/^https:\/\/chatgpt\.com\/connector\/oauth\/[a-zA-Z0-9_-]+$/.test(redirect)) return null

  const resource = `${issuer}/api/mcp`
  // Rotating client credentials or changing the redirect / audience invalidates existing grants.
  const binding = createHmac('sha256', secret).update(JSON.stringify([clientId, redirect, resource])).digest('hex')
  return { issuer, clientId, secret, redirect, resource, binding }
}

export type OAuthConfig = NonNullable<ReturnType<typeof oauthConfig>>

export function authenticateHeader(config = oauthConfig()) {
  const realm = 'Bearer realm="personal-blog-mcp"'
  return config
    ? `${realm}, resource_metadata="${config.issuer}${resourceMetadataPath}", scope="${defaultScope}"`
    : realm
}

export function metadata(kind: 'resource' | 'server', config = oauthConfig()) {
  if (!config) return new Response(null, { status: 404, headers: { 'Cache-Control': 'no-store' } })
  const { issuer, resource, redirect } = config
  const document: OAuthMetadata | OAuthProtectedResourceMetadata = kind === 'resource' ? {
    resource,
    authorization_servers: [issuer],
    bearer_methods_supported: ['header'],
    scopes_supported: [...scopes],
  } : {
    issuer,
    authorization_endpoint: `${issuer}/oauth/authorize`,
    token_endpoint: `${issuer}/oauth/token`,
    revocation_endpoint: `${issuer}/oauth/revoke`,
    authorization_response_iss_parameter_supported: redirect === stableRedirect,
    token_endpoint_auth_methods_supported: ['client_secret_basic'],
    revocation_endpoint_auth_methods_supported: ['client_secret_basic'],
    response_types_supported: ['code'],
    grant_types_supported: ['authorization_code', 'refresh_token'],
    code_challenge_methods_supported: ['S256'],
    scopes_supported: [...scopes],
  }
  return Response.json(document, { headers: { 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store' } })
}
