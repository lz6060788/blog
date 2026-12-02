import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js'
import { knowledgeAuthStatus } from '@/server/knowledge/auth'
import { createKnowledgeMcpServer } from '@/server/knowledge/mcp'
import { limitedJson } from '@/server/knowledge/body'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function POST(request: Request) {
  const status = knowledgeAuthStatus(request)
  const headers = { 'Cache-Control': 'no-store', 'WWW-Authenticate': 'Bearer realm="blog-knowledge"' }
  if (status !== 200) return Response.json({ error: status === 503 ? 'Knowledge service is not configured' : 'Access denied' }, { status, headers })
  if (Number(request.headers.get('content-length')) > 16384) return new Response(null, { status: 413 })
  let body: unknown
  try { body = await limitedJson(request) } catch (error) { return new Response(null, { status: error instanceof Error && error.message === 'BODY_TOO_LARGE' ? 413 : 400 }) }
  const { createBlogKnowledgeRepository } = await import('@/server/knowledge/repository')
  const origin = process.env.BLOG_PUBLIC_URL || new URL(request.url).origin
  const server = createKnowledgeMcpServer(createBlogKnowledgeRepository(origin))
  const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true })
  try {
    await server.connect(transport)
    const response = await transport.handleRequest(request, { parsedBody: body })
    // JSON transport is finite; materialize before closing this request's server.
    return new Response(await response.arrayBuffer(), { status: response.status, headers: { ...Object.fromEntries(response.headers), 'Cache-Control': 'no-store' } })
  } finally {
    await server.close()
  }
}

export function GET() { return new Response(null, { status: 405, headers: { Allow: 'POST' } }) }
