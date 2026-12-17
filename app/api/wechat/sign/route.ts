import { BodyTooLarge, readBoundedJson } from '@/server/http/read-json'
import { createWechatSigner } from '@/server/services/wechat-sign'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const home = 'https://static.theirises.cn/life-is-like-a-boat/'
const configuredPages = process.env.WECHAT_SIGN_ALLOWED_PAGES?.trim() || `${home},${home}index.html`
const pages = new Map<string, string>()
for (const entry of configuredPages.split(',')) {
  const page = entry.trim()
  if (!page.startsWith('https://') || /[?#*\\\s]/.test(page) || !URL.canParse(page)) continue
  const parsed = new URL(page)
  if (!parsed.username && !parsed.password) pages.set(parsed.href, parsed.origin)
}
const origins = new Set(pages.values())
const baseHeaders = { 'Cache-Control': 'no-store', Vary: 'Origin' }

function corsHeaders(origin: string) {
  return {
    ...baseHeaders,
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'POST',
    'Access-Control-Allow-Headers': 'Content-Type',
  }
}

export function OPTIONS(request: Request) {
  const origin = request.headers.get('origin')
  if (!origin || !origins.has(origin)) return new Response(null, { status: 403, headers: baseHeaders })
  return new Response(null, { status: 204, headers: corsHeaders(origin) })
}

const appId = process.env.WECHAT_APP_ID?.trim()
const appSecret = process.env.WECHAT_APP_SECRET?.trim()
const sign = appId && appSecret ? createWechatSigner({ appId, appSecret }) : null

export async function POST(request: Request) {
  const origin = request.headers.get('origin')
  if (origin !== null && !origins.has(origin)) {
    return Response.json({ error: 'origin_rejected' }, { status: 403, headers: baseHeaders })
  }
  const headers = origin ? corsHeaders(origin) : baseHeaders
  const fail = (status: number, error: string) => Response.json({ error }, { status, headers })
  if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    return fail(415, 'json_required')
  }
  let body: unknown
  try {
    body = await readBoundedJson(request, 8192)
  } catch (error) {
    return error instanceof BodyTooLarge ? fail(413, 'too_large') : fail(400, 'invalid_body')
  }
  if (!body || typeof body !== 'object' || !('url' in body) || typeof body.url !== 'string') {
    return fail(400, 'invalid_body')
  }
  // Compare the literal page path. Parsing and serializing the URL can change the signature.
  const { url } = body
  const pageOrigin = pages.get(url.split('?', 1)[0])
  if (!pageOrigin || (origin && origin !== pageOrigin) || /[\s#\\\x00-\x1f\x7f]/.test(url)) {
    return fail(403, 'page_rejected')
  }
  if (!sign) return fail(503, 'signature_unavailable')
  try {
    const payload = await sign(url)
    return payload ? Response.json(payload, { headers }) : fail(503, 'signature_unavailable')
  } catch {
    return fail(502, 'signature_unavailable')
  }
}
