// A paper locomotive. The two ends of each car rest on the same rail,
// but each car finds its own angle as it travels around the bend.
export function createTrain(host: SVGGElement, rail: (x: number) => number) {
  const widths = [110, 94, 103, 106]
  const wheel = (cx: number, r: number) => `
    <g transform="translate(${cx} ${-r})">
      <circle r="${r}" fill="#161415" stroke="#706154" stroke-width=".6"/>
      <g class="gt-wheel" data-radius="${r}">
        <circle r="${r - 1.5}" fill="none" stroke="#38312e"/>
        <path d="M-${r - 1} 0 H${r - 1} M0 -${r - 1} V${r - 1}" stroke="#453b35" stroke-width=".7"/>
        <circle r="1.4" fill="#72645a"/>
      </g>
    </g>`

  const coach = (w: number, count: number) => {
    const step = (w - 19) / count
    return `
      ${[13, 26, w - 26, w - 13].map((cx) => wheel(cx, 5.2)).join('')}
      <path d="M0 -9 H${w} V-7 H0 Z M5 -13 H${w - 5} V-6 H5 Z" fill="#241f1d"/>
      <path d="M5 -10 V-33 H${w - 5} V-10 Z" fill="url(#gt-body)" stroke="#ac9479" stroke-opacity=".42" stroke-width=".8"/>
      <path d="M0 -33 L8 -38 Q10 -39 14 -39 H${w - 14} Q${w - 9} -39 ${w - 7} -37 L${w} -33 V-31 H0Z"
            fill="#171517" stroke="#cfb798" stroke-opacity=".47" stroke-width=".85"/>
      <path d="M5 -14 H${w - 5} M8 -36 H${w - 9}" stroke="#6b5848" stroke-width=".7" opacity=".75"/>
      <g class="gt-windows" fill="url(#gt-window)">${Array.from(
        { length: count },
        (_, i) => `<rect x="${11 + i * step}" y="-28" width="${step - 3}" height="10" rx=".5"/>`,
      ).join('')}</g>
      <path d="M8 -19 H${w - 8}" stroke="#7a5134" stroke-opacity=".4"/>
      <path d="M1 -10 V-5 M${w - 1} -10 V-5" stroke="#312823" stroke-width="2"/>
    `
  }

  const engine = `
    ${wheel(13, 5)}${wheel(24, 5)}${[43, 60, 77].map((cx) => wheel(cx, 8)).join('')}${wheel(91, 4.5)}
    <path d="M2 -12 H97 V-8 H2 Z M9 -18 H32 V-9 H9 Z" fill="#191719"/>
    <path d="M5 -12 V-27 H13 V-43 H35 V-12 Z M18 -38 V-27 H29 V-38 Z"
      fill-rule="evenodd" fill="url(#gt-body)" stroke="#b99c7b" stroke-opacity=".55" stroke-width=".7"/>
    <path d="M9 -43 V-47 Q22 -48 39 -47 V-43 Z" fill="#1c1a1b" stroke="#bea27f" stroke-opacity=".68" stroke-width=".8"/>
    <path d="M18 -38 H29 V-27 H18 Z" fill="url(#gt-window)"/>
    <path d="M35 -28 H91 Q95 -26 95 -20 Q95 -13 89 -13 H35 Z" fill="url(#gt-body)" stroke="#ad947e" stroke-opacity=".51" stroke-width=".8"/>
    <path d="M38 -26 V-15 M90 -26 V-15 M7 -14 H94" stroke="#6e5846" stroke-width=".8" opacity=".62"/>
    <path d="M48 -27 V-34 Q52 -38 56 -34 V-27 M63 -27 V-32 Q66 -35 69 -32 V-27 M78 -27 L76 -43 H74 V-46 H87 V-43 H85 L84 -27"
      fill="#181618" stroke="#d3b492" stroke-opacity=".5" stroke-width=".65"/>
    <path d="M91 -12 L109 -1 L100 -1 Z M94 -9 L99 -1 M97 -8 L104 -1"
      fill="none" stroke="#211d1b" stroke-width="1.45"/>
    <path d="M42 -8 H78" id="gt-rod" stroke="#98816b" stroke-width="1.6" stroke-linecap="round"/>
    <path d="M94 -20 L195 -37 V-3 Z" fill="url(#gt-beam)" id="gt-lamp"/>
    <circle cx="95" cy="-20" r="2.1" fill="#fff3d4"/>
    <circle cx="95" cy="-20" r="14" fill="url(#gt-light)" id="gt-halo"/>
  `

  host.innerHTML = `
    <defs>
      <linearGradient id="gt-body" x2="0" y2="1">
        <stop stop-color="#2e2929"/><stop offset="1" stop-color="#141214"/>
      </linearGradient>
      <linearGradient id="gt-window" x2="0" y2="1">
        <stop stop-color="#e5c49e"/><stop offset=".5" stop-color="#fff2d7"/><stop offset="1" stop-color="#f3ddbc"/>
      </linearGradient>
      <linearGradient id="gt-beam"><stop stop-color="#fff3cf" stop-opacity=".76"/><stop offset="1" stop-color="#fff3cf" stop-opacity="0"/></linearGradient>
      <radialGradient id="gt-light"><stop stop-color="#fff2c8"/><stop offset="1" stop-color="#ffe1aa" stop-opacity="0"/></radialGradient>
    </defs>
    <g id="gt-plume" pointer-events="none">
      <path id="gt-back" fill="var(--smoke)" opacity=".47"/>
      <path id="gt-vapour" fill="var(--smoke)" stroke="var(--smoke)" stroke-width="1.15"/>
      <path id="gt-cloud" fill="var(--smoke)" opacity=".65"/>
      <g id="gt-whistle" fill="var(--smoke)"><ellipse rx="17" ry="12"/><ellipse cx="12" cy="-4" rx="12" ry="9"/><circle cx="-14" cy="1" r="7"/></g>
    </g>
    <g data-hit="train">
      ${widths
        .map(
          (w, i) => `<g class="gt-car" pointer-events="none">
        ${i ? coach(w, i === 1 ? 5 : 6) : engine}
        <rect x="0" y="-56" width="${w}" height="72" fill="transparent" pointer-events="all" cursor="pointer"/>
      </g>`,
        )
        .join('')}
    </g>
  `

  const get = (id: string) => {
    const element = host.querySelector<SVGElement>('#gt-' + id)
    if (!element) throw new Error('Missing train element: ' + id)
    return element
  }
  const cars = host.querySelectorAll<SVGGElement>('.gt-car')
  const hits = host.querySelectorAll<SVGRectElement>('.gt-car > rect[pointer-events="all"]')
  const wheels = Array.from(host.querySelectorAll<SVGGElement>('.gt-wheel'), (el) => ({
    element: el,
    radius: Number(el.dataset.radius),
  }))
  const windows = host.querySelectorAll<SVGGElement>('.gt-windows')
  const plume = get('plume')
  const whistle = get('whistle')
  const rod = get('rod')
  const lamp = get('lamp')
  const halo = get('halo')
  let lastHitSize = 0

  const sat = (u: number) => Math.max(0, Math.min(u, 1))
  const ease = (u: number) => u * u * (3 - 2 * u)

  // Time, horizontal position and speed. The train lingers on the face
  // of the clock, clearing both sides completely before the loop repeats.
  const schedule = [
    [0, -120, 70],
    [8, 438, 58],
    [19, 852, 16],
    [56, 1406, 12],
    [66, 1520, 15],
    [80, 2220, 70],
  ]
  function position(t: number) {
    const phase = (t + 56) % 80
    const i = schedule.findIndex((row) => row[0] > phase)
    const [a, left, v0] = schedule[i - 1]
    const [b, right, v1] = schedule[i]
    const u = (phase - a) / (b - a)
    return left + (right - left) * ease(u) + (b - a) * u * (1 - u) * ((1 - u) * v0 - u * v1)
  }

  // Draw the steam as overlapping ribbons. Each knot rides the same
  // travelling wave, with zero displacement at the mouth of the stack.
  const ribbons = [
    [
      'back',
      'M1374 443 C1356 399 1316 431 1287 414 S1229 428 1184 410 Q1150 397 1110 417 Q1037 452 981 429 C901 430 888 371 792 391 C718 406 651 306 566 337 L549 302 Q638 281 730 344 C812 403 854 343 919 388 Q984 423 1051 391 T1179 389 C1263 432 1350 374 1374 443 Z',
    ],
    [
      'vapour',
      'M1374 443 Q1367 425 1345 428 Q1334 429 1325 423 Q1300 414 1268 424 C1214 437 1173 380 1106 419 Q1065 442 1000 432 Q968 427 927 392 C876 343 811 403 755 390 Q725 385 706 362 Q657 304 591 329 Q573 335 545 331 C389 375 370 252 165 325 Q269 267 362 297 Q399 310 419 295 Q437 275 468 275 Q492 233 531 240 Q581 210 640 254 Q714 252 718 304 L739 309 Q785 295 806 341 Q826 348 838 358 Q854 367 880 369 C915 371 938 411 993 406 C1058 397 1081 352 1159 382 Q1218 413 1256 400 Q1302 385 1326 409 Q1369 409 1374 443 Z',
    ],
    [
      'cloud',
      'M438 434 Q482 417 526 422 L551 415 C577 376 631 378 652 401 Q673 399 684 410 L715 417 L682 422 Q672 435 636 432 C559 471 535 411 438 434 Z',
    ],
  ].map(([id, d]) => {
    const knots: [number, number, number][] = []
    const chunks = d
      .replace(/(\d+) (\d+)/g, (_, x: string, y: string) => {
        knots.push([+x, +y, Math.min(1, (1374 - +x) / 240)])
        return '|'
      })
      .split('|')
    return { element: get(id), chunks, knots, cloud: id === 'cloud' }
  })

  const height = (x: number) => rail(Math.max(0, Math.min(1800, x)))

  function frame(t: number, x: number, y: number, pulse: number) {
    const hitSize = Math.min(196, Math.max(72, Math.ceil((44 * 1672) / window.innerWidth)))
    if (hitSize !== lastHitSize) {
      lastHitSize = hitSize
      hits.forEach((el) => {
        el.setAttribute('y', String(-20 - hitSize / 2))
        el.setAttribute('height', String(hitSize))
      })
    }

    const front = position(t)
    let right = front
    for (let i = 0; i < cars.length; i++) {
      const width = widths[i]
      const h = height(right)
      let left = right - width
      // Solve for a constant chord length even while the slope changes.
      for (let k = 0; k < 3; k++) {
        left = right - Math.sqrt(Math.max(1, width * width - (h - height(left)) ** 2))
      }
      const base = height(left)
      const angle = Math.atan2(h - base, right - left)
      const c = Math.cos(angle)
      const s = Math.sin(angle)
      cars[i].setAttribute('transform', `matrix(${c} ${s} ${-s} ${c} ${left} ${base})`)
      if (i === 0) {
        const sx = left + 80.5 * c + 46 * s
        const sy = base + 80.5 * s - 46 * c
        plume.setAttribute('transform', `translate(${sx - 1374} ${sy - 443})`)
      }
      right = left
    }

    for (const { element, radius } of wheels) {
      element.setAttribute('transform', `rotate(${((front * 180) / Math.PI / radius) % 360})`)
    }
    rod.setAttribute('transform', `translate(${3 * Math.cos(front / 8)} ${3 * Math.sin(front / 8)})`)

    const glow = Math.exp(-pulse * 1.5) * (1 - Math.exp(-pulse * 15)) * 1.4
    lamp.setAttribute('opacity', String(0.14 + 0.72 * glow))
    halo.setAttribute('opacity', String(0.16 + 0.75 * glow))
    windows.forEach((el, i) => {
      const light = Math.min(1, 0.92 + 0.06 * Math.sin(t * 1.7 + i) + glow)
      el.setAttribute('opacity', String(light))
    })

    plume.setAttribute('opacity', String(0.85 * (1 - ease(sat((front - 1660) / 520)))))
    const p = sat(pulse / 2.7)
    whistle.setAttribute('opacity', String(0.86 * (1 - ease(p))))
    whistle.setAttribute('transform', `translate(${1374 - p * 165} ${443 - p * 96}) scale(${p * 1.8})`)
    for (const { element, chunks, knots, cloud } of ribbons) {
      let d = chunks[0]
      const drift = cloud ? 5 * Math.sin(t * 0.72) : 0
      for (let i = 0; i < knots.length; i++) {
        const [a, b, w] = knots[i]
        const v = a * 0.013 + t * 0.68
        const u = a * 0.032 + t * 1.28
        const dx = w * (6 * Math.sin(v) + x * 5)
        const dy = w * (6 * Math.cos(v) + 2 * Math.sin(u) + 4 * y + drift)
        d += (a + dx).toFixed(1) + ' ' + (b + dy).toFixed(1) + chunks[i + 1]
      }
      element.setAttribute('d', d)
    }
  }
  return { frame }
}
