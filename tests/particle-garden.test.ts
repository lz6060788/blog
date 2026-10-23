import assert from 'node:assert/strict'
import test from 'node:test'
import {
  drawGardenFrame,
  getGardenLayout,
  GARDEN_TIPS,
  makeGardenPaths,
  type GardenFrame,
} from '../components/public/garden/particle-field'

test('all flowing strands end at the fixed, clickable seed coordinates', () => {
  for (const compact of [false, true]) {
    for (const path of makeGardenPaths(compact)) {
      assert.ok(path.points.every(Number.isFinite))
      if (path.branch < 0) continue
      const end = path.points.length - 2
      assert.equal(path.points[end], GARDEN_TIPS[path.branch].x)
      assert.equal(path.points[end + 1], GARDEN_TIPS[path.branch].y)
      assert.equal(path.weights[path.weights.length - 1], 0)
    }
  }
})

test('the three 48px seed targets fit within desktop, portrait and landscape viewports', () => {
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [667, 375],
    [768, 1024],
    [1280, 720],
    [1440, 900],
    [2560, 1080],
  ]) {
    const layout = getGardenLayout(width, height)
    const targets = GARDEN_TIPS.map(layout.project)
    for (const target of targets) {
      assert.ok(
        target.x >= 24 && target.x <= width - 24,
        `${width}x${height}: horizontal target bounds`
      )
      assert.ok(
        target.y >= 70 && target.y <= height - 110,
        `${width}x${height}: target clears header and copy`
      )
    }
    for (let i = 0; i < targets.length; i++) {
      for (let j = i + 1; j < targets.length; j++)
        assert.ok(
          Math.hypot(
            targets[i].x - targets[j].x,
            targets[i].y - targets[j].y
          ) >= 48
        )
    }
  }
})

test('responsive geometry is deterministic and has a smaller mobile rendering budget', () => {
  const desktop = makeGardenPaths()
  const mobile = makeGardenPaths(true)
  assert.deepEqual(
    mobile.map((path) => path.points),
    makeGardenPaths(true).map((path) => path.points)
  )
  assert.ok(
    mobile.reduce((n, path) => n + path.points.length, 0) <
      desktop.reduce((n, path) => n + path.points.length, 0) * 0.6
  )
  assert.ok(desktop.reduce((n, path) => n + path.dots, 0) <= 3500)
})

function recordingContext() {
  const points: number[] = []
  return {
    points,
    context: {
      clearRect() {},
      beginPath() {},
      stroke() {},
      fill() {},
      moveTo(x: number, y: number) {
        points.push(x, y)
      },
      lineTo(x: number, y: number) {
        points.push(x, y)
      },
      arc(x: number, y: number, radius: number) {
        assert.ok(Number.isFinite(radius) && radius >= 0)
        points.push(x, y)
      },
    } as unknown as CanvasRenderingContext2D,
  }
}
const palette = {
  line: '#a1a1aa',
  accent: '#10b981',
  bright: '#34d399',
  light: false,
}
const frame: GardenFrame = {
  time: 6000,
  reveal: 1,
  highlights: [0, 0, 0],
  pointer: { x: 0, y: 0, strength: 0 },
  ripples: [],
  still: false,
}

test('pointer and ripple deformation stay finite and do not move the seed endpoints', () => {
  const paths = makeGardenPaths(true)
  const layout = getGardenLayout(390, 844)
  const target = layout.project(GARDEN_TIPS[2])
  const record = recordingContext()
  drawGardenFrame(record.context, paths, layout, palette, frame)
  const baseline = paths.map((path) => path.screen.slice())
  drawGardenFrame(record.context, paths, layout, palette, {
    ...frame,
    pointer: { ...target, strength: 1 },
    ripples: [{ ...target, born: 5800 }],
  })
  assert.ok(record.points.every(Number.isFinite))
  assert.ok(
    paths.some((path, i) =>
      path.screen.some((value, j) => Math.abs(value - baseline[i][j]) > 0.1)
    )
  )
  for (const path of paths.filter((path) => path.branch >= 0)) {
    const end = path.screen.length - 2
    const seed = layout.project(GARDEN_TIPS[path.branch])
    assert.ok(Math.abs(path.screen[end] - seed.x) < 0.001)
    assert.ok(Math.abs(path.screen[end + 1] - seed.y) < 0.001)
  }
})

test('paused/reduced-motion geometry ignores pointer and ripple movement', () => {
  const layout = getGardenLayout(1440, 900)
  const paths = makeGardenPaths(true)
  const a = recordingContext()
  const b = recordingContext()
  drawGardenFrame(a.context, paths, layout, palette, { ...frame, still: true })
  drawGardenFrame(b.context, paths, layout, palette, {
    ...frame,
    still: true,
    pointer: { x: 850, y: 250, strength: 1 },
    ripples: [{ x: 900, y: 250, born: 5500 }],
  })
  assert.deepEqual(a.points, b.points)
})
