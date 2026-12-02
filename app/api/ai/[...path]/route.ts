import { proxyAi } from '@/lib/ai-proxy'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

async function forward(request: Request, { params }: { params: { path: string[] } }) {
  const { auth } = await import('@/server/auth/config')
  const session = await auth()
  return proxyAi(request, params.path, {
    user: session?.user, serviceUrl: process.env.AI_SERVICE_URL, secret: process.env.AI_AUTH_SECRET,
    adminEmail: process.env.ADMIN_EMAIL, publicUrl: process.env.BLOG_PUBLIC_URL,
  })
}

export { forward as GET, forward as POST, forward as PUT }
