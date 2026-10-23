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
  points: Float32Array
  screen: Float32Array
  weights: Float32Array
  phase: number
  alpha: number
  accent: boolean
  speed: number
  dots: number
}

const ROOT = { x: 800, y: 786 }
export const GARDEN_TIPS: readonly Point[] = [
  { x: 285, y: 365 },
  { x: 850, y: 100 },
  { x: 1330, y: 250 },
]
const BRANCHES = [
  { neck: { x: 630, y: 575 }, c1: { x: 795, y: 678 }, width: 175, bend: -12 },
  { neck: { x: 786, y: 447 }, c1: { x: 843, y: 687 }, width: 177, bend: -20 },
  { neck: { x: 1040, y: 535 }, c1: { x: 845, y: 650 }, width: 170, bend: 16 },
]

/** The same projection places the artwork and the real, fixed HTML seed links. */
export function getGardenLayout(width: number, height: number): GardenLayout {
  const compact = width <= 700
  const sx = compact
    ? Math.max(1, width - 64) / 1060
    : Math.min(width / 1600, height / 900)
  const sy = compact
    ? Math.min(Math.max(80, height - 250) / 800, sx * 1.85)
    : sx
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

/** Fixed geometry, sampled once. Animation moves samples, never React state per frame. */
export function makeGardenPaths(compact = false): GardenPath[] {
  const rand = random(240923)
  const paths: GardenPath[] = []
  const strands = compact ? 54 : 86
  const samples = compact ? 76 : 102
  BRANCHES.forEach((branch, branchIndex) => {
    const tip = GARDEN_TIPS[branchIndex]
    const dx = tip.x - branch.neck.x
    const dy = tip.y - branch.neck.y
    const length = Math.hypot(dx, dy)
    const normal = { x: -dy / length, y: dx / length }
    for (let strand = 0; strand < strands; strand++) {
      const spread = Math.sin(
        (((strand / (strands - 1)) * 2 - 1) * Math.PI) / 2
      )
      const phase = rand() * Math.PI * 2
      const points = new Float32Array(samples * 2)
      const weights = new Float32Array(samples)
      const neck = {
        x: branch.neck.x + normal.x * spread * 16,
        y: branch.neck.y + normal.y * spread * 16,
      }
      const root = { x: ROOT.x + spread * 4, y: ROOT.y + Math.sin(phase) * 2 }
      const petal1 = {
        x: neck.x + dx * 0.23 + normal.x * spread * branch.width + branch.bend,
        y: neck.y + dy * 0.23 + normal.y * spread * branch.width,
      }
      const petal2 = {
        x:
          neck.x +
          dx * 0.78 +
          normal.x * spread * branch.width * 1.1 +
          branch.bend,
        y: neck.y + dy * 0.78 + normal.y * spread * branch.width * 1.1,
      }
      // Match the tangents at the waist. The strands twist through it instead
      // of meeting at the sharp stem/leaf joint of a conventional diagram.
      const stem2 = {
        x: neck.x - (petal1.x - neck.x) * 0.72,
        y: neck.y - (petal1.y - neck.y) * 0.72,
      }
      for (let sample = 0; sample < samples; sample++) {
        const progress = sample / (samples - 1)
        const stem = progress < 0.38
        const t = stem ? progress / 0.38 : (progress - 0.38) / 0.62
        const point = stem
          ? cubic(
              root,
              { x: branch.c1.x + spread * 42, y: branch.c1.y + spread * 8 },
              stem2,
              neck,
              t
            )
          : cubic(neck, petal1, petal2, tip, t)
        const envelope =
          sample === 0 || sample === samples - 1
            ? 0
            : Math.sin(progress * Math.PI)
        const flutter =
          Math.sin(t * Math.PI) * Math.sin(t * 8 + phase) * (stem ? 2.5 : 4.5) +
          (stem ? 0 : Math.sin(t * Math.PI * 2) * Math.sin(t * Math.PI) * 33)
        points[sample * 2] = point.x + normal.x * flutter
        points[sample * 2 + 1] = point.y + normal.y * flutter
        // The seed ends never drift, even while the surrounding field is disturbed.
        weights[sample] = envelope * envelope
      }
      paths.push({
        branch: branchIndex,
        points,
        screen: new Float32Array(points.length),
        weights,
        phase,
        alpha: 0.11 + rand() * 0.2,
        accent: strand % 4 === 0 || (branchIndex === 2 && strand % 5 === 0),
        speed: 0.7 + rand() * 0.8,
        dots: compact ? 7 : 12,
      })
    }
  })
  // A few low, open root curls make the base feel grown rather than cropped.
  for (let index = 0; index < (compact ? 16 : 28); index++) {
    const points = new Float32Array(100)
    const weights = new Float32Array(50)
    const side = index % 2 ? 1 : -1
    const reach = 45 + rand() * 140
    for (let i = 0; i < 50; i++) {
      const t = i / 49
      const point = cubic(
        ROOT,
        { x: ROOT.x + side * reach, y: 735 - rand() * 2 },
        { x: ROOT.x + side * reach * 1.2, y: 865 + index },
        { x: ROOT.x + side * (15 + index * 4), y: 823 },
        t
      )
      points[i * 2] = point.x
      points[i * 2 + 1] = point.y
      weights[i] = Math.sin(t * Math.PI) * 0.25
    }
    paths.push({
      branch: -1,
      points,
      screen: new Float32Array(points.length),
      weights,
      phase: rand() * 6,
      alpha: 0.08 + rand() * 0.13,
      accent: index % 5 === 0,
      speed: 0.6,
      dots: 3,
    })
  }
  return paths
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
        point.x +=
          Math.sin(frame.time * 0.00037 + index * 0.057 + path.phase) *
          weight *
          1.4
        point.y +=
          Math.cos(frame.time * 0.00029 + index * 0.046 + path.phase) *
          weight *
          1.1
      }
      const warped = displace(point, weight, frame)
      path.screen[index * 2] = warped.x
      path.screen[index * 2 + 1] = warped.y
    }
    ctx.beginPath()
    for (let index = 0; index <= reveal; index++) {
      const x = path.screen[index * 2]
      const y = path.screen[index * 2 + 1]
      if (index === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.strokeStyle = path.accent ? palette.accent : palette.line
    ctx.lineWidth = path.accent ? 0.64 : 0.48
    ctx.globalAlpha = Math.min(
      0.85,
      (path.alpha + highlight * 0.22) * fade * (palette.light ? 1.3 : 1)
    )
    ctx.stroke()

    ctx.beginPath()
    for (let dot = 0; dot < path.dots; dot++) {
      const progress =
        (dot / path.dots +
          path.phase / 7 +
          frame.time * 0.000026 * path.speed) %
        1
      if (progress > frame.reveal) continue
      const position = progress * (count - 1)
      const index = Math.min(count - 2, Math.floor(position))
      const fraction = position - index
      const x =
        path.screen[index * 2] +
        (path.screen[index * 2 + 2] - path.screen[index * 2]) * fraction
      const y =
        path.screen[index * 2 + 1] +
        (path.screen[index * 2 + 3] - path.screen[index * 2 + 1]) * fraction
      const radius = (dot % 5 === 0 ? 1.05 : 0.62) * (path.branch < 0 ? 0.7 : 1)
      ctx.moveTo(x + radius, y)
      ctx.arc(x, y, radius, 0, Math.PI * 2)
    }
    ctx.fillStyle = path.accent ? palette.bright : palette.line
    ctx.globalAlpha = Math.min(
      0.9,
      (0.32 + path.alpha + highlight * 0.35) * fade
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
    const delta = lastTimestamp ? Math.min(40, timestamp - lastTimestamp) : 16
    lastTimestamp = timestamp
    if (!still) time += delta
    else time = Math.max(time, 2200)
    pointer.strength += (pointerTarget - pointer.strength) * 0.12
    for (let branch = 0; branch < 3; branch++) {
      const target = interaction.active === branch ? 1 : 0
      highlights[branch] = still
        ? target
        : highlights[branch] + (target - highlights[branch]) * 0.09
    }
    while (ripples.length && time - ripples[0].born > 1500) ripples.shift()
    const growth = still ? 1 : Math.min(1, time / 2200)
    drawGardenFrame(ctx!, paths, layout, palette, {
      time: motion.matches ? 6000 : time,
      reveal: 1 - Math.pow(1 - growth, 3),
      highlights,
      pointer,
      ripples,
      still,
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
