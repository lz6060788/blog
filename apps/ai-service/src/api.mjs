import { createServer } from 'node:http'
import { z } from 'zod'
import { verifyAccess } from './access.mjs'
import { BLOG_PRESET } from './composition.mjs'

const createSchema = z.object({ context: z.literal('blog') }).strict()
const selectionSchema = z.object({ provider: z.string().min(1).max(200), model: z.string().min(1).max(200), reasoningEffort: z.string().max(100).optional() }).strict()
const messageSchema = z.object({ text: z.string().trim().min(1).max(12000) }).strict()
const searchSchema = z.object({ query: z.string().trim().min(1).max(200), sources: z.array(z.enum(['blog', 'history'])).min(1).max(2).default(['blog', 'history']) }).strict()
const financeSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('add'), args: z.object({ code: z.string().trim().min(1).max(30) }).strict() }).strict(),
  ...['get', 'refresh', 'analyze', 'exportCompany'].map(action => z.object({ action: z.literal(action), args: z.object({ id: z.string().trim().min(1).max(100) }).strict() }).strict()),
])
async function body(req) {
  const chunks = []; let size = 0
  for await (const chunk of req) { size += chunk.length; if (size > 20000) throw Object.assign(new Error(), { status: 413 }); chunks.push(chunk) }
  try { return JSON.parse(Buffer.concat(chunks).toString()) } catch { throw Object.assign(new Error(), { status: 400 }) }
}

export async function startApi({ harness, ownership, search, secret, port = 8787, host = '127.0.0.1' }) {
  if (!secret || secret.length < 32) throw new Error('Configure AI_AUTH_SECRET')
  if (!Number.isInteger(port) || port < 0 || port > 65535) throw new Error('Invalid AI API port')
  const busy = new Set(), active = new Set(), rates = new Map()
  const server = createServer(async (req, res) => {
    const json = (status, value) => { res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(value)) }
    res.setHeader('Cache-Control', 'no-store'); res.setHeader('X-Content-Type-Options', 'nosniff')
    if (req.url === '/healthz' && req.method === 'GET') { json(200, { ok: true, service: 'blog-ai-harness' }); return }
    const origin = req.headers.origin
    // Private server-to-server API. It is not a CORS-enabled browser entry point.
    if (origin || req.method === 'OPTIONS') { json(403, { error: '请通过博客服务访问' }); return }
    const claim = verifyAccess(req.headers.authorization?.replace(/^Bearer /, ''), secret)
    if (!claim) { json(401, { error: '请重新登录博客' }); return }
    const now = Date.now(); let rate = rates.get(claim.sub)
    if (!rate || rate.until < now) { rate = { count: 0, until: now + 60000 }; rates.set(claim.sub, rate) }
    if (++rate.count > 120) { json(429, { error: '请求过于频繁，请稍后再试' }); return }
    const abort = new AbortController(); active.add(abort)
    const timeout = setTimeout(() => abort.abort(), 300000)
    res.on('close', () => { if (!res.writableEnded) abort.abort() })
    let locked
    try {
      const path = new URL(req.url, 'http://localhost').pathname
      if (path === '/v1/models' && req.method === 'GET') { json(200, await harness.models()); return }
      if (path === '/v1/sessions' && req.method === 'GET') { json(200, { sessions: ownership.list(claim.sub) }); return }
      if (path === '/v1/sessions' && req.method === 'POST') {
        createSchema.parse(await body(req))
        const { sessionId } = await harness.create({ agentPreset: BLOG_PRESET }); await ownership.add(claim.sub, sessionId); json(201, { id: sessionId }); return
      }
      if (path === '/v1/search' && req.method === 'POST') {
        const input = searchSchema.parse(await body(req)); json(200, await search(input.query, [...new Set(input.sources)], abort.signal)); return
      }
      if (path === '/v1/finance' && req.method === 'GET') { json(200, await harness.finance('list', {}, abort.signal)); return }
      if (path === '/v1/finance' && req.method === 'POST') {
        const input = financeSchema.parse(await body(req)); json(200, await harness.finance(input.action, input.args, abort.signal)); return
      }
      const match = path.match(/^\/v1\/sessions\/([a-zA-Z0-9_-]{1,200})(?:\/(messages|model|cancel))?$/)
      if (!match) { json(404, { error: '接口不存在' }); return }
      const [, id, action] = match, session = ownership.get(claim.sub, id)
      if (!session) { json(404, { error: '会话不存在' }); return }
      if (!action && req.method === 'GET') { json(200, { ...session, owner: undefined, messages: await harness.read(id) }); return }
      if (action === 'cancel' && req.method === 'POST') { json(200, await harness.cancel(id)); return }
      if (busy.has(id)) { json(409, { error: '当前会话正在回答，请先停止或稍后再试' }); return }
      if (action === 'model' && req.method === 'PUT') {
        const selection = selectionSchema.parse(await body(req)); if (busy.has(id)) { json(409, { error: '当前会话正在回答' }); return }; busy.add(id); locked = id
        const result = await harness.selectModel(id, selection); await ownership.update(claim.sub, id, { selected: result.selected }); json(200, result); return
      }
      if (action === 'messages' && req.method === 'POST') {
        const { text } = messageSchema.parse(await body(req)); if (busy.has(id)) { json(409, { error: '当前会话正在回答' }); return }; busy.add(id); locked = id
        if (session.title === '新对话') await ownership.update(claim.sub, id, { title: text.slice(0, 36) })
        res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'X-Accel-Buffering': 'no', Connection: 'keep-alive' }); res.flushHeaders()
        const emit = (event, value) => { if (!res.destroyed) res.write(`event: ${event}\ndata: ${JSON.stringify(value)}\n\n`) }
        const heartbeat = setInterval(() => { if (!res.destroyed) res.write(': keepalive\n\n') }, 15000)
        try { emit('start', { id }); const messages = await harness.prompt(id, text, emit, abort.signal); emit('done', { messages }) }
        catch { emit('error', { error: abort.signal.aborted ? '生成已停止或超时' : 'DSH 生成失败，请检查模型插件配置' }) }
        finally { clearInterval(heartbeat); res.end() }
        return
      }
      json(405, { error: '请求方法不支持' })
    } catch (error) {
      if (!res.headersSent) json(error instanceof z.ZodError ? 400 : error.status || 502, { error: error instanceof z.ZodError ? '请求参数不合法' : 'AI 服务暂时不可用，请检查后端插件状态' })
      else res.end()
    } finally { if (locked) busy.delete(locked); clearTimeout(timeout); active.delete(abort) }
  })
  server.headersTimeout = 10000; server.requestTimeout = 30000
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(port, host, resolve) })
  return { port: server.address().port, close: () => { for (const abort of active) abort.abort(); return new Promise(resolve => { server.close(resolve); server.closeAllConnections() }) } }
}
