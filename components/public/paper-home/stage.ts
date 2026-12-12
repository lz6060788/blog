import { createScene, paperSurface, type HitLabels } from './scene'

type Sheet = ReturnType<typeof createScene>
let texture: string | undefined

/** One controller per mounted homepage. Only the outgoing scene survives during the reveal. */
export function mountStage(host: HTMLDivElement, labels: HitLabels) {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
  const listeners = new AbortController()
  const { signal } = listeners
  const times = { moon: 0, station: 0 }
  let active: Sheet | undefined
  let outgoing: Sheet | undefined
  let reveal: Animation | undefined
  let frameId = 0,
    previous = 0
  let tx = 0,
    ty = 0,
    x = 0,
    y = 0

  texture ??= paperSurface()
  host.style.setProperty('--texture', texture)

  function draw(sheet: Sheet, dt: number) {
    sheet.time += dt
    sheet.frame(sheet.time, x, y, sheet.time - sheet.trigger)
  }

  function request() {
    if (!frameId && !document.hidden && !reduced.matches) frameId = requestAnimationFrame(tick)
  }

  function tick(stamp: number) {
    frameId = 0
    if (!active || document.hidden || reduced.matches) return
    const dt = previous ? Math.min((stamp - previous) / 1000, 0.07) : 0
    previous = stamp
    const factor = 1 - Math.exp(-4.8 * dt)
    x += (tx - x) * factor
    y += (ty - y) * factor
    if (outgoing) draw(outgoing, dt)
    draw(active, dt)
    request()
  }

  function finish() {
    if (reveal) {
      reveal.onfinish = null
      reveal.cancel()
      reveal = undefined
    }
    if (outgoing) {
      times[outgoing.night ? 'moon' : 'station'] = outgoing.time
      outgoing.panel.remove()
      outgoing = undefined
    }
  }

  function setNight(night: boolean) {
    if (active?.night === night) return
    finish()
    outgoing = active
    active = createScene(night, labels)
    active.time = times[night ? 'moon' : 'station']
    host.append(active.panel)
    draw(active, 0)

    if (outgoing && !reduced.matches && active.panel.animate) {
      outgoing.panel.inert = true
      const svg = outgoing.svg
      const anchor = svg.createSVGPoint()
      anchor.x = outgoing.night ? 1246 : 1280
      anchor.y = outgoing.night ? 695 : 410
      const bounds = host.getBoundingClientRect()
      const pos = anchor.matrixTransform(svg.getScreenCTM()!)
      const cx = pos.x - bounds.left,
        cy = pos.y - bounds.top
      const radius = Math.hypot(Math.max(cx, bounds.width - cx), Math.max(cy, bounds.height - cy))
      reveal = active.panel.animate(
        [0, radius].map((r) => ({ clipPath: `circle(${r}px at ${cx}px ${cy}px)` })),
        { duration: 1080, easing: 'ease-in-out' },
      )
      reveal.onfinish = finish
    } else finish()
    request()
  }

  function stopFrame() {
    cancelAnimationFrame(frameId)
    frameId = previous = 0
  }
  function syncMotion() {
    if (document.hidden || reduced.matches) {
      stopFrame()
      finish()
    } else request()
  }

  function activate(event: MouseEvent | KeyboardEvent) {
    if (
      !active ||
      reduced.matches ||
      !(event.target instanceof Element) ||
      !event.target.closest('[data-hit]')
    )
      return
    event.preventDefault()
    active.trigger = active.time
  }
  host.addEventListener('click', activate, { signal })
  host.addEventListener(
    'keydown',
    (event) => {
      if (!event.repeat && (event.key === 'Enter' || event.key === ' ')) activate(event)
    },
    { signal },
  )
  host.addEventListener(
    'pointermove',
    (event) => {
      if (reduced.matches || event.pointerType === 'touch') return
      tx = (event.clientX / innerWidth) * 2 - 1
      ty = (event.clientY / innerHeight) * 2 - 1
    },
    { signal, passive: true },
  )
  host.addEventListener(
    'pointerleave',
    () => {
      tx = ty = 0
    },
    { signal },
  )
  window.addEventListener(
    'resize',
    () => {
      finish()
      if (active) {
        active.resize()
        draw(active, 0)
      }
    },
    { signal },
  )
  document.addEventListener('visibilitychange', syncMotion, { signal })
  reduced.addEventListener('change', syncMotion, { signal })
  return {
    setNight,
    destroy() {
      listeners.abort()
      stopFrame()
      finish()
      host.replaceChildren()
    },
  }
}
