'use client'

import { usePathname } from 'next/navigation'
import { MusicPlayer } from './MusicPlayer'

export function MusicPlayerWrapper() {
  const pathname = usePathname()
  // Keep the audio mounted when navigating back to the full-screen illustration.
  const onHome = /^\/(?:zh\/?|en\/?)?$/.test(pathname)
  return (
    <div hidden={onHome}>
      <MusicPlayer position="left" />
    </div>
  )
}
