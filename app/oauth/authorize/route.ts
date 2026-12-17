import { auth } from '@/server/auth/config'
import { db } from '@/server/db'
import { authorize } from '@/server/mcp/oauth/authorize'
import { GrantStore } from '@/server/mcp/oauth/grants'

export const dynamic = 'force-dynamic'

export function GET(request: Request) {
  return authorize(request, new GrantStore(db), () => auth())
}

export const POST = GET
