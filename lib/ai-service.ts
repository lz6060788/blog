import { createHash, createHmac } from 'node:crypto'
import { isIP } from 'node:net'

export function isAiOwner(email: string | null | undefined, adminEmail = process.env.ADMIN_EMAIL): boolean {
  return Boolean(email && adminEmail && email.toLowerCase().trim() === adminEmail.toLowerCase().trim())
}

export function aiServiceUrl(value: string | undefined): string | null {
  if (!value) return null
  try {
    const url = new URL(value)
    if (url.username || url.password || url.search || url.hash || url.pathname !== '/') return null
    // Server-owned deployment configuration, never supplied by the browser.
    // HTTP is needed for private Compose / cluster service DNS (e.g. ai:8787).
    const privateHost = ['127.0.0.1', 'localhost', '[::1]', 'ai', 'dsh'].includes(url.hostname)
      || (isIP(url.hostname) === 4 && /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(url.hostname))
      || url.hostname.endsWith('.svc.cluster.local')
    if (url.protocol !== 'https:' && !(url.protocol === 'http:' && privateHost)) return null
    return url.origin
  } catch { return null }
}

export function issueAiAccess(subject: string, secret: string, now = Date.now()) {
  if (secret.length < 32) throw new Error('AI signing secret is not configured')
  const iat = Math.floor(now / 1000), exp = iat + 300
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url')
  const body = Buffer.from(JSON.stringify({ iss: 'blog', aud: 'blog-ai', sub: createHash('sha256').update(subject).digest('hex'), scope: 'owner', app: 'blog', preset: 'personal-knowledge', iat, exp })).toString('base64url')
  const signature = createHmac('sha256', secret).update(`${header}.${body}`).digest('base64url')
  return { token: `${header}.${body}.${signature}`, expiresAt: exp * 1000 }
}

export function aiRequestAllowed(request: Request, publicUrl = process.env.BLOG_PUBLIC_URL): boolean {
  if (request.headers.get('sec-fetch-site') === 'cross-site') return false
  try {
    const expected = new URL(publicUrl || request.url).origin
    const origin = request.headers.get('origin')
    return origin ? origin === expected : request.method === 'GET'
  } catch { return false }
}
