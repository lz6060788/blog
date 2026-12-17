// Only local admin pages and the validated OAuth consent endpoint can resume a login.
export function loginTarget(value: string | null, baseUrl = 'https://local.invalid'): string {
  if (!value) return '/admin'
  try {
    const url = new URL(value, baseUrl)
    if (url.origin !== new URL(baseUrl).origin) return '/admin'
    if (url.pathname === '/oauth/authorize' || /^\/admin(?:\/|$)/.test(url.pathname)) {
      return url.pathname + url.search + url.hash
    }
    if (/^\/(?:(?:zh|en)\/)?login$/.test(url.pathname)) {
      const target = url.searchParams.get('callbackUrl')
      if (target) {
        const next = new URL(target, baseUrl)
        if (next.origin === url.origin && (next.pathname === '/oauth/authorize' || /^\/admin(?:\/|$)/.test(next.pathname))) {
          return next.pathname + next.search + next.hash
        }
      }
    }
  } catch { /* Invalid callbacks return to the dashboard. */ }
  return '/admin'
}
