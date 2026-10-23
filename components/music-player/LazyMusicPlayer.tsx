'use client'

import dynamic from 'next/dynamic'
import { usePathname } from 'next/navigation'

const MusicPlayerWrapper = dynamic(
  () => import('./MusicPlayerWrapper').then((module) => module.MusicPlayerWrapper),
  { ssr: false },
)

export function LazyMusicPlayer() {
  const pathname = usePathname()
  // This full-screen study supplies its own controls; keep other routes intact.
  if (/^\/(?:en\/|zh\/)?lab\/garden\/?$/.test(pathname || '')) return null
  return <MusicPlayerWrapper />
}
