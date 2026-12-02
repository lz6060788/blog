'use client'

import Script from 'next/script'
import { usePathname } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'

export function PetEntry({ locale = 'zh', preserveHomepage = false, inline = false }: { locale?: string; preserveHomepage?: boolean; inline?: boolean }) {
  const pathname = usePathname()
  const mount = useRef<HTMLDivElement>(null)
  const [ready, setReady] = useState(false)
  const hidden = preserveHomepage && /^\/(?:zh|en)?\/?$/.test(pathname)
  useEffect(() => {
    if (!ready || hidden || !mount.current) return
    const element = document.createElement('blog-ai-pet')
    if (inline) element.setAttribute('inline', '')
    element.setAttribute('lang', locale)
    mount.current.appendChild(element)
    return () => element.remove()
  }, [inline, locale, ready, hidden])
  if (hidden) return null
  return <><Script src="/plugins/ai-pet.js" strategy="afterInteractive" onReady={() => setReady(true)} /><div ref={mount} /></>
}
