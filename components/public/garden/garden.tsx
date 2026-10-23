'use client'

import { useEffect, useRef, useState } from 'react'
import { Moon, Pause, Play, Sun } from 'lucide-react'
import { Link } from '@/app/i18n/routing'
import {
  createParticleGarden,
  GARDEN_TIPS,
  type GardenLayout,
  type GardenInteraction,
  type ParticleGardenController,
} from './particle-field'
import styles from './garden.module.css'

type Props = {
  locale: string
  copyright: string
  year: number
  registrations: { label: string; href: string }[]
}

export function Garden({ locale, copyright, year, registrations }: Props) {
  const zh = locale === 'zh'
  const root = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const controller = useRef<ParticleGardenController | null>(null)
  const interaction = useRef<GardenInteraction>({ active: -1, paused: false })
  const [layout, setLayout] = useState<GardenLayout | null>(null)
  const [active, setActive] = useState(-1)
  const [paused, setPaused] = useState(false)
  const [light, setLight] = useState(false)
  const destinations = [
    { label: zh ? '实验' : 'Play', href: '/music-player-demo' },
    { label: zh ? '关于' : 'About', href: '/' },
    { label: zh ? '文章' : 'Writing', href: '/archive' },
  ]

  useEffect(() => {
    if (!canvas.current || !root.current) return
    const garden = createParticleGarden(
      canvas.current,
      root.current,
      interaction.current,
      setLayout
    )
    controller.current = garden
    return () => {
      garden.destroy()
      controller.current = null
    }
  }, [])

  useEffect(() => {
    controller.current?.refreshPalette()
  }, [light])

  function highlight(branch: number) {
    interaction.current.active = branch
    setActive(branch)
    controller.current?.invalidate()
  }

  function toggleMotion() {
    interaction.current.paused = !interaction.current.paused
    setPaused(interaction.current.paused)
    controller.current?.invalidate()
  }

  return (
    <div
      ref={root}
      className={styles.garden}
      data-particle-garden
      data-theme={light ? 'light' : 'dark'}
      data-paused={paused || undefined}
    >
      <a className={styles.skip} href="#garden-writing">
        {zh ? '跳到文章入口' : 'Skip to writing'}
      </a>
      <canvas ref={canvas} className={styles.canvas} aria-hidden="true" />
      <header className={styles.header}>
        <Link
          href="/"
          className={styles.wordmark}
          aria-label={zh ? 'Irises · 正式首页' : 'Irises · Current home'}
        >
          Irises
          <span className={styles.studyMark} aria-hidden="true">
            {' '}
            / 02
          </span>
        </Link>
        <nav
          className={styles.navigation}
          aria-label={zh ? '花园导航' : 'Garden navigation'}
        >
          {[2, 0, 1].map((branch) => (
            <Link
              key={branch}
              href={destinations[branch].href}
              onPointerEnter={() => highlight(branch)}
              onPointerLeave={() => highlight(-1)}
              onFocus={() => highlight(branch)}
              onBlur={() => highlight(-1)}
            >
              {destinations[branch].label}
            </Link>
          ))}
          <button
            className={styles.iconButton}
            type="button"
            onClick={() => setLight((value) => !value)}
            aria-label={
              light
                ? zh
                  ? '切换深色花园'
                  : 'Use dark garden'
                : zh
                  ? '切换浅色花园'
                  : 'Use light garden'
            }
          >
            {light ? (
              <Sun size={17} strokeWidth={1.4} />
            ) : (
              <Moon size={17} strokeWidth={1.4} />
            )}
          </button>
        </nav>
      </header>
      <main
        className={styles.scene}
        aria-label={
          zh
            ? '粒子花园实验：移动拨动轨迹，点击空白泛起涟漪'
            : 'Particle garden experiment: move to bend the flow, tap the field to make ripples'
        }
      >
        <h1 className={styles.copy}>
          <span>{zh ? '思想，自由生长。' : 'Let thoughts grow.'}</span>
          <span className={styles.eyebrow}>DIGITAL GARDEN</span>
        </h1>
        <nav
          aria-label={zh ? '探索种子' : 'Explore the seeds'}
          className={styles.seeds}
        >
          {destinations.map((destination, branch) => {
            const tip = GARDEN_TIPS[branch]
            const point = layout ? layout.project(tip) : null
            return (
              <Link
                key={destination.href}
                id={branch === 2 ? 'garden-writing' : undefined}
                href={destination.href}
                className={styles.seed}
                data-active={active === branch || undefined}
                data-branch={branch}
                aria-label={destination.label}
                style={{
                  left: point?.x ?? `${tip.x / 16}%`,
                  top: point?.y ?? `${tip.y / 9}%`,
                }}
                onPointerEnter={() => highlight(branch)}
                onPointerLeave={() => highlight(-1)}
                onFocus={() => highlight(branch)}
                onBlur={() => highlight(-1)}
              >
                <span className={styles.seedRing} aria-hidden="true" />
                <span className={styles.seedCore} aria-hidden="true" />
                <span className={styles.seedLabel}>{destination.label}</span>
              </Link>
            )
          })}
        </nav>
      </main>
      <div className={styles.controls}>
        <span aria-hidden="true">
          {zh ? '移动 · 轻触 · 探索' : 'MOVE · TOUCH · EXPLORE'}
        </span>
        <button
          type="button"
          className={styles.iconButton}
          aria-pressed={paused}
          aria-label={
            paused
              ? zh
                ? '继续花园动画'
                : 'Resume garden motion'
              : zh
                ? '暂停花园动画'
                : 'Pause garden motion'
          }
          onClick={toggleMotion}
        >
          {paused ? (
            <Play size={14} strokeWidth={1.5} />
          ) : (
            <Pause size={14} strokeWidth={1.5} />
          )}
        </button>
      </div>
      <footer className={styles.footer} data-garden-footer>
        {registrations.length > 0 && (
          <nav aria-label={zh ? '备案信息' : 'Site registrations'}>
            {registrations.map(({ label, href }) => (
              <a
                key={href}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
              >
                {label}
              </a>
            ))}
          </nav>
        )}
        <span>
          © {year} {copyright}
        </span>
      </footer>
    </div>
  )
}
