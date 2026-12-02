import { timingSafeEqual } from 'node:crypto'

/** Separate read credential: never accept the privileged authoring MCP token. */
export function knowledgeAuthStatus(request: Request, token = process.env.BLOG_KNOWLEDGE_TOKEN): number {
  if (!token || token.length < 32) return 503
  const origin = request.headers.get('origin')
  if (origin && origin !== new URL(request.url).origin) return 403
  const authorization = request.headers.get('authorization') || ''
  if (!authorization.startsWith('Bearer ')) return 401
  const actual = Buffer.from(authorization.slice(7))
  const expected = Buffer.from(token)
  return actual.length === expected.length && timingSafeEqual(actual, expected) ? 200 : 401
}
