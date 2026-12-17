import { randomBytes } from 'node:crypto'
import { and, eq, gt, lt, or, sql } from 'drizzle-orm'
import type { db } from '@/server/db'
import { mcpGrants as grants, users } from '@/server/db/schema'
import { digest, type OAuthConfig, type Scope, scopes } from './config'

const accessLifetime = 3600
const grantLifetime = 30 * 24 * 3600
export const randomToken = () => randomBytes(32).toString('base64url')

export class GrantStore {
  constructor(private database: typeof db) {}

  async issue(config: OAuthConfig, userId: string, challenge: string, approved: Scope[]) {
    const code = randomToken()
    await this.database.delete(grants).where(lt(grants.expiresAt, new Date()))
    await this.database.insert(grants).values({
      codeHash: digest(code), userId, clientBinding: config.binding,
      challenge, scope: approved.join(' '), expiresAt: new Date(Date.now() + 120_000),
    })
    return code
  }

  // Both exchanges use an atomic compare-and-swap. Concurrent requests cannot spend
  // the same code or refresh token twice, even across distinct Next.js workers.
  async exchange(config: OAuthConfig, grant: { code: string, verifier: string } | { refresh: string, scope: string | null }) {
    const now = Date.now()
    const access = 'mcp_at_' + randomToken()
    const refresh = 'mcp_rt_' + randomToken()
    const first = 'code' in grant
    const match = first
      ? and(eq(grants.codeHash, digest(grant.code)), eq(grants.challenge, digest(grant.verifier)))
      : and(eq(grants.refreshHash, digest(grant.refresh)), grant.scope === null ? undefined : eq(grants.scope, grant.scope))
    const [result] = await this.database.update(grants).set({
      challenge: null,
      accessHash: digest(access),
      refreshHash: digest(refresh),
      accessExpiresAt: new Date(now + accessLifetime * 1000),
      ...(first ? { expiresAt: new Date(now + grantLifetime * 1000) } : {}),
    }).where(and(match, eq(grants.clientBinding, config.binding), gt(grants.expiresAt, new Date(now))))
      .returning({ scope: grants.scope, expiresAt: grants.expiresAt })
    if (!result) return null
    return {
      access_token: access, refresh_token: refresh, token_type: 'Bearer', scope: result.scope,
      expires_in: Math.min(accessLifetime, Math.ceil((result.expiresAt.getTime() - now) / 1000)),
    }
  }

  async authenticate(config: OAuthConfig, access: string, adminEmail: string) {
    if (!/^mcp_at_[\w-]{43}$/.test(access) || !adminEmail.trim()) return null
    const now = new Date()
    const [grant] = await this.database.select({ userId: grants.userId, scope: grants.scope })
      .from(grants).innerJoin(users, eq(grants.userId, users.id))
      .where(and(eq(grants.clientBinding, config.binding), eq(grants.accessHash, digest(access)),
        gt(grants.accessExpiresAt, now), gt(grants.expiresAt, now),
        sql`lower(${users.email}) = ${adminEmail.trim().toLowerCase()}`))
    if (!grant) return null
    return { userId: grant.userId, scopes: scopes.filter(s => grant.scope.split(' ').includes(s)) }
  }

  async revoke(config: OAuthConfig, token: string) {
    const hash = digest(token)
    await this.database.delete(grants).where(and(eq(grants.clientBinding, config.binding),
      or(eq(grants.accessHash, hash), eq(grants.refreshHash, hash))))
  }
}
