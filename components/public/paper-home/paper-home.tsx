'use client'

import { useEffect, useRef } from 'react'
import { useTheme } from 'next-themes'
import { useLocale, useTranslations } from 'next-intl'
import { Link } from '@/app/i18n/routing'
import { mountStage } from './stage'
import styles from './paper-home.module.css'

export function PaperHome() {
  const t = useTranslations('home')
  const locale = useLocale()
  const { resolvedTheme, setTheme } = useTheme()
  const host = useRef<HTMLDivElement>(null)
  const controller = useRef<ReturnType<typeof mountStage>>()
  const star = t('star'),
    lamp = t('lamp'),
    train = t('train')

  useEffect(() => {
    const stage = mountStage(host.current!, { star, lamp, train })
    controller.current = stage
    return () => {
      stage.destroy()
      controller.current = undefined
    }
  }, [star, lamp, train])

  useEffect(() => {
    if (resolvedTheme) controller.current?.setNight(resolvedTheme === 'dark')
  }, [resolvedTheme, star, lamp, train])

  return (
    <main data-paper-home="" lang={locale} className={styles.home}>
      <header className={styles.header}>
        <h1 className={styles.brand} lang="en">
          Irises
        </h1>
        <nav aria-label={t('navigation')}>
          <Link href="/archive">{t('writing')}</Link>
          <Link href="/music-player-demo">{t('experiments')}</Link>
          <Link href="/about">{t('about')}</Link>
          <button
            type="button"
            className={styles.theme}
            aria-label={t('switchTheme')}
            onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}
          >
            <svg width="26" height="26" viewBox="0 0 32 32" aria-hidden="true">
              <circle r="12.6" cx="16" cy="16" fill="none" stroke="currentColor" strokeWidth="1.5" />
              <path d="M16 3.4a12.6 12.6 0 010 25.2Z" fill="currentColor" />
            </svg>
          </button>
        </nav>
      </header>
      <div ref={host} className={styles.art} />
    </main>
  )
}
