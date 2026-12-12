// The lamplit platform and its last passenger. All points are in 1672 × 941 stage units.
export function createStation(host: SVGGElement) {
  const fg = 'var(--fg)'
  const bg = 'var(--bg)'

  const upright = (x: number, y: number) => `
    <g transform="translate(${x} ${y})" fill="url(#gs-round)">
      <path d="M-5 0 L-4 9 L-4.5 99 L-7 107 V140 H7 V107 L4.5 99 L4 9 L5 0 Z"/>
      <path d="M-10 1 Q-10 -1 -7 -1 H8 Q11 -1 10 2 L7 5 H-7 Z M-7 6 H7 L5 13 H-5 Z M-6 14 H6 V16 H-6 Z"/>
      <path d="M-5 10 H5 M-4 16 V97 M-7 110 H7 M-7 112 V138" stroke="${bg}" stroke-width="1" opacity=".33"/>
      <path d="M-6 102 H6 L7 105 H-7 Z M-7 106 H7 L9 109 H-9 Z
               M-7 111 H7 V139 H-7 Z M-7 139 H7 L10 142 V${700 - y} H-10 V142 Z"/>
      <path d="M-8 4 H8 M-7 110 H7 M-9 144 H9" stroke="var(--ink)" stroke-width="2" opacity=".4"/>
      <path d="M-8 0 H8 M-5 14 H5 M-8 107 H8 M-7 140 H7" fill="none" stroke="var(--face)" opacity=".55"/>
      <path d="M-3 17 V99 M-6 113 V138" stroke="var(--face)" opacity=".25"/>
    </g>`

  // Two cast braces share the same pierced trefoil, cut through to the sky.
  const brace = (x: number, y: number, top: number) => `
    <g transform="translate(${x} ${y}) skewY(6.84) scale(1 ${(top - y) / 60})">
      <path fill="${fg}" d="M-4 0 H4 L3.5 60 H-4 Z"/>
      ${[-1, 1]
        .map(
          (side) => `<g transform="scale(${side} 1)">
        <path d="M2 0 H53 L51 3 C22 4 7 29 5 60 H2 Z"
          fill="url(#gs-brace)" fill-rule="evenodd"/>
        <path d="M5 6 C5 4 8 3 11 5 C11 3 15 3 16 6 Q23 8 20 14 Q22 20 16 21 Q12 25 8 21 Q4 20 5 15 Q1 12 5 6 Z" fill="${bg}"/>
        <path d="M12 18 Q12 14 8 15 C5 16 6 10 10 12 C6 8 10 4 12 6 C15 8 14 10 13 12 Q18 8 18 12 C18 14 17 15 15 15 L13 17 L15 21 L11 23 Z" fill="${fg}" opacity=".94"/>
        <path d="M6 26 L12 27 Q8 32 6 41 Z M22 5 L32 5 L24 11 Z" fill="${bg}"/>
        <path d="M5 56 Q10 6 50 3" fill="none" stroke="${fg}" stroke-width="1.7"/>
      </g>`,
        )
        .join('')}
    </g>`

  // The paper valance runs down the perspective line of the roof.
  const scallops = Array.from({ length: 14 }, (_, i) => {
    const x = (i - 4) * 30.8 - 10
    const y = 452 + x * 0.12
    return `<path d="M${x} ${y} l31 3.72 v9 c-2 15 -26 15 -31 -4 Z" fill="url(#gs-eave)"/>`
  }).join('')

  host.innerHTML = `
    <defs>
      <linearGradient id="gs-round">
        <stop stop-color="${fg}" stop-opacity=".61"/>
        <stop offset=".32" stop-color="${fg}"/>
        <stop offset=".65" stop-color="${fg}" stop-opacity=".9"/>
        <stop offset="1" stop-color="${fg}" stop-opacity=".63"/>
      </linearGradient>
      <linearGradient id="gs-brace" x2="0" y2="1">
        <stop stop-color="${fg}" stop-opacity=".58"/>
        <stop offset=".56" stop-color="${fg}"/>
      </linearGradient>
      <linearGradient id="gs-eave" x2=".08" y2="1">
        <stop stop-color="#53483e"/>
        <stop offset="1" stop-color="${fg}"/>
      </linearGradient>
      <linearGradient id="gs-deck" x2="0" y2="1">
        <stop stop-color="${fg}" stop-opacity=".38"/>
        <stop offset=".29" stop-color="${fg}" stop-opacity=".19"/>
        <stop offset="1" stop-color="${fg}" stop-opacity=".42"/>
      </linearGradient>
      <linearGradient id="gs-fold" x1=".08" y1=".7" x2="1" y2=".35">
        <stop stop-color="#564638" stop-opacity=".03"/>
        <stop offset=".2" stop-color="#564638" stop-opacity=".13"/>
        <stop offset=".88" stop-color="#564638" stop-opacity=".34"/>
        <stop offset="1" stop-color="#564638" stop-opacity=".13"/>
      </linearGradient>
      <radialGradient id="gs-light">
        <stop stop-color="#ffeac2" stop-opacity=".8"/>
        <stop offset=".25" stop-color="#ffdaa0" stop-opacity=".38"/>
        <stop offset=".55" stop-color="#ffdcaa" stop-opacity=".13"/>
        <stop offset="1" stop-color="#ffdfaa" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="gs-glass">
        <stop stop-color="#daac6c"/><stop offset=".52" stop-color="#fffdee"/><stop offset="1" stop-color="#edc283"/>
      </linearGradient>
    </defs>
    <g fill="${fg}">
      <!-- The dark backing prevents the bridge from showing through the platform lip. -->
      <path fill="${bg}" d="M-170 697 L412 699 L454 705 V724 H433 V744 H-170 Z"/>
      <path d="M-170 731 H433 V744 Q348 745 333 797 H322 L323 744
               Q196 744 175 798 H164 L165 747 H106 Q28 747 -2 798 H-16 V745 H-170 Z" fill="url(#gs-deck)"/>
      <path d="M-150 726 L433 722 V744 L-150 750 Z" fill="url(#gs-deck)"/>
      <path d="M-150 728 L433 721 V731 L-150 736 Z" fill="var(--ink)" opacity=".45"/>
      <path d="M-150 697 H6 L423 700 L455 705 V708 H-150 Z"/>
      <path d="M-150 708 L454 705 V724 L-150 728 Z" opacity=".66"/>
      <path d="M-150 710 L454 707 V724 L-150 728 Z" fill="url(#gs-fold)"/>
      <path d="M-150 708 L454 706 M-150 727 L454 724 M165 797 V748 M324 796 V746" fill="none" stroke-width=".8" stroke="${fg}" opacity=".52"/>
      <path d="M24 707 L37 700 M182 707 L196 700 M314 706 L310 700 M451 705 L425 700" fill="none" stroke="${bg}" stroke-width="1.3" opacity=".35"/>
      <path d="M-175 411 L249 487 Q214 528 156 508 Q99 520 46 495 Q-11 507 -175 455 Z" opacity=".13"/>
      ${brace(49, 471, 551)}
      ${brace(211, 490, 556)}
      <path d="M143 476 V507" stroke="#685c4f" stroke-width="1.8"/>
      ${upright(49, 551)}
      ${upright(211, 556)}
      ${scallops}
      <path d="M-170 281 C-53 421 84 447 304 488 L304 494 L-170 431 Z"/>
      <path d="M-170 281 C-53 421 84 447 304 488 L-170 426 Z" fill="url(#gs-fold)"/>
      <path d="M-170 431 L304 494 L304 488 L-170 425 Z" fill="#423b35" opacity=".56"/>
      <path d="M-170 425 L304 488" stroke="${fg}" stroke-width="1.25"/>
      <path d="M-85 365 Q9 442 149 468 M-14 437 L47 451" fill="none" stroke="${bg}" stroke-width=".85" opacity=".25"/>
      <!-- Bench: cut slats, cast end pieces, folded legs and feet. -->
      <g transform="rotate(.85 117 678)">
        <path d="M79 648 L85 678 L81 691 M140 648 L144 678 L141 695" stroke="${fg}" stroke-width="3.2" fill="none"/>
        <path d="M82 675 H163 V681 H159 L166 699 H162 Q158 681 154 681 H101 L102 699 H99 L97 686 Q96 681 92 681 H86 Q81 681 79 699 H76 Z" opacity=".81"/>
        <path d="M71 648 H147 L149 653 H73 Z M73 656 H149 L151 661 H74 Z M74 665 H150 L152 670 H75 Z"/>
        <path d="M78 674 H165 Q170 675 167 678 H79 Q76 677 78 674 Z"/>
        <path d="M81 678 H165 M74 653 H148 M75 661 H150 M76 670 H151" stroke="#594633" stroke-width="1.6" opacity=".52"/>
        <path d="M81 649 V652 M141 649 V652 M83 658 V660 M142 658 V660" stroke="${bg}" opacity=".42"/>
      </g>
      <path d="M32 699 H171 L195 701 H33 Z M197 699 H221 L250 701 H199 Z" fill="${bg}" opacity=".63"/>
      <g id="gs-lantern">
        <circle id="gs-aura" cx="143" cy="553" r="56" fill="url(#gs-light)"/>
        <path d="M143 505 V531" fill="none" stroke="#685c4f" stroke-width="1.8"/>
        <path d="M128 543 H158 L151 563 H134 Z" fill="#524433"/>
        <path d="M131 543 H155 L149 562 H136 Z" fill="url(#gs-glass)"/>
        <path id="gs-flame" d="M133 543 H153 L149 560 H137 Z" fill="#fffced"/>
        <path d="M138 543 L140 561 M148 543 L146 561" stroke="#85674d" stroke-width=".65" opacity=".67" />
        <path d="M126 543 Q128 540 132 539 L138 531 H148 L154 539 Q158 540 160 543 Z M140 531 Q137 528 143 525 Q149 528 146 531 Z M134 562 H152 L147 565 H145 Q145 570 143 570 Q141 570 141 565 H139 Z" fill="#574b40"/>
        <path d="M127 542 H159 M139 531 H147 M134 563 H151" stroke="${fg}" stroke-width=".86" opacity=".55"/>
      </g>
      <circle data-hit="lamp" cx="143" cy="548" r="48" pointer-events="all" fill="transparent" cursor="pointer"/>
    </g>
    <!-- Foreground traveller, almost entirely in silhouette by day. -->
    <g fill="${fg}">
      <ellipse cx="395" cy="701" rx="44" ry="1.5" fill="var(--ink)" opacity=".44"/>
      <path d="M377 672 L378 684 L379 697 L377 700 H385 L387 698 H391 L386 696 L386 673 Z" opacity=".72"/>
      <path d="M382 675 L385 699 Q387 702 397 700 L389 697 L392 675 Z"/>
      <path d="M409 668 L409 652 Q409 650 404 650 M414 664 V662 Q414 660 417 660 H420 Q422 660 422 664" fill="none" stroke="${fg}" stroke-width="1.6"/>
      <rect x="403" y="665" width="26.6" height="35.5" rx="4"/>
      <path d="M404 670 Q404 665 410 665 V700 H407 Q403 700 403 696 Z" fill="url(#gs-fold)"/>
      <path d="M410 666 V700 M423 665 V700 M405 668 H429" fill="none" stroke="${bg}" opacity=".33"/>
      <path d="M408 666 V699 M425 666 V698" stroke="#c3ac8a" opacity=".44" fill="none"/>
      <path d="M384 602 V594 Q380 590 380 583 C381 569 401 571 399 581 L400 585 L398 586 L397 590 Q398 592 394 592 L392 601 Z"/>
      <path id="gs-hair"/>
      <path d="M381 598 L390 598 Q378 606 374 632 Q366 630 374 617 Z" opacity=".8"/>
      <path id="gs-back" opacity=".69"/>
      <path id="gs-skirt"/>
      <path id="gs-tailor" fill="url(#gs-fold)"/>
      <path d="M379 621 Q389 622 399 620 L400 623 L378 625 Z M393 605 Q387 616 392 634 L400 655 L402 642 L397 612 Z" fill="${bg}" opacity=".13"/>
      <path d="M379 621 Q371 651 361 670 M392 625 Q382 646 381 676 M379 647 L383 637" fill="none" stroke="${bg}" stroke-width=".72" opacity=".18"/>
      <path d="M395 601 Q401 601 401 622 L407 644 L402 646 L391 622 Q387 604 395 601 Z"/>
      <path d="M395 601 Q401 601 401 622 L407 644 L402 646 L391 622 Q387 604 395 601 Z" fill="url(#gs-fold)"/>
      <path d="M403 645 L406 644 L410 649 Q410 652 407 652 L404 649 L404 652 Z"/>
      <path d="M381 599 L384 594 Q393 592 395 596 L396 601 Q391 602 386 606 L378 607 Z" />
      <path d="M381 602 Q386 598 394 598 M373 591 Q384 592 389 587" fill="none" stroke="${bg}" opacity=".19"/>
      <path id="gs-far" opacity=".89"/>
      <path id="gs-near"/>
      <path id="gs-fringe" stroke="${fg}" fill="none" stroke-width="1.2" stroke-linecap="round"/>
    </g>`

  // Look up the moving parts once, inside this station's own SVG group.
  function part(id: string): SVGElement {
    const node = host.querySelector<SVGElement>('#gs-' + id)
    if (!node) throw new Error(`Missing station element: gs-${id}`)
    return node
  }

  const light = part('lantern')
  const glow = part('aura')
  const flame = part('flame')
  const hair = part('hair')
  const skirt = part('skirt')
  const back = part('back')
  const fold = part('tailor')
  const far = part('far')
  const near = part('near')
  const fringe = part('fringe')
  const { sin, exp } = Math
  const round = (value: number) => Math.round(value * 100) / 100
  const setPath = (node: SVGElement, d: string) => node.setAttribute('d', d)

  // Both times are in seconds. The impulse fades as the lantern settles.
  function frame(t: number, x = 0, y = 0, pulse = 99) {
    const p = Math.max(0, pulse)
    const flash = (1 - exp(-18 * p)) * exp(-1.5 * p)
    const sway = round(sin(t * 1.54) * 1.8 + x * 1.4 + 9 * exp(-1.5 * p) * sin(8 * p))
    const halo = round(Math.min(1, 0.56 + sin(2.31 * t) * 0.075 + flash * 0.8))
    const intensity = round(Math.min(1, 0.61 + sin(2.09 * t) * 0.14 + flash * 0.6))
    light.setAttribute('transform', `rotate(${sway} 143 506)`)
    glow.setAttribute('r', String(round(57 + 5 * sin(2.14 * t) + flash * 73)))
    glow.setAttribute('opacity', String(halo))
    flame.setAttribute('opacity', String(intensity))

    const breeze = sin(2.15 * t) + 0.48 * sin(3.35 * t + 0.8) + x * 0.65 + flash * 1.4
    const drift = round(breeze * 1.5)
    const h = round(584 + breeze * 1.4)
    setPath(
      hair,
      `M400 581 C397 572 389 568 382 576 C378 583 376 ${h + 5} 367 ${h}
       Q364 ${h - 2} 363 ${h + 2} Q365 ${h} 372 ${h + 5}
       L365 ${h + 4} L373 ${h + 8} Q369 ${h + 7} 367 ${h + 9}
       Q370 ${h + 8} 378 595 L374 595 Q393 599 398 580 Z`,
    )

    const left = round(337 - breeze * 3)
    const hem = round(661 + drift * 2)
    setPath(back, `M${left} ${hem} Q${left + 15} 689 395 679 L376 654 Z`)
    setPath(
      skirt,
      `M385 600 Q398 596 399 618 Q402 638 397 682
       Q373 683 ${left + 22} ${hem + 10} Q${left + 6} ${hem - 3} ${left} ${hem}
       C${left + 12} ${hem - 12} 372 635 377 622 Q378 608 385 600 Z`,
    )
    setPath(
      fold,
      `M386 601 Q397 602 394 617 L379 624 Q375 646 ${left + 22} ${hem + 10}
       Q${left + 4} ${hem - 3} ${left} ${hem} C${left + 12} ${hem - 12} 372 635 377 622 Q378 608 386 601 Z`,
    )

    // The loose end lags the knot. The same travelling wave lifts the folds
    // and then the individual cut ends of the fringe.
    const wave = (q: number, phase = 0) =>
      round(q * (5.1 * sin(t * 2.9 - 5 * q + phase) + 2 * sin(t * 4.4 - 8 * q) + 2.2 * y - 7 * flash))
    const a = 611 + wave(0.42)
    const b = 595 + wave(0.77)
    const c = 603 + wave(1)
    const u = 619 + wave(0.45, 1)
    const v = 615 + wave(0.72, 1)
    const w = 626 + wave(0.91, 1)
    setPath(
      far,
      `M391 598 C369 599 364 ${u} 331 ${u - 2}
       Q306 ${v - 2} 287 ${w} L294 ${w + 7} Q305 ${v + 7} 329 ${u + 4}
       C365 ${u + 7} 371 601 391 601 Z`,
    )
    setPath(
      near,
      `M389 597 C364 600 352 ${a + 5} 320 ${a - 5}
       C296 ${b - 3} 274 ${b - 2} 248 ${c} L256 ${c + 10}
       Q283 ${b + 5} 310 ${a + 1} C357 ${a + 17} 367 601 389 600 Z`,
    )

    let threads = ''
    for (let i = 0; i < 5; i++) {
      const dy = round(sin(4.4 * t + i * 0.9) * 1.2)
      threads += `M${249 + i * 2} ${c + 2.45 * i} q-4 ${dy} -8 ${dy + 2}
                  M${288 + i * 1.6} ${w + 1.6 * i} q-4 ${-dy} -7 ${1 - dy}`
    }
    setPath(fringe, threads)
  }

  frame(0)
  return { frame }
}
