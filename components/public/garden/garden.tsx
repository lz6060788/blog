'use client'

import { useRef, useState } from 'react'
import {
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useTransform,
} from 'framer-motion'
import { ArrowDown, ArrowUpRight, Pause, Play, Sprout, X } from 'lucide-react'
import { Link } from '@/app/i18n/routing'
import { ThemeToggle } from '@/components/layout/header/ThemeToggle'
import styles from './garden.module.css'

type Seed = { id: string; title: string; category: string; tags: string[] }
type Props = {
  author: { name: string; location: string; github?: string }
  seeds: Seed[]
  locale: string
}

// A deterministic family of closed curves: no canvas, images, random hydration,
// or perpetual JavaScript rendering loop is needed for the living flower.
function bloomPath(layer: number) {
  const t = layer / 42
  return (
    Array.from({ length: 181 }, (_, i) => {
      const a = (i / 180) * Math.PI * 2
      const r = (125 + 67 * Math.sin(3 * a - Math.PI / 2)) * (0.3 + t * 0.78)
      const twist = a + t * 0.42
      const x = 300 + r * Math.cos(twist)
      const y = 260 + r * Math.sin(twist) * 0.96 + 27 * (1 - t)
      return `${i ? 'L' : 'M'}${x.toFixed(2)},${y.toFixed(2)}`
    }).join(' ') + ' Z'
  )
}

const bloomPaths = Array.from({ length: 43 }, (_, i) => bloomPath(i))
const position = (i: number, count: number) => {
  const a = (i / Math.max(1, count)) * Math.PI * 2 - Math.PI / 2
  const r = i % 2 ? 205 : 168
  return { x: 300 + Math.cos(a) * r, y: 275 + Math.sin(a) * r }
}

export function Garden({ author, seeds, locale }: Props) {
  const zh = locale === 'zh'
  const chapter = useRef<HTMLElement>(null)
  const reduced = useReducedMotion()
  const [paused, setPaused] = useState(false)
  const [selected, setSelected] = useState<string | null>(null)
  const [inNetwork, setInNetwork] = useState(false)
  const { scrollYProgress } = useScroll({ target: chapter, offset: ['start start', 'end end'] })
  useMotionValueEvent(scrollYProgress, 'change', (value) => setInNetwork(value > 0.38))
  const heroOpacity = useTransform(scrollYProgress, [0, 0.23, 0.36], [1, 1, 0])
  const networkOpacity = useTransform(scrollYProgress, [0.25, 0.6], [0, 1])
  const flowerOpacity = useTransform(scrollYProgress, [0.2, 0.7], [1, 0.15])
  const rotation = useTransform(scrollYProgress, [0, 1], [0, 32])
  const nextY = useTransform(scrollYProgress, [0.35, 0.65], [28, 0])
  const selectedSeed = seeds.find((seed) => seed.id === selected)
  const topics = new Set(seeds.flatMap((seed) => seed.tags)).size
  const still = reduced || paused

  return (
    <div
      className={styles.garden}
      data-paused={still || undefined}
      data-network={inNetwork || undefined}
    >
      <a href="#garden-explore" className={styles.skip}>
        {zh ? '跳到探索入口' : 'Skip to exploration'}
      </a>
      <header className={styles.header}>
        <Link href="/" className={styles.wordmark}>
          <Sprout size={20} strokeWidth={1.4} /> {author.name}
          <span> / garden</span>
        </Link>
        <div className={styles.headerActions}>
          <span className={styles.experiment}>{zh ? '首页实验 · 01' : 'HOMEPAGE STUDY · 01'}</span>
          <ThemeToggle />
          <Link href="/archive" className={styles.archiveLink}>
            {zh ? '文字档案' : 'Writing'} <ArrowUpRight size={15} />
          </Link>
        </div>
      </header>

      <main>
        <section
          ref={chapter}
          className={styles.chapter}
          aria-label={
            zh
              ? '数字花园，从一粒念头到互相连接的星图'
              : 'A digital garden, from one thought to a constellation'
          }
        >
          <div className={styles.stage}>
            <div className={styles.coordinates} aria-hidden="true">
              <span>FIELD NOTES — {author.name.toUpperCase()}</span>
              <span>30° N / 120° E</span>
            </div>
            <motion.div
              className={styles.heroCopy}
              style={reduced ? undefined : { opacity: heroOpacity }}
            >
              <p className={styles.eyebrow}>
                <span />{' '}
                {zh ? '一块持续生长的个人领地' : 'A small, ever-growing corner of the internet'}
              </p>
              <h1>
                {zh ? (
                  <>
                    让好奇心，
                    <br />
                    <em>自然生长。</em>
                  </>
                ) : (
                  <>
                    Stay curious.
                    <br />
                    <em>Grow wild.</em>
                  </>
                )}
              </h1>
              <p className={styles.intro}>
                {zh
                  ? '在代码、图像和偶然的念头之间，\n种下一些想法，等待它们长成自己的样子。'
                  : 'Somewhere between code, images, and passing thoughts,\na few ideas take root. This is where I let them grow.'}
              </p>
              <a href="#garden-explore" className={styles.enter}>
                {zh ? '去花园里走走' : 'Take a little walk'} <ArrowUpRight size={19} />
              </a>
              <p className={styles.signature}>
                {author.name} <span>— {author.location}</span>
              </p>
            </motion.div>

            <div className={styles.specimen}>
              <div className={styles.specimenLabel}>
                <span>FIG. 01</span>
                <span>{zh ? '一粒念头的形状' : 'THE SHAPE OF A THOUGHT'}</span>
                <span>IRIS / 001</span>
              </div>
              <svg
                viewBox="0 0 600 580"
                className={styles.flower}
                role="img"
                aria-label={
                  zh
                    ? '由层叠曲线构成的鸢尾花，随滚动显现文章星图'
                    : 'A generative iris of layered curves revealing a constellation as you scroll'
                }
              >
                <g className={styles.guides} fill="none">
                  <circle cx="300" cy="275" r="220" />
                  <circle cx="300" cy="275" r="150" strokeDasharray="2 7" />
                  <path d="M300 32 V520 M50 275 H550" strokeDasharray="2 7" />
                  {[0, 90, 180, 270].map((angle) => (
                    <path key={angle} d="M300 48 v12" transform={`rotate(${angle} 300 275)`} />
                  ))}
                </g>
                <motion.g
                  style={reduced ? undefined : { opacity: flowerOpacity, rotate: rotation }}
                  className={styles.bloom}
                >
                  <g className={styles.breathing}>
                    {bloomPaths.map((d, i) => (
                      <motion.path
                        key={i}
                        d={d}
                        fill="none"
                        stroke="currentColor"
                        strokeWidth={i % 7 === 0 ? 1.1 : 0.65}
                        opacity={0.28 + (i / 43) * 0.55}
                        initial={reduced ? false : { pathLength: 0 }}
                        animate={{ pathLength: 1 }}
                        transition={{
                          duration: still ? 0 : 2.5,
                          delay: still ? 0 : i * 0.018,
                          ease: 'easeOut',
                        }}
                      />
                    ))}
                  </g>
                </motion.g>
                <motion.g
                  style={reduced ? undefined : { opacity: networkOpacity }}
                  className={styles.network}
                >
                  {seeds.map((seed, i) => {
                    const p = position(i, seeds.length)
                    const shared =
                      selectedSeed && seed.tags.some((tag) => selectedSeed.tags.includes(tag))
                    const active = !selected || selected === seed.id || shared
                    return (
                      <g key={seed.id} opacity={active ? 1 : 0.25}>
                        <path
                          d={`M300 275 Q${(p.x + 300) / 2 + 35} ${(p.y + 275) / 2 - 25} ${p.x} ${p.y}`}
                          fill="none"
                          stroke="currentColor"
                          strokeWidth={shared || selected === seed.id ? 1.5 : 0.6}
                        />
                        <circle
                          cx={p.x}
                          cy={p.y}
                          r={selected === seed.id ? 9 : 5}
                          fill="currentColor"
                        />
                        <text x={p.x} y={p.y + (p.y < 275 ? -16 : 23)} textAnchor="middle">
                          {String(i + 1).padStart(2, '0')}
                        </text>
                      </g>
                    )
                  })}
                  <circle cx="300" cy="275" r="10" fill="currentColor" />
                  <circle
                    cx="300"
                    cy="275"
                    r="19"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="0.5"
                  />
                </motion.g>
              </svg>
              <div className={styles.specimenBottom}>
                <span>
                  {zh ? '念头不必有用，生长自有方向。' : 'Not every thought needs a purpose.'}
                </span>
                <button
                  type="button"
                  onClick={() => setPaused((value) => !value)}
                  aria-pressed={paused}
                  aria-label={
                    paused
                      ? zh
                        ? '播放环境动画'
                        : 'Play ambient animation'
                      : zh
                        ? '暂停环境动画'
                        : 'Pause ambient animation'
                  }
                >
                  {paused ? <Play size={13} /> : <Pause size={13} />}
                </button>
              </div>
            </div>

            <motion.div
              className={styles.chapterCopy}
              style={reduced ? undefined : { opacity: networkOpacity, y: nextY }}
            >
              <p className={styles.eyebrow}>01 / {zh ? '万物相连' : 'EVERYTHING CONNECTS'}</p>
              <h2>
                {zh ? (
                  <>
                    念头之间，
                    <br />
                    自有引力。
                  </>
                ) : (
                  <>
                    Ideas find
                    <br />
                    each other.
                  </>
                )}
              </h2>
              <p>
                {zh
                  ? '孤立的想法，慢慢连成一片星空。\n继续向下，挑一粒让你好奇的种子。'
                  : 'Isolated thoughts become a constellation.\nKeep walking. Pick a seed that catches your eye.'}
              </p>
              <a href="#garden-explore" className={styles.textLink}>
                {zh ? '探索这些连接' : 'Explore the connections'} <ArrowDown size={15} />
              </a>
            </motion.div>
            <div className={styles.scrollCue}>
              <ArrowDown size={14} />
              <span>{zh ? '向下漫游' : 'SCROLL TO WANDER'}</span>
            </div>
            <motion.div
              className={styles.progress}
              style={reduced ? undefined : { scaleX: scrollYProgress }}
            />
          </div>
        </section>

        <section id="garden-explore" className={styles.explore}>
          <div className={styles.sectionHeading}>
            <p className={styles.eyebrow}>02 / {zh ? '随意走走' : 'FOLLOW YOUR CURIOSITY'}</p>
            <span>
              {String(seeds.length).padStart(2, '0')} {zh ? '粒种子' : 'SEEDS'} · {topics}{' '}
              {zh ? '条线索' : 'THREADS'}
            </span>
          </div>
          <div className={styles.exploreGrid}>
            <div>
              <h2>
                {zh ? (
                  <>
                    你会从哪里
                    <br />
                    <em>开始？</em>
                  </>
                ) : (
                  <>
                    Where will
                    <br />
                    <em>you begin?</em>
                  </>
                )}
              </h2>
              <p className={styles.exploreIntro}>
                {zh
                  ? '没有推荐路线。\n点选一个念头，看看它和什么相连。'
                  : 'There is no right path.\nChoose a thought. See what grows around it.'}
              </p>
              <Link href="/archive" className={styles.textLink}>
                {zh ? '或者，翻阅全部文字' : 'Or browse all the writing'} <ArrowUpRight size={16} />
              </Link>
            </div>
            <div className={styles.seedBed}>
              {seeds.length ? (
                <>
                  <div
                    className={styles.seeds}
                    aria-label={zh ? '选择一个念头' : 'Choose a thought'}
                  >
                    {seeds.map((seed, i) => {
                      const related =
                        selectedSeed && seed.tags.some((tag) => selectedSeed.tags.includes(tag))
                      return (
                        <button
                          key={seed.id}
                          type="button"
                          onClick={() => setSelected(seed.id === selected ? null : seed.id)}
                          aria-pressed={selected === seed.id}
                          className={`${styles.seed} ${related ? styles.related : ''}`}
                        >
                          <span>{String(i + 1).padStart(2, '0')}</span>
                          {seed.title}
                          <span className={styles.seedDot} />
                        </button>
                      )
                    })}
                  </div>
                  <div className={styles.seedDetail} aria-live="polite">
                    {selectedSeed ? (
                      <>
                        <button
                          className={styles.close}
                          onClick={() => setSelected(null)}
                          aria-label={zh ? '清除选择' : 'Clear selection'}
                        >
                          <X size={16} />
                        </button>
                        <p className={styles.eyebrow}>{selectedSeed.category}</p>
                        <Link href={`/post/${selectedSeed.id}`} className={styles.selectedTitle}>
                          {selectedSeed.title}
                          <ArrowUpRight size={24} />
                        </Link>
                        <p className={styles.tags}>
                          {selectedSeed.tags.map((tag) => `#${tag}`).join('  ') ||
                            (zh ? '一粒尚未归类的种子' : 'A seed without a label')}
                        </p>
                        <p>
                          {zh
                            ? '同标签的念头会一起亮起。'
                            : 'Thoughts sharing a tag light up together.'}
                        </p>
                      </>
                    ) : (
                      <p className={styles.emptySelection}>
                        <Sprout size={22} strokeWidth={1.2} />
                        {zh
                          ? '每一个念头，都是另一个故事的起点。'
                          : 'Every thought is the beginning of another story.'}
                      </p>
                    )}
                  </div>
                </>
              ) : (
                <div className={styles.seedDetail}>
                  <Sprout size={28} />
                  <h3>
                    {zh ? '花园正在等待第一粒种子。' : 'The garden is waiting for its first seed.'}
                  </h3>
                  <p>
                    {zh
                      ? '新的文字发布后，会自然生长在这里。'
                      : 'New writing will find a home here as it is published.'}
                  </p>
                </div>
              )}
            </div>
          </div>
        </section>

        <section className={styles.farewell}>
          <p className={styles.eyebrow}>ALWAYS A WORK IN PROGRESS</p>
          <h2>{zh ? '保持好奇。慢慢生长。' : 'Stay curious. Keep growing.'}</h2>
          <div>
            <Link href="/">
              {zh ? '回到现在的首页' : 'Back to the current homepage'} <ArrowUpRight size={16} />
            </Link>
            {author.github && (
              <a href={author.github} target="_blank" rel="noopener noreferrer">
                GitHub <ArrowUpRight size={16} />
              </a>
            )}
            <a href="/rss.xml">
              RSS <ArrowUpRight size={16} />
            </a>
          </div>
          <span className={styles.endMark}>✳</span>
        </section>
      </main>
    </div>
  )
}
