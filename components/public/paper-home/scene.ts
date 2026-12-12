import { createMoon } from './moon'
import { createStation } from './station'
import { createTrain } from './train'

const NS = 'http://www.w3.org/2000/svg'
function put<T extends keyof SVGElementTagNameMap>(
  parent: SVGElement | HTMLElement,
  tag: T,
  attrs: Record<string, number | string> = {},
) {
  const child = document.createElementNS(NS, tag)
  for (const key in attrs) child.setAttribute(key, String(attrs[key]))
  parent.append(child)
  return child
}
function transform(el: SVGElement, txt: string) {
  el.setAttribute('transform', txt)
}
function rand(seed: number) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
}
// Random fibres and grains are drawn once and tiled. No source photograph.
export function paperSurface() {
  const tile = document.createElement('canvas')
  tile.width = tile.height = 480
  const ctx = tile.getContext('2d')
  if (!ctx) return 'none'
  const r = rand(5837),
    data = ctx.createImageData(480, 480)
  for (let i = 0; i < data.data.length; i += 4) {
    const n = 18 + 215 * r()
    data.data[i] = n + 3
    data.data[i + 1] = n
    data.data[i + 2] = n - 6
    data.data[i + 3] = 255
  }
  ctx.putImageData(data, 0, 0)
  ctx.lineCap = 'round'
  for (let i = 0; i < 23000; i++) {
    const xx = r() * 480,
      yy = r() * 480,
      a = r() * 6.28,
      l = 0.5 + r() ** 2 * 10
    ctx.strokeStyle = i % 2 ? '#f8eee4' : '#352f2a'
    ctx.globalAlpha = r() * 0.58
    ctx.lineWidth = 0.25 + r() * 1.33
    ctx.beginPath()
    ctx.moveTo(xx, yy)
    ctx.lineTo(xx + Math.cos(a) * l, yy + Math.sin(a) * l)
    ctx.stroke()
  }
  return 'url(' + tile.toDataURL() + ')'
}
function zodiac(host: SVGSVGElement, night: boolean) {
  const points = night
    ? [
        [148, 246, 2],
        [288, 144, 1.2],
        [1386, 227, 2.8],
        [991, 126, 4.3],
        [704, 271, 1.3],
        [662, 430, 2.7],
        [1146, 362, 1.7],
        [1478, 553, 1.9],
        [115, 568, 1.6],
        [1014, 709, 1.6],
        [1486, 682, 1.2],
      ]
    : [
        [159, 286, 2.6],
        [367, 177, 1.4],
        [732, 127, 3.1],
        [916, 373, 1.7],
        [610, 528, 2.4],
        [1238, 96, 1.3],
        [1481, 776, 2],
      ]
  const group = put(host, 'g', { fill: 'var(--fg)', 'pointer-events': 'none' })
  const dots = points.map(([cx, cy, r]) =>
    put(group, 'path', {
      d: 'M0 -1 Q.1 -.09 1 0 Q.1 .09 0 1 Q-.1 .1 -1 0 Q-.09 -.1 0 -1',
      transform: 'translate(' + cx + ' ' + cy + ') scale(' + r * 1.38 + ')',
    }),
  )
  return (t: number, x: number, y: number) => {
    transform(group, 'translate(' + -x * 11 + ' ' + -y * 6 + ')')
    dots.forEach(
      (el, i) =>
        (el.style.opacity = String(
          0.22 + 0.67 * (0.5 + 0.5 * Math.sin(t * (0.72 + i * 0.031) + i * 5.1)) ** 1.4,
        )),
    )
  }
}
function createLake(host: SVGSVGElement) {
  const r = rand(421),
    pieces: { node: SVGPathElement; dx: number; y: number; phase: number; w: number }[] = []
  const g = put(host, 'g', { fill: 'var(--fg)', 'pointer-events': 'none' })
  for (let i = 0; i < 56; i++) {
    const h = r() ** 2.1
    const y = 770 + h * 108,
      dx = (r() - 0.5) * (96 + 320 * h)
    const l = 6 + r() ** 2 * (i % 7 === 0 ? 200 : 84),
      q = 0.3 + r() * 1.35
    const node = put(g, 'path', {
      d: 'M' + -l / 2 + ' 0 Q' + -l * 0.08 + ' ' + -q + ' ' + l / 2 + ' 0 L' + l * 0.08 + ' ' + q + ' Z',
    })
    pieces.push({ node, dx, y, phase: r() * 6.2, w: r() * 1.1 + 0.5 })
  }
  const echoes = Array.from({ length: 3 }, () =>
    put(g, 'ellipse', { stroke: 'var(--fg)', 'stroke-width': 1.6, fill: 'none' }),
  )
  return (t: number, point: { x: number; y: number }, pulse: number) => {
    for (const { node, y, phase, w, dx } of pieces) {
      const k = t * w + phase
      transform(
        node,
        'translate(' +
          (point.x + dx - (y - 770) * 0.91 + Math.sin(k) * 9) +
          ' ' +
          (y + Math.cos(k * 0.64) * 1.8) +
          ') scale(' +
          (1 + Math.sin(k * 1.38) * 0.28) +
          ' 1)',
      )
      node.style.opacity = String(0.1 + 0.78 * (0.5 + 0.5 * Math.cos(k)) ** 2)
    }
    echoes.forEach((e, i) => {
      const a = (pulse - 0.22 * i - 0.18) / 1.96
      if (a < 0 || a > 1) {
        e.style.opacity = '0'
        return
      }
      e.setAttribute('cx', String(point.x))
      e.setAttribute('cy', '783')
      e.setAttribute('rx', String(16 + 167 * Math.sqrt(a)))
      e.setAttribute('ry', String(3 + a * 23))
      e.style.opacity = String(0.84 * Math.sin(Math.PI * Math.sqrt(a)) ** 1.5)
    })
  }
}
function gearDisk(parent: SVGElement, cx: number, cy: number, r: number, n: number) {
  const node = put(parent, 'g')
  let d = ''
  for (let i = 0; i < n; i++) {
    for (const [j, s] of [
      [0, 0.85],
      [0.08, 1],
      [0.47, 1],
      [0.56, 0.85],
    ]) {
      const a = (2 * Math.PI * (i + j)) / n
      d += (d ? ' L' : 'M') + (s * r * Math.cos(a)).toFixed(2) + ' ' + (s * r * Math.sin(a)).toFixed(2)
    }
  }
  d += 'Z'
  const h = r * 0.38
  d +=
    'M' + h + ' 0a' + h + ' ' + h + ' 0 1 0 ' + -2 * h + ' 0a' + h + ' ' + h + ' 0 1 0 ' + 2 * h + ' 0Z'
  put(node, 'path', { d, fill: 'var(--ash)', 'fill-rule': 'evenodd' })
  put(node, 'circle', { r: r * 0.12, fill: 'var(--paper)' })
  return (deg: number) => transform(node, 'translate(' + cx + ' ' + cy + ') rotate(' + deg + ')')
}
function createDial(host: SVGSVGElement) {
  const clock = put(host, 'g'),
    id = 'irises-clock'
  clock.innerHTML = `
    <defs>
      <radialGradient id="${id}tone" cx="31%" cy="20%" r="85%">
        <stop stop-color="#fffef7"/><stop offset=".64" stop-color="var(--clock)"/>
        <stop offset="1" stop-color="#e9ddc6"/>
      </radialGradient>
      <clipPath id="${id}inset"><path d="M64 301 A308 308 0 0 0 249 182 Q228 146 167 158 Q89 173 64 301Z"/></clipPath>
    </defs>
    <circle cy="9" cx="-6" r="317" fill="#3c3229" opacity=".13"/>
    <circle cy="6" cx="-4" r="314" fill="#948977"/>
    <circle r="315" fill="url(#${id}tone)" stroke="#dacdb6" stroke-width="1.5"/>
    <circle r="309" fill="none" stroke="#c1aa87" stroke-width="1" opacity=".46"/>
    <g clip-path="url(#${id}inset)">
      <rect x="0" y="134" width="290" height="215" fill="#514941"/>
      <g class="cogs"/>
    </g>`
  const recess = clock.querySelector<SVGGElement>('.cogs')!
  const gears = [gearDisk(recess, 184, 218, 58, 17), gearDisk(recess, 108, 278, 46, 14)]
  const ticks = put(clock, 'g', { fill: 'var(--tick)' })
  for (let i = 0; i < 60; i++) {
    const hour = i % 5 === 0
    put(ticks, 'path', {
      d: hour ? 'M-1.7 -291 L1.7 -291 L1.2 -256 L-1.2 -256Z' : 'M-.65 -290h1.3v7h-1.3Z',
      opacity: hour ? 0.94 : 0.38,
      transform: 'rotate(' + i * 6 + ')',
    })
  }
  const face = put(clock, 'g', { fill: 'var(--tick)' })
  const small = put(face, 'path', {
    d: 'M-3 8L-3 -114Q-4 -131 -8 -140 Q-11 -147 0 -178 Q11 -147 8 -140 Q4 -131 3 -114 L3 8Z',
  })
  const long = put(face, 'path', {
    d: 'M-2.6 12L-2.5 -179Q-2 -191 -6 -203 Q-9 -210 0 -242 Q9 -210 6 -203 Q2 -191 2.5 -179 L2.6 12Z',
  })
  const second = put(face, 'path', { d: 'M-.84 43V-266H.84V43Z', opacity: '.56' })
  put(face, 'circle', { cy: 2, r: 14 })
  put(face, 'circle', { r: 7.5, fill: '#574e46' })
  put(face, 'circle', { r: 3, fill: 'var(--clock)' })
  return (t: number, x: number, y: number, portrait: boolean, pulse: number) => {
    const pulseTime = pulse < 3 ? Math.sin(4 * pulse) * Math.exp(-pulse * 1.8) * 2.4 : 0
    transform(
      clock,
      'translate(' +
        ((portrait ? 1181 : 1278) - 8 * x) +
        ' ' +
        ((portrait ? 175 : 409) - 7 * y + Math.sin(0.37 * t) * 2.1) +
        ') scale(' +
        (portrait ? 1.2 : 1) +
        ')',
    )
    transform(small, 'rotate(' + (-53 + t / 120) + ')')
    transform(long, 'rotate(' + (49 + t * 0.1 + pulseTime) + ')')
    transform(second, 'rotate(' + (178 + (Math.floor(t) + 1 - (1 - (t % 1)) ** 12) * 6) + ')')
    gears[0](t * 2)
    gears[1]((-t * 2 * 17) / 14 + 7)
  }
}
function createBridge(host: SVGGElement, rail: (x: number) => number) {
  const a = 'irises-bridge'
  let track = '',
    stone = ''
  for (let x = 421; x <= 1861; x += 8) {
    track += (track ? ' L' : 'M') + x + ' ' + rail(x)
  }
  // Give each arch its own depth fade, measured down from the local track height.
  for (let x = 421; x < 1801; x += 144) {
    const y = rail(x),
      b = rail(x + 144),
      m = rail(x + 72)
    let d = 'M' + x + ' ' + y
    for (let i = 1; i <= 18; i++) d += ' L' + (x + 8 * i) + ' ' + rail(x + 8 * i)
    d +=
      ' v192 h-8 V' +
      (b + 97) +
      ' Q' +
      (x + 136) +
      ' ' +
      (b + 24) +
      ' ' +
      (x + 72) +
      ' ' +
      (m + 24) +
      ' Q' +
      (x + 8) +
      ' ' +
      (y + 24) +
      ' ' +
      (x + 8) +
      ' ' +
      (y + 95) +
      ' V' +
      (y + 194) +
      ' H' +
      x +
      'Z'
    stone += '<path d="' + d + '" fill="url(#' + a + 'stone)"/>'
  }
  host.innerHTML = `<defs>
    <linearGradient id="${a}stone" x1="0" x2=".19" y1="0" y2="1">
      <stop stop-color="#4a413b"/>
      <stop offset=".27" stop-color="#695d52" stop-opacity=".92"/>
      <stop offset=".86" stop-color="#918477" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="${a}edge" x1="0" x2="0" y1="0" y2="1">
      <stop stop-color="white"/><stop offset=".75" stop-color="white"/>
      <stop offset="1" stop-color="white" stop-opacity="0"/>
    </linearGradient>
    <mask id="${a}fade" maskUnits="userSpaceOnUse" x="-100" y="360" width="660" height="440">
      <rect x="-100" y="360" width="660" height="440" fill="url(#${a}edge)"/>
    </mask>
  </defs>
  ${stone}
  <path d="${track}" stroke="#332c26" stroke-width="7" fill="none" transform="translate(0 3)"/>
  <path d="${track}" stroke="#716459" stroke-width="3.6" fill="none"/>
  <path d="${track}" stroke="#fffbee" stroke-width="1.25" fill="none" transform="translate(0 -1)"/>`
}
export type Hit = 'star' | 'train' | 'lamp'
export type HitLabels = Record<Hit, string>
export function createScene(night: boolean, labels: HitLabels) {
  const panel = document.createElement('div')
  panel.dataset.scene = night ? 'moon' : 'station'
  const svg = put(panel, 'svg', { preserveAspectRatio: 'xMidYMid meet' })
  let portrait = false
  let frame: (t: number, x: number, y: number, pulse: number) => void
  let layout = () => {}
  const sky = zodiac(svg, night)
  if (night) {
    const water = createLake(svg),
      art = put(svg, 'g'),
      luna = createMoon(art)
    frame = (t, x, y, pulse) => {
      sky(t, x, y)
      const dx = x * 5,
        dy = y * 4 + Math.sin(0.47 * t) * 2.9
      transform(art, 'translate(' + dx + ' ' + dy + ')')
      const point = luna.frame(t, x, y, pulse)
      water(t, { x: point.x + dx, y: point.y + dy }, pulse)
    }
  } else {
    const rail = (x: number) =>
      700 - (portrait ? 541 : 286) * Math.pow(Math.max(0, x - 446) / 1226, 1.42)
    const dial = createDial(svg)
    const bridge = put(svg, 'g')
    const trainHost = put(svg, 'g'),
      stationHost = put(svg, 'g')
    const train = createTrain(trainHost, rail),
      station = createStation(stationHost)
    stationHost.setAttribute('mask', 'url(#irises-bridgefade)')
    layout = () => {
      createBridge(bridge, rail)
      stationHost.querySelector('[data-hit="lamp"]')?.setAttribute('r', portrait ? '99' : '51')
    }
    frame = (t, x, y, pulse) => {
      sky(t, x, y)
      dial(t, x, y, portrait, pulse)
      train.frame(t, x, y, pulse)
      station.frame(t, x, y, pulse)
    }
  }
  for (const el of Array.from(svg.querySelectorAll<SVGElement>('[data-hit]'))) {
    el.setAttribute('role', 'button')
    el.setAttribute('tabindex', '0')
    el.setAttribute('aria-label', labels[el.dataset.hit as Hit])
  }

  let wasPortrait: boolean | undefined
  function resize() {
    const ratio = window.innerWidth / window.innerHeight
    portrait = ratio <= 0.8
    let coords = '0 0 1672 941'
    if (portrait) {
      const w = night ? 1270 : 1620,
        h = w / ratio
      coords = (night ? 144 : 0) + ' ' + ((night ? 438 : 326) - h * 0.45) + ' ' + w + ' ' + h
    } else if (ratio <= 1.42 && night) {
      coords = '78 6 1470 941'
    }
    svg.setAttribute('viewBox', coords)
    if (wasPortrait !== portrait) {
      layout()
      wasPortrait = portrait
    }
  }
  resize()
  return { panel, night, frame, resize, svg, time: 0, trigger: -100 }
}
