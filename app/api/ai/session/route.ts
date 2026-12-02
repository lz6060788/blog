import { aiRequestAllowed, aiServiceUrl, isAiOwner } from '@/lib/ai-service'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const headers = { 'Cache-Control': 'no-store' }
  if (!aiRequestAllowed(request)) return Response.json({ error: '来源未获授权' }, { status: 403, headers })
  const apiUrl = aiServiceUrl(process.env.AI_SERVICE_URL), secret = process.env.AI_AUTH_SECRET
  if (!apiUrl || !secret || secret.length < 32) return Response.json({ error: 'AI 服务尚未配置' }, { status: 503, headers })
  const { auth } = await import('@/server/auth/config')
  const session = await auth()
  const email = session?.user?.email?.toLowerCase().trim()
  if (!email || !isAiOwner(email)) return Response.json({ error: '请先使用博客管理员账号登录' }, { status: 401, headers })
  return Response.json({ ready: true, apiUrl: '/api/ai' }, { headers })
}
