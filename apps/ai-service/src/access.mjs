import { createHmac, timingSafeEqual } from 'node:crypto'

export function verifyAccess(token, secret, now = Date.now()) {
  if (!secret || secret.length < 32 || typeof token !== 'string' || token.length > 4096) return null
  try {
    const [header, body, signature, extra] = token.split('.')
    if (extra || !header || !body || !signature) return null
    const parsedHeader = JSON.parse(Buffer.from(header, 'base64url'))
    if (parsedHeader.alg !== 'HS256' || parsedHeader.typ !== 'JWT') return null
    const expected = createHmac('sha256', secret).update(`${header}.${body}`).digest()
    const actual = Buffer.from(signature, 'base64url')
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null
    const claim = JSON.parse(Buffer.from(body, 'base64url'))
    const seconds = Math.floor(now / 1000)
    if (claim.iss !== 'blog' || claim.aud !== 'blog-ai' || claim.scope !== 'owner' || !/^[a-f0-9]{64}$/.test(claim.sub)) return null
    if (claim.app !== 'blog' || claim.preset !== 'personal-knowledge') return null
    if (!Number.isInteger(claim.exp) || !Number.isInteger(claim.iat) || claim.exp <= seconds || claim.iat > seconds + 15 || claim.exp - claim.iat > 300) return null
    return claim
  } catch { return null }
}
