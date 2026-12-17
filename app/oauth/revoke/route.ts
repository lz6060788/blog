import { db } from '@/server/db'
import { GrantStore } from '@/server/mcp/oauth/grants'
import { tokenResponse } from '@/server/mcp/oauth/http'

export function POST(request: Request) {
  return tokenResponse(request, new GrantStore(db), 'revoke')
}
