import { aiRequestAllowed, aiServiceUrl, isAiOwner, issueAiAccess } from './ai-service'

type Identity = { id?: string | null; email?: string | null } | null | undefined
type Options = {
  user: Identity
  serviceUrl?: string
  secret?: string
  adminEmail?: string
  publicUrl?: string
  fetcher?: typeof fetch
}
const headers = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }
const error = (status: number, message: string) => Response.json({ error: message }, { status, headers })

function allowedRoute(method: string, path: string) {
  if (method === 'GET') return /^v1\/(models|sessions(?:\/[a-zA-Z0-9_-]{1,200})?|finance)$/.test(path)
  if (method === 'PUT') return /^v1\/sessions\/[a-zA-Z0-9_-]{1,200}\/model$/.test(path)
  if (method === 'POST') return /^v1\/(sessions(?:\/[a-zA-Z0-9_-]{1,200}\/(messages|cancel))?|search|finance)$/.test(path)
  return false
}

async function readBody(request: Request) {
  if (!request.headers.get('content-type')?.startsWith('application/json')) throw 415
  const reader = request.body?.getReader()
  if (!reader) throw 400
  const chunks: Uint8Array[] = []; let size = 0
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.byteLength
      if (size > 20000) { await reader.cancel(); throw 413 }
      chunks.push(value)
    }
  } finally { reader.releaseLock() }
  const raw = Buffer.concat(chunks).toString('utf8')
  try { JSON.parse(raw) } catch { throw 400 }
  return raw
}

/** Fixed-destination BFF: cookies stay in Blog; service credentials stay on the server. */
export async function proxyAi(request: Request, segments: string[], options: Options) {
  if (!aiRequestAllowed(request, options.publicUrl)) return error(403, '来源未获授权')
  if (!options.user?.email || !isAiOwner(options.user.email, options.adminEmail)) return error(401, '请先使用博客管理员账号登录')
  const path = segments.join('/')
  if (!allowedRoute(request.method, path) || new URL(request.url).search) return error(404, '接口不存在')
  const origin = aiServiceUrl(options.serviceUrl), secret = options.secret
  if (!origin || !secret || secret.length < 32) return error(503, 'AI 服务尚未配置')
  let body: string | undefined
  try {
    if (request.method !== 'GET') body = await readBody(request)
    if (path === 'v1/sessions' && request.method === 'POST') {
      const input = JSON.parse(body!)
      if (!input || Array.isArray(input) || typeof input !== 'object' || Object.keys(input).length) throw 400
      // The authenticated entry point chooses capabilities, never arbitrary client MCP URLs.
      body = JSON.stringify({ context: 'blog' })
    }
  } catch (status) { return error(typeof status === 'number' ? status : 400, '请求参数不合法') }
  const controller = new AbortController()
  const abort = () => controller.abort()
  request.signal.addEventListener('abort', abort, { once: true })
  if (request.signal.aborted) abort()
  const timer = setTimeout(abort, 300000)
  const cleanup = () => { clearTimeout(timer); request.signal.removeEventListener('abort', abort) }
  try {
    const { token } = issueAiAccess(options.user.id || options.user.email, secret)
    const upstream = await (options.fetcher || fetch)(`${origin}/${path}`, {
      method: request.method, body, cache: 'no-store', redirect: 'error', signal: controller.signal,
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    })
    if (!upstream.ok) {
      await upstream.body?.cancel(); cleanup()
      const status = [400, 404, 409, 413, 429].includes(upstream.status) ? upstream.status : 502
      return error(status, ({ 400: '请求参数不合法', 404: '会话或接口不存在', 409: '当前会话正在回答', 413: '内容过长', 429: '请求过于频繁，请稍后再试' } as Record<number, string>)[status] || 'AI 服务暂时不可用')
    }
    const reader = upstream.body?.getReader()
    if (!reader) { cleanup(); return error(502, 'AI 服务未返回内容') }
    // Keep the upstream request alive for the full SSE stream, and cancel it on disconnect.
    const stream = new ReadableStream<Uint8Array>({
      async pull(target) {
        try { const { done, value } = await reader.read(); if (done) { cleanup(); target.close() } else target.enqueue(value) }
        catch (cause) { cleanup(); target.error(cause) }
      },
      async cancel() { abort(); cleanup(); await reader.cancel() },
    })
    return new Response(stream, { status: upstream.status, headers: {
      ...headers, 'Content-Type': upstream.headers.get('content-type')?.includes('text/event-stream') ? 'text/event-stream; charset=utf-8' : 'application/json; charset=utf-8',
      'X-Accel-Buffering': 'no',
    } })
  } catch { cleanup(); return error(502, 'AI 服务暂时不可用') }
}
