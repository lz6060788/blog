import { sql } from 'drizzle-orm'

import { db } from '@/server/db'
import { users } from '@/server/db/schema'
import { equalSecret, oauthConfig, type Scope } from './oauth/config'
import { GrantStore } from './oauth/grants'

export class McpAuthError extends Error {
  constructor(
    message: string,
    public readonly status: number
  ) {
    super(message)
    this.name = 'McpAuthError'
  }
}

function bearerToken(request: Request): string | null {
  const authorization = request.headers.get('authorization')
  if (!authorization?.startsWith('Bearer ')) return null
  return authorization.slice('Bearer '.length).trim()
}

export async function authenticateMcpRequest(request: Request, database = db): Promise<{ userId: string, scopes?: Scope[] }> {
  const expectedToken = process.env.BLOG_MCP_API_TOKEN
  const actualToken = bearerToken(request)
  // The existing private Codex credential is independent of OAuth configuration and storage.
  if (expectedToken && expectedToken.length >= 32 && actualToken && equalSecret(actualToken, expectedToken)) {
    return resolveMcpAdminUser(database)
  }
  const config = oauthConfig()
  if (!config && (!expectedToken || expectedToken.length < 32)) throw new McpAuthError('MCP 鉴权未配置', 503)
  if (config && actualToken) {
    const grant = await new GrantStore(database).authenticate(config, actualToken, process.env.ADMIN_EMAIL ?? '')
    if (grant) return grant
  }
  throw new McpAuthError('无效的 MCP Bearer Token', 401)
}

export async function resolveMcpAdminUser(database = db): Promise<{ userId: string }> {
  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase()
  if (!adminEmail) {
    throw new McpAuthError('ADMIN_EMAIL 未配置', 503)
  }

  const adminRows = await database
    .select({ id: users.id })
    .from(users)
    .where(sql`lower(${users.email}) = ${adminEmail}`)
    .limit(1)

  if (!adminRows[0]) {
    throw new McpAuthError('找不到与 ADMIN_EMAIL 对应的博客用户，请先登录博客一次', 403)
  }

  return { userId: adminRows[0].id }
}
