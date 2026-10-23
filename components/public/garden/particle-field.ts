export type Point = { x: number; y: number }
export type GardenInteraction = { active: number; paused: boolean }
export type GardenLayout = {
  width: number
  height: number
  compact: boolean
  scaleX: number
  scaleY: number
  offsetX: number
  offsetY: number
  project: (point: Point) => Point
}
export type ParticleGardenController = {
  invalidate: () => void
  refreshPalette: () => void
  destroy: () => void
}
export type GardenPalette = {
  line: string
  accent: string
  bright: string
  light: boolean
}
type Ripple = Point & { born: number }
type Pointer = Point & { strength: number }
export type GardenFrame = {
  time: number
  reveal: number
  highlights: number[]
  pointer: Pointer
  ripples: Ripple[]
  still: boolean
}
export type GardenPath = {
  branch: number
  tethered: boolean
  points: Float32Array
  screen: Float32Array
  weights: Float32Array
  distances: Float64Array
  length: number
  particles: Float32Array
  phase: number
  alpha: number
  accent: boolean
  width: number
  speed: number
  dots: number
}

const ROOT = { x: 800, y: 786 }
export const GARDEN_TIPS: readonly Point[] = [
  { x: 285, y: 365 },
  { x: 850, y: 100 },
  { x: 1330, y: 250 },
]

/** The same projection places the artwork and the real, fixed HTML seed links. */
export function getGardenLayout(width: number, height: number): GardenLayout {
  const compact = width <= 700
  const sx = compact
    ? Math.max(1, width - 56) / 1320
    : Math.min(width / 1600, height / 900)
  const sy = compact ? Math.min(Math.max(80, height - 250) / 800, sx * 1.7) : sx
  const offsetX = width / 2 - ROOT.x * sx
  const offsetY = compact
    ? 95 + (Math.max(80, height - 250) - 850 * sy) / 2
    : (height - 900 * sy) / 2
  return {
    width,
    height,
    compact,
    scaleX: sx,
    scaleY: sy,
    offsetX,
    offsetY,
    project: (point) => ({
      x: offsetX + point.x * sx,
      y: offsetY + point.y * sy,
    }),
  }
}

function cubic(a: Point, b: Point, c: Point, d: Point, t: number): Point {
  const u = 1 - t
  return {
    x:
      u * u * u * a.x +
      3 * u * u * t * b.x +
      3 * u * t * t * c.x +
      t * t * t * d.x,
    y:
      u * u * u * a.y +
      3 * u * u * t * b.y +
      3 * u * t * t * c.y +
      t * t * t * d.y,
  }
}

function random(seed: number) {
  let value = seed >>> 0
  return () => {
    value = (Math.imul(value, 1664525) + 1013904223) >>> 0
    return value / 4294967296
  }
}

function smoothSpline(nodes: Point[], progress: number): Point {
  const position = progress * (nodes.length - 1)
  const segment = Math.min(nodes.length - 2, Math.floor(position))
  const t = position - segment
  const a = nodes[Math.max(0, segment - 1)]
  const b = nodes[segment]
  const c = nodes[segment + 1]
  const d = nodes[Math.min(nodes.length - 1, segment + 2)]
  const t2 = t * t
  const t3 = t2 * t
  return {
    x:
      0.5 *
      (2 * b.x +
        (-a.x + c.x) * t +
        (2 * a.x - 5 * b.x + 4 * c.x - d.x) * t2 +
        (-a.x + 3 * b.x - 3 * c.x + d.x) * t3),
    y:
      0.5 *
      (2 * b.y +
        (-a.y + c.y) * t +
        (2 * a.y - 5 * b.y + 4 * c.y - d.y) * t2 +
        (-a.y + 3 * b.y - 3 * c.y + d.y) * t3),
  }
}

function finishPath(
  points: Float32Array,
  weights: Float32Array,
  branch: number,
  tethered: boolean,
  phase: number,
  alpha: number,
  accent: boolean,
  speed: number,
  dots: number,
  rand: () => number
): GardenPath {
  const distances = new Float64Array(weights.length)
  let length = 0
  for (let i = 1; i < weights.length; i++) {
    length += Math.hypot(
      points[i * 2] - points[i * 2 - 2],
      points[i * 2 + 1] - points[i * 2 - 1]
    )
    distances[i] = length
  }
  for (let i = 1; i < distances.length; i++) distances[i] /= length
  const particles = Float32Array.from(
    { length: dots },
    () =>
      (Math.floor(rand() * 3) / 3 + rand() ** 1.8 * 0.23 + rand() * 0.07) % 1
  )
  return {
    branch,
    tethered,
    points,
    screen: new Float32Array(points.length),
    weights,
    distances,
    length,
    particles,
    phase,
    alpha,
    accent,
    width: accent ? 0.64 : 0.52,
    speed,
    dots,
  }
}

type PetalSurface = {
  back: Point[]
  fold: Point[]
  face: Point[]
}

/** Each petal has a broad back and a turned-over face, sharing a soft crease. */
export function makeGardenPaths(compact = false): GardenPath[] {
  const rand = random(240923)
  const paths: GardenPath[] = []
  const samples = compact ? 90 : 138
  const petals: PetalSurface[] = [
    {
      back: [
        ROOT,
        { x: 682, y: 657 },
        { x: 562, y: 595 },
        { x: 416, y: 565 },
        { x: 337, y: 502 },
        { x: 321, y: 425 },
        GARDEN_TIPS[0],
      ],
      fold: [
        ROOT,
        { x: 749, y: 631 },
        { x: 638, y: 525 },
        { x: 543, y: 495 },
        { x: 466, y: 427 },
        { x: 375, y: 386 },
        GARDEN_TIPS[0],
      ],
      face: [
        ROOT,
        { x: 778, y: 653 },
        { x: 695, y: 518 },
        { x: 570, y: 460 },
        { x: 511, y: 360 },
        { x: 448, y: 321 },
        GARDEN_TIPS[0],
      ],
    },
    {
      back: [
        ROOT,
        { x: 766, y: 635 },
        { x: 770, y: 474 },
        { x: 730, y: 362 },
        { x: 673, y: 284 },
        { x: 719, y: 183 },
        GARDEN_TIPS[1],
      ],
      fold: [
        ROOT,
        { x: 792, y: 630 },
        { x: 838, y: 470 },
        { x: 873, y: 384 },
        { x: 876, y: 301 },
        { x: 833, y: 195 },
        GARDEN_TIPS[1],
      ],
      face: [
        ROOT,
        { x: 833, y: 637 },
        { x: 862, y: 488 },
        { x: 907, y: 373 },
        { x: 952, y: 304 },
        { x: 911, y: 214 },
        GARDEN_TIPS[1],
      ],
    },
    {
      back: [
        ROOT,
        { x: 857, y: 618 },
        { x: 962, y: 526 },
        { x: 1016, y: 432 },
        { x: 1005, y: 355 },
        { x: 1133, y: 248 },
        GARDEN_TIPS[2],
      ],
      fold: [
        ROOT,
        { x: 889, y: 633 },
        { x: 1001, y: 523 },
        { x: 1104, y: 461 },
        { x: 1171, y: 409 },
        { x: 1268, y: 321 },
        GARDEN_TIPS[2],
      ],
      face: [
        ROOT,
        { x: 965, y: 654 },
        { x: 1072, y: 571 },
        { x: 1153, y: 487 },
        { x: 1237, y: 507 },
        { x: 1289, y: 399 },
        GARDEN_TIPS[2],
      ],
    },
  ]

  petals.forEach((petal, branch) => {
    for (const layer of [0, 1, 2]) {
      const count = layer === 2 ? (compact ? 8 : 14) : compact ? 24 : 42
      const first = layer === 1 ? petal.fold : petal.back
      const second = layer === 0 ? petal.fold : petal.face
      for (let strand = 0; strand < count; strand++) {
        const wisp = layer === 2
        const tethered = !wisp && strand % 9 === 0
        const lane = (strand + rand() * 0.65) / count
        // Lines gather near the turned edge, leaving open air in the petal belly.
        const spread = 0.5 - Math.cos(lane * Math.PI) * 0.5
        const phase = rand() * Math.PI * 2
        const curl = (rand() - 0.5) * (wisp ? 35 : 32)
        const turn = (rand() - 0.5) * (wisp ? 45 : 30)
        const rootOffset = (rand() - 0.5) * 16
        const reach = tethered
          ? 1
          : wisp
            ? 0.72 + rand() * 0.22
            : 0.963 + rand() * 0.034
        const points = new Float32Array(samples * 2)
        const weights = new Float32Array(samples)
        for (let sample = 0; sample < samples; sample++) {
          const progress = sample / (samples - 1)
          const along = progress * reach
          const lift = Math.sin(progress * Math.PI)
          const lag =
            Math.sin(along * Math.PI) *
            Math.sin(lane * Math.PI * 2 + branch * 0.7 + layer) *
            0.025
          const a = smoothSpline(first, along + lag)
          const b = smoothSpline(second, along - lag)
          const twist =
            Math.sin(along * Math.PI * 1.6 + phase * 0.12) *
            Math.sin(spread * Math.PI) *
            0.075
          const across = wisp
            ? strand % 2
              ? -0.04 - lane * 0.12
              : 1.03 + lane * 0.12
            : spread + twist
          const flutter =
            Math.sin(along * 8 + phase * 0.25) * lift * (wisp ? 7 : 2.6)
          const freedom = tethered ? lift : 1
          const base = Math.min(1, progress / 0.27)
          const unfurl = Math.sin(base * Math.PI) * (1 - base)
          points[sample * 2] =
            a.x +
            (b.x - a.x) * across +
            flutter +
            Math.sin(along * Math.PI * 0.85) * curl * freedom +
            Math.sin(phase) * unfurl * 36 +
            rootOffset * (1 - progress) ** 5
          points[sample * 2 + 1] =
            a.y +
            (b.y - a.y) * across +
            Math.sin(along * Math.PI * 1.2) * turn * freedom +
            Math.sin(along * 9 + phase * 0.3) * lift * 2 +
            Math.cos(phase) * unfurl * 13
          if (tethered && sample === samples - 1) {
            points[sample * 2] = GARDEN_TIPS[branch].x
            points[sample * 2 + 1] = GARDEN_TIPS[branch].y
          }
          weights[sample] =
            sample === 0 || (tethered && sample === samples - 1)
              ? 0
              : Math.sin(progress * Math.PI * (tethered ? 1 : 0.87)) ** 1.2
        }
        const crease =
          (layer === 1 && (spread < 0.12 || spread > 0.82)) ||
          (layer === 0 && spread < 0.08)
        const accent =
          layer === 0
            ? !crease &&
              (branch === 2
                ? strand % 3 !== 0
                : (branch === 1 && spread < 0.6) || strand % 13 === 0)
            : !crease && strand % 9 === 0
        const path = finishPath(
          points,
          weights,
          branch,
          tethered,
          phase,
          wisp
            ? 0.075 + rand() * 0.07
            : crease
              ? 0.32 + rand() * 0.23
              : 0.14 + rand() * 0.2,
          accent,
          0.42 + rand() * 0.7,
          wisp ? (compact ? 4 : 7) : compact ? 6 : 9,
          rand
        )
        path.width = wisp ? 0.45 : crease ? 0.72 : 0.53 + rand() * 0.2
        paths.push(path)
      }
    }
  })

  // Fine roots spread out and a few unfurl upward; they do not form a second leaf.
  for (let index = 0; index < (compact ? 26 : 52); index++) {
    const points = new Float32Array(110)
    const weights = new Float32Array(55)
    const side = index % 2 === 0 ? 1 : -1
    const reach = 65 + rand() * 170
    const loop = index % 5 === 0
    const c1 = {
      x: ROOT.x + side * (loop ? 170 : 35),
      y: loop ? 615 + rand() * 55 : 808 + rand() * 20,
    }
    const c2 = {
      x: ROOT.x + side * reach * (loop ? 0.95 : 0.6),
      y: loop ? 730 : 745 + rand() * 80,
    }
    const end = {
      x: ROOT.x + side * reach * (loop ? 0.3 : 1),
      y: loop ? 759 + rand() * 60 : 789 + rand() * 70,
    }
    for (let i = 0; i < 55; i++) {
      const t = i / 54
      const point = cubic(ROOT, c1, c2, end, t)
      points[i * 2] = point.x
      points[i * 2 + 1] = point.y
      weights[i] = Math.sin(t * Math.PI * 0.8) * 0.35
    }
    paths.push(
      finishPath(
        points,
        weights,
        -1,
        false,
        rand() * 6,
        0.11 + rand() * 0.15,
        index % 6 === 0,
        0.35 + rand() * 0.35,
        4,
        rand
      )
    )
  }
  return paths
}

/** Arc-length lookup keeps particles from bunching up at spline control points. */
export function sampleGardenPath(
  path: GardenPath,
  progress: number,
  result: Point = { x: 0, y: 0 }
): Point {
  const distance = Math.max(0, Math.min(1, progress))
  let low = 0
  let high = path.distances.length - 1
  while (high - low > 1) {
    const middle = (low + high) >>> 1
    if (path.distances[middle] < distance) low = middle
    else high = middle
  }
  const span = path.distances[high] - path.distances[low]
  const fraction = span > 0 ? (distance - path.distances[low]) / span : 0
  result.x =
    path.screen[low * 2] +
    (path.screen[high * 2] - path.screen[low * 2]) * fraction
  result.y =
    path.screen[low * 2 + 1] +
    (path.screen[high * 2 + 1] - path.screen[low * 2 + 1]) * fraction
  return result
}
function displace(point: Point, weight: number, frame: GardenFrame): Point {
  if (frame.still || weight < 0.001) return point
  let { x, y } = point
  if (frame.pointer.strength > 0.001) {
    const dx = x - frame.pointer.x
    const dy = y - frame.pointer.y
    const distanceSquared = dx * dx + dy * dy
    if (distanceSquared < 155 * 155) {
      const distance = Math.sqrt(distanceSquared)
      const force =
        Math.pow(1 - distance / 155, 2) * 33 * weight * frame.pointer.strength
      const safeDistance = Math.max(8, distance)
      x += ((dx - dy * 0.26) / safeDistance) * force
      y += ((dy + dx * 0.26) / safeDistance) * force
    }
  }
  for (const ripple of frame.ripples) {
    const age = (frame.time - ripple.born) / 1500
    const dx = x - ripple.x
    const dy = y - ripple.y
    const distance = Math.hypot(dx, dy)
    const wave = distance - age * 380
    if (age < 0 || age > 1 || Math.abs(wave) > 85) continue
    const force =
      Math.sin(wave / 17) *
      Math.exp(-Math.abs(wave) / 34) *
      (1 - age) *
      12 *
      weight
    x += (dx / Math.max(1, distance)) * force
    y += (dy / Math.max(1, distance)) * force
  }
  point.x = x
  point.y = y
  return point
}

/** Pure canvas rendering also allows an offline visual check of the real geometry. */
export function drawGardenFrame(
  ctx: CanvasRenderingContext2D,
  paths: GardenPath[],
  layout: GardenLayout,
  palette: GardenPalette,
  frame: GardenFrame
) {
  ctx.clearRect(0, 0, layout.width, layout.height)
  ctx.lineCap = 'round'
  const anyHighlight = frame.highlights.some((value) => value > 0.05)
  const point: Point = { x: 0, y: 0 }
  for (const path of paths) {
    const count = path.weights.length
    const highlight = path.branch >= 0 ? frame.highlights[path.branch] : 0
    const fade = anyHighlight ? 0.65 + highlight * 0.6 : 1
    const reveal = Math.min(count - 1, Math.floor(frame.reveal * (count - 1)))
    for (let index = 0; index < count; index++) {
      const weight = path.weights[index]
      point.x = layout.offsetX + path.points[index * 2] * layout.scaleX
      point.y = layout.offsetY + path.points[index * 2 + 1] * layout.scaleY
      if (!frame.still) {
        const progress = index / (count - 1)
        const windScale = Math.min(1, layout.scaleX * 1.4)
        point.x +=
          (Math.sin(
            frame.time * 0.00043 -
              progress * 5 +
              path.branch * 0.8 +
              path.phase * 0.08
          ) *
            7 +
            Math.sin(frame.time * 0.00021 + progress * 9) * 3) *
          weight *
          windScale
        point.y +=
          Math.cos(
            frame.time * 0.00032 -
              progress * 6 +
              path.branch * 0.6 +
              path.phase * 0.1
          ) *
          weight *
          4.5 *
          windScale
      }
      const warped = displace(point, weight, frame)
      path.screen[index * 2] = warped.x
      path.screen[index * 2 + 1] = warped.y
    }
    const baseAlpha = Math.min(
      0.85,
      (path.alpha + highlight * 0.18) *
        fade *
        (palette.light ? 1.35 : 1) *
        (path.accent ? 1.2 : 1)
    )
    ctx.strokeStyle = path.accent ? palette.accent : palette.line
    ctx.lineWidth = path.width
    const breaks = [0, 0.12, 0.27, 0.5, 0.76, 0.9, 0.97, 1]
    const softness = [
      path.accent ? 0.95 : 0.36,
      path.accent ? 1 : 0.62,
      0.96,
      0.84,
      1,
      0.7,
      path.tethered ? 0.5 : 0.18,
    ]
    for (let section = 0; section < softness.length; section++) {
      const from = Math.floor((count - 1) * breaks[section])
      const to = Math.min(reveal, Math.ceil((count - 1) * breaks[section + 1]))
      if (from >= to) continue
      ctx.beginPath()
      ctx.moveTo(path.screen[from * 2], path.screen[from * 2 + 1])
      for (let index = from + 1; index <= to; index++)
        ctx.lineTo(path.screen[index * 2], path.screen[index * 2 + 1])
      const glint =
        0.82 +
        Math.sin((breaks[section] + breaks[section + 1]) * 4.5 + path.phase) *
          0.18
      ctx.globalAlpha = baseAlpha * softness[section] * glint
      ctx.stroke()
    }

    const head: Point = { x: 0, y: 0 }
    const tail: Point = { x: 0, y: 0 }
    const visibleDistance = path.distances[reveal]
    // Sparse short comets disclose the flow direction without turning it into streaks.
    if (path.accent && path.phase < 4.2) {
      for (let dot = 0; dot < path.dots; dot += 5) {
        const seed = path.particles[dot]
        const travel =
          (frame.time * 0.001 * 62 * path.speed * (0.7 + seed * 0.65)) /
          path.length
        const progress =
          (seed + travel + Math.sin(frame.time * 0.00065 + seed * 11) * 0.009) %
          1
        if (progress > visibleDistance) continue
        const trail = Math.min(progress, 15 / path.length)
        sampleGardenPath(path, progress, head)
        for (let step = 1; step <= 3; step++) {
          sampleGardenPath(path, progress - (trail * step) / 3, tail)
          ctx.beginPath()
          ctx.moveTo(head.x, head.y)
          ctx.lineTo(tail.x, tail.y)
          ctx.strokeStyle = palette.bright
          ctx.lineWidth = 0.65
          ctx.globalAlpha = (0.28 + highlight * 0.3) * (1 - step / 4) * fade
          ctx.stroke()
          head.x = tail.x
          head.y = tail.y
        }
      }
    }

    ctx.beginPath()
    for (let dot = 0; dot < path.dots; dot++) {
      const seed = path.particles[dot]
      const travel =
        (frame.time * 0.001 * 62 * path.speed * (0.7 + seed * 0.65)) /
        path.length
      const progress =
        (seed + travel + Math.sin(frame.time * 0.00065 + seed * 11) * 0.009) % 1
      if (progress > visibleDistance) continue
      sampleGardenPath(path, progress, head)
      const breath = 0.85 + Math.sin(frame.time * 0.0011 + seed * 18) * 0.15
      const radius =
        (path.accent && path.phase < 0.7 && dot % 4 === 0
          ? 2.1
          : dot % 5 === 0
            ? 1.05
            : 0.53) *
        (path.branch < 0 ? 0.65 : 1) *
        breath
      ctx.moveTo(head.x + radius, head.y)
      ctx.arc(head.x, head.y, radius, 0, Math.PI * 2)
    }
    ctx.fillStyle = path.accent ? palette.bright : palette.line
    ctx.globalAlpha = Math.min(
      0.9,
      (0.46 + path.alpha + highlight * 0.35) * fade
    )
    ctx.fill()
  }
  if (!frame.still) {
    for (const ripple of frame.ripples) {
      const age = (frame.time - ripple.born) / 1500
      if (age < 0 || age > 1) continue
      ctx.beginPath()
      ctx.arc(ripple.x, ripple.y, Math.max(0, age * 380), 0, Math.PI * 2)
      ctx.strokeStyle = palette.accent
      ctx.lineWidth = 0.65
      ctx.globalAlpha = (1 - age) * 0.17
      ctx.stroke()
    }
  }
  ctx.globalAlpha = 1
}

export function createParticleGarden(
  canvas: HTMLCanvasElement,
  root: HTMLElement,
  interaction: GardenInteraction,
  onLayout: (layout: GardenLayout) => void
): ParticleGardenController {
  const ctx = canvas.getContext('2d', { alpha: true })
  if (!ctx) return { invalidate() {}, refreshPalette() {}, destroy() {} }
  let layout = getGardenLayout(1600, 900)
  let paths = makeGardenPaths()
  let palette: GardenPalette
  let raf = 0
  let disposed = false
  let lastTimestamp = 0
  let openingStartedAt: number | null = null
  let grown = false
  let time = 0
  let pointerTarget = 0
  const pointer: Pointer = { x: -1000, y: -1000, strength: 0 }
  const ripples: Ripple[] = []
  const highlights = [0, 0, 0]
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)')

  function readPalette() {
    const computed = getComputedStyle(root)
    palette = {
      line: computed.getPropertyValue('--garden-line').trim(),
      accent: computed.getPropertyValue('--garden-accent').trim(),
      bright: computed.getPropertyValue('--garden-bright').trim(),
      light: root.dataset.theme === 'light',
    }
  }
  function invalidate() {
    if (!disposed && !document.hidden && !raf)
      raf = requestAnimationFrame(paint)
  }
  function paint(timestamp: number) {
    raf = 0
    if (disposed || document.hidden) return
    const still = motion.matches || interaction.paused
    const delta = lastTimestamp ? Math.min(100, timestamp - lastTimestamp) : 16
    lastTimestamp = timestamp
    if (openingStartedAt === null) openingStartedAt = timestamp
    if (!still) time += delta
    else time = Math.max(time, 2200)
    if (!still) pointer.strength += (pointerTarget - pointer.strength) * 0.12
    for (let branch = 0; branch < 3; branch++) {
      const target = interaction.active === branch ? 1 : 0
      highlights[branch] = still
        ? target
        : highlights[branch] + (target - highlights[branch]) * 0.09
    }
    while (ripples.length && time - ripples[0].born > 1500) ripples.shift()
    // Entry duration follows the visible clock even when initial rendering is throttled.
    const growth =
      still || grown ? 1 : Math.min(1, (timestamp - openingStartedAt) / 2200)
    if (growth >= 1) grown = true
    drawGardenFrame(ctx!, paths, layout, palette, {
      time: motion.matches ? 6000 : time,
      reveal: 1 - Math.pow(1 - growth, 3),
      highlights,
      pointer,
      ripples,
      still: motion.matches,
    })
    if (!still) invalidate()
  }
  function resize() {
    const bounds = root.getBoundingClientRect()
    if (!bounds.width || !bounds.height) return
    const next = getGardenLayout(bounds.width, bounds.height)
    if (layout.compact !== next.compact) paths = makeGardenPaths(next.compact)
    layout = next
    const ratio = Math.min(
      window.devicePixelRatio || 1,
      next.compact ? 1.5 : 1.75
    )
    canvas.width = Math.round(bounds.width * ratio)
    canvas.height = Math.round(bounds.height * ratio)
    ctx!.setTransform(ratio, 0, 0, ratio, 0, 0)
    onLayout(layout)
    invalidate()
  }
  function pointerMove(event: PointerEvent) {
    if (motion.matches || interaction.paused) return
    const bounds = root.getBoundingClientRect()
    pointer.x = event.clientX - bounds.left
    pointer.y = event.clientY - bounds.top
    pointerTarget = 1
    invalidate()
  }
  function pointerLeave() {
    pointerTarget = 0
    invalidate()
  }
  function pointerDown(event: PointerEvent) {
    if (
      motion.matches ||
      interaction.paused ||
      !event.isPrimary ||
      event.button !== 0
    )
      return
    if (event.target instanceof Element && event.target.closest('a, button'))
      return
    const bounds = root.getBoundingClientRect()
    ripples.push({
      x: event.clientX - bounds.left,
      y: event.clientY - bounds.top,
      born: time,
    })
    if (ripples.length > 4) ripples.shift()
    invalidate()
  }
  function visibility() {
    if (raf) cancelAnimationFrame(raf)
    raf = 0
    lastTimestamp = 0
    if (!document.hidden) invalidate()
  }
  function motionChange() {
    lastTimestamp = 0
    time = Math.max(time, 2200)
    ripples.length = 0
    invalidate()
  }
  const observer = new ResizeObserver(resize)
  observer.observe(root)
  root.addEventListener('pointermove', pointerMove, { passive: true })
  root.addEventListener('pointerleave', pointerLeave, { passive: true })
  root.addEventListener('pointerdown', pointerDown, { passive: true })
  root.addEventListener('pointerup', pointerLeave, { passive: true })
  document.addEventListener('visibilitychange', visibility)
  motion.addEventListener('change', motionChange)
  readPalette()
  resize()

  return {
    invalidate,
    refreshPalette() {
      readPalette()
      invalidate()
    },
    destroy() {
      disposed = true
      if (raf) cancelAnimationFrame(raf)
      observer.disconnect()
      root.removeEventListener('pointermove', pointerMove)
      root.removeEventListener('pointerleave', pointerLeave)
      root.removeEventListener('pointerdown', pointerDown)
      root.removeEventListener('pointerup', pointerLeave)
      document.removeEventListener('visibilitychange', visibility)
      motion.removeEventListener('change', motionChange)
    },
  }
}
