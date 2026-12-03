'use client'

import { usePathname } from 'next/navigation'
import { useEffect, useRef } from 'react'

export function PetEntry({ locale = 'zh', preserveHomepage = false, inline = false }: { locale?: string; preserveHomepage?: boolean; inline?: boolean }) {
  const pathname = usePathname()
  const mount = useRef<HTMLDivElement>(null)
  const hidden = preserveHomepage && /^\/(?:zh|en)?\/?$/.test(pathname)
  useEffect(() => {
    const container = mount.current
    if (hidden || !container) return
    let cancelled = false
    let element: HTMLElement | undefined
    // Load browser-only code after hydration; Next owns the module/chunk URLs.
    void import('./pet-element.mjs').then(({ registerAiPet }) => {
      if (cancelled) return
      registerAiPet()
      element = document.createElement('blog-ai-pet')
      if (inline) element.setAttribute('inline', '')
      element.setAttribute('lang', locale)
      container.appendChild(element)
    }).catch(error => console.error('Unable to load the AI chat plugin', error))
    return () => { cancelled = true; element?.remove() }
  }, [inline, locale, hidden])
  if (hidden) return null
  return <div ref={mount} />
}
