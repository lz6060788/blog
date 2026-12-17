import { createHash, randomBytes } from 'node:crypto'

const WECHAT_API = 'https://api.weixin.qq.com/cgi-bin/'
const INVALID_TOKEN = new Set([40001, 40014, 42001])

type Credential = { value: string; refreshAt: number }
type SignerOptions = {
  appId: string
  appSecret: string
  fetcher?: typeof fetch
  now?: () => number
}

export function wechatSignature(ticket: string, nonce: string, timestamp: number, url: string) {
  const text = `jsapi_ticket=${ticket}&noncestr=${nonce}&timestamp=${timestamp}&url=${url}`
  return createHash('sha1').update(text, 'utf8').digest('hex')
}

class WechatApiError extends Error {
  constructor(readonly field: string, readonly code?: number) {
    super('WeChat credential request failed')
  }
}

// One signer per server process. Only credentials are reused across requests.
export function createWechatSigner({ appId, appSecret, fetcher = fetch, now = Date.now }: SignerOptions) {
  let token: Credential | undefined
  let ticket: Credential | undefined
  let pending: Promise<Credential> | undefined
  let retryAt = 0

  async function credential(field: 'access_token' | 'ticket', path: string, init?: RequestInit): Promise<Credential> {
    const started = now()
    const response = await fetcher(WECHAT_API + path, {
      ...init, cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(2500),
    })
    if (!response.ok) throw new WechatApiError(field)
    const data = await response.json()
    if (data?.errcode !== undefined && data.errcode !== 0) {
      throw new WechatApiError(field, Number.isSafeInteger(data.errcode) ? data.errcode : undefined)
    }
    const value = data?.[field]
    const ttl = data?.expires_in
    if (typeof value !== 'string' || !value.trim() || !Number.isSafeInteger(ttl) || ttl <= 0) {
      throw new WechatApiError(field)
    }
    // stable_token can return the remaining lifetime of a previously issued token.
    return { value, refreshAt: started + (ttl - Math.min(120, ttl * 0.1)) * 1000 }
  }

  async function refreshTicket(retry = true): Promise<Credential> {
    if (!token || token.refreshAt <= now()) {
      token = await credential('access_token', 'stable_token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ grant_type: 'client_credential', appid: appId, secret: appSecret, force_refresh: false }),
      })
    }
    const query = new URLSearchParams({ access_token: token.value, type: 'jsapi' })
    try {
      return await credential('ticket', 'ticket/getticket?' + query)
    } catch (error) {
      if (error instanceof WechatApiError && INVALID_TOKEN.has(error.code ?? 0)) {
        token = undefined
        if (retry) return refreshTicket(false)
      }
      throw error
    }
  }

  return async function sign(url: string) {
    if (now() < retryAt) return null
    if (!ticket || ticket.refreshAt <= now()) {
      pending ??= refreshTicket().catch((error) => {
        retryAt = now() + 5000
        // Fetch errors and response bodies can contain credentials. Log only known fields.
        console.error('[wechat] Credential unavailable', error instanceof WechatApiError ? [error.field, error.code] : [])
        throw new Error('WeChat signature unavailable')
      }).finally(() => { pending = undefined })
      ticket = await pending
    }
    const timestamp = Math.floor(now() / 1000)
    const nonceStr = randomBytes(16).toString('hex')
    const signature = wechatSignature(ticket.value, nonceStr, timestamp, url)
    return { appId, timestamp, nonceStr, signature }
  }
}
