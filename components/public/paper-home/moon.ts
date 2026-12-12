const { sin, cos, PI, hypot, exp } = Math
const round = (n: number) => Number(n.toFixed(2))

function rotate(node: SVGElement, angle: number, x = 0, y = 0) {
  node.setAttribute('transform', `rotate(${round(angle)} ${x} ${y})`)
}

function cubic(a: number, b: number, c: number, d: number, u: number) {
  return a * (1 - u) ** 3 + 3 * b * u * (1 - u) ** 2 + 3 * c * u * u * (1 - u) + d * u ** 3
}

// Sample the hand-cut edge once so the paper stays still as the mechanism turns.
function crescentPath() {
  const outline = [
    [868, 122, 724, 31, 528, 59, 390, 162],
    [390, 162, 300, 230, 246, 359, 267, 476],
    [267, 476, 289, 614, 422, 764, 622, 767],
    [622, 767, 727, 769, 798, 734, 882, 683],
    [882, 683, 714, 738, 550, 652, 472, 537],
    [472, 537, 382, 405, 435, 219, 554, 136],
    [554, 136, 635, 75, 751, 54, 868, 122],
  ] as const
  let path = ''
  outline.forEach(([x, y, a, b, c, d, e, f], i) => {
    const count = Math.ceil(hypot(e - x, f - y) / 3)
    for (let j = 0; j < count; j++) {
      const u = j / count
      const k = j + 45 * i
      const w = 0.34 * Math.min(1, u * 9, (1 - u) * 9)
      const px = cubic(x, a, c, e, u) + w * sin(k * 7.3) * cos(k * 3.6)
      const py = cubic(y, b, d, f, u) + w * cos(k * 4.3) * sin(k * 1.7)
      path += `${path ? 'L' : 'M'}${round(px)} ${round(py)}`
    }
  })
  return path + 'Z'
}

const tickEnds = [
  [315, 557, 325, 553],
  [301, 522, 311, 518],
  [291, 484, 302, 482],
  [286, 445, 321, 443],
  [287, 405, 297, 406],
  [290, 380, 301, 382],
  [299, 343, 309, 346],
  [313, 305, 323, 310],
  [331, 270, 361, 287],
  [352, 239, 360, 245],
  [376, 211, 383, 218],
  [400, 186, 407, 193],
  [429, 162, 435, 170],
  [459, 141, 475, 166],
  [491, 125, 496, 134],
  [526, 111, 529, 120],
  [557, 101, 559, 109],
] as const

const largeTeeth = 22
const smallTeeth = 16
const pitch = hypot(83, 58) / (largeTeeth + smallTeeth)
const mesh = (Math.atan2(58, 83) * 180) / PI

function gear(id: string, x: number, y: number, n: number) {
  const r = n * pitch
  const bore = r * 0.69
  const p = (j: number, dr: number) => {
    const angle = ((j - 0.25) * 2 * PI) / n
    return `${round((r + dr) * cos(angle))} ${round((r + dr) * sin(angle))}`
  }
  const teeth =
    Array.from(
      { length: n },
      (_, j) =>
        `${j ? 'L' : 'M'}${p(j, -3.5)} L${p(j + 0.05, 2.2)} Q${p(j + 0.06, 3.2)} ${p(j + 0.13, 3.2)}
       L${p(j + 0.37, 3.2)} Q${p(j + 0.44, 3.2)} ${p(j + 0.45, 2.2)} L${p(j + 0.5, -3.5)}`,
    ).join('') +
    `Z M-${bore} 0a${bore} ${bore} 0 1 0 ${2 * bore} 0a${bore} ${bore} 0 1 0 ${-2 * bore} 0Z`

  return `<g transform="translate(${x} ${y})">
      <g id="em-${id}">
        <path fill="var(--paper)" fill-rule="evenodd" d="${teeth}"/>
        <path d="M-${bore + 0.5} 0H${bore + 0.5} M0 -${bore + 0.5}V${bore + 0.5}" stroke="var(--paper)" stroke-width="${r * 0.14}"/>
        <circle r="${r * 0.25}" fill="var(--paper)"/>
        <circle r="${r * 0.088}" fill="#3e3934"/>
      </g>
    </g>`
}

export function createMoon(host: SVGGElement) {
  const opening = 'M328 582 C395 558 509 627 497 722 C437 703 363 648 328 582Z'
  const ticks = tickEnds
    .map(([x, y, a, b], i) => {
      const width = [3, 8, 13].includes(i) ? 3.9 : 1.7
      const opacity = i === 16 ? 0.35 : i === 15 ? 0.67 : 1
      return `<path d="M${x} ${y}L${a} ${b}" stroke-width="${width}" opacity="${opacity}"/>`
    })
    .join('')

  host.innerHTML = `
    <defs>
      <linearGradient id="em-lip" x1=".1" y1="0" x2=".4" y2="1">
        <stop stop-color="#fff6e7" stop-opacity=".29"/>
        <stop offset=".52" stop-color="#493f35" stop-opacity=".2"/>
        <stop offset="1" stop-color="#1b1513" stop-opacity=".58"/>
      </linearGradient>
      <linearGradient id="em-surface" x1=".15" y1="0" x2=".53" y2="1">
        <stop stop-color="#fff" stop-opacity=".15"/>
        <stop offset="1" stop-color="#cba578" stop-opacity=".1"/>
      </linearGradient>
      <linearGradient id="em-coat" x2=".83" y2=".6">
        <stop stop-color="#272522"/><stop offset=".43" stop-color="#55514c"/><stop offset="1" stop-color="#171615"/>
      </linearGradient>
      <linearGradient id="em-legs" x1=".23" y1=".6" x2=".9" y2=".1">
        <stop stop-color="#1e1d1b"/><stop offset=".65" stop-color="#34312e"/><stop offset="1" stop-color="#55504a"/>
      </linearGradient>
      <radialGradient id="em-recess" cx=".43" cy=".47" r=".59">
        <stop offset=".45" stop-color="#120e0a" stop-opacity="0"/>
        <stop offset=".84" stop-color="#120e0a" stop-opacity=".17"/>
        <stop offset="1" stop-color="#120e0a" stop-opacity=".54"/>
      </radialGradient>
      <linearGradient id="em-shade" x1="0" y1=".33" x2="1" y2=".6">
        <stop stop-color="#1b1816"/><stop offset="1" stop-color="#504a45"/>
      </linearGradient>
      <clipPath id="em-window"><path d="${opening}"/></clipPath>
      <path id="em-back" d="M456 126 C280 208 193 365 242 535 C301 735 560 865 798 731 L867 688 C632 756 387 575 412 390Z"/>
      <path id="em-front" d="${crescentPath()}"/>
    </defs>
    <g>
      <use href="#em-back" fill="var(--ash)"/>
      <use href="#em-back" fill="url(#em-lip)"/>
      <path d="M403 154 C292 225 230 333 230 442 C222 566 351 761 570 780" stroke="#fff" stroke-width=".85" opacity=".2" fill="none"/>
      <path d="M401 154 C276 245 233 406 273 518 C348 730 602 825 802 727" stroke="#322717" stroke-width="8" opacity=".07" fill="none"/>
      <use href="#em-front" fill="var(--paper)"/>
      <use href="#em-front" fill="url(#em-surface)" stroke="#fffaf0" stroke-width=".95" stroke-opacity=".56"/>
      <g fill="none" stroke="var(--ink)">${ticks}</g>
      <g clip-path="url(#em-window)">
        <path d="${opening}" fill="url(#em-shade)"/>
        ${gear('great', 382, 648, largeTeeth)}
        ${gear('small', 465, 706, smallTeeth)}
        <path d="${opening}" fill="url(#em-recess)" stroke="#16100c" stroke-width="4" stroke-opacity=".11"/>
      </g>
      <path d="M328 582 C363 648 437 703 497 722" stroke="#fffcf6" stroke-opacity=".59" stroke-width="1.3" fill="none"/>
    </g>
    <g id="em-sitter" stroke-linejoin="round">
      <ellipse cx="853" cy="686" rx="28" ry="3.4" transform="rotate(-10 853 686)" fill="#1f1813" opacity=".18"/>
      <g id="em-far-foot">
        <path fill="#34302d" stroke="#746c63" stroke-width=".6" d="M914 710L924 707 Q930 720 940 723 Q946 729 924 724 Q920 724 919 721Z"/>
        <path fill="url(#em-legs)" stroke="#6c655c" stroke-width=".75" d="M899 671 Q910 664 914 671 L928 710L916 715L901 683Z"/>
        <path d="M925 711L913 676Q911 670 908 670" fill="none" stroke="#ccbca4" stroke-opacity=".38" stroke-width=".85"/>
      </g>
      <g id="em-near-foot">
        <path fill="#292622" stroke="#6a6258" stroke-width=".65" d="M902 714L911 713 C910 722 913 730 919 736 Q923 741 916 739 Q910 737 902 731 L903 726Z"/>
        <path fill="url(#em-legs)" d="M891 678 Q907 671 908 681 L913 720L900 722Z"/>
        <path d="M911 719L907 681Q906 676 900 677" fill="none" stroke="#b0a395" stroke-width=".9" opacity=".7"/>
      </g>
      <path fill="url(#em-legs)" d="M845 685 C847 653 877 667 888 665 Q919 664 914 674 C906 674 902 677 902 683 L887 684 Q877 685 845 685Z"/>
      <path d="M869 664Q907 665 912 669 M876 683Q898 677 904 677" stroke="#aa9c88" stroke-opacity=".5" stroke-width=".9" fill="none"/>
      <path id="em-tail" fill="url(#em-coat)"/>
      <path fill="url(#em-coat)" d="M865 616 Q877 618 876 641 Q868 659 870 666 L859 667 Q858 689 837 692 L823 684 Q845 661 852 630Z"/>
      <path d="M848 677Q855 650 860 647L873 660" fill="#0c0b0a" opacity=".31"/>
      <g id="em-head">
        <path d="M859 613L862 604L876 593Q881 596 880 604L883 607L880 608L880 613L877 613Q873 611 873 620Z" fill="var(--face)" stroke="var(--fg)" stroke-width="1.35" stroke-opacity=".78"/>
        <path d="M855 597L849 594 Q858 596 862 592L857 589 L863 591Q870 585 875 590L876 588L879 593L883 592L881 598 Q876 598 874 606 L872 603Q868 603 871 609 L865 612L861 609L861 606L855 606L858 603L852 601L857 600Z" fill="url(#em-coat)"/>
        <path d="M858 595Q866 587 874 590M880 596L881 595" fill="none" stroke="#af9f8d" opacity=".52" stroke-width=".75"/>
      </g>
      <path id="em-scarf-b" fill="var(--ash)"/>
      <path id="em-scarf-a" fill="var(--fg)"/>
      <path fill="var(--fg)" d="M858 614Q867 607 876 619 L875 625Q866 614 857 621 L851 622Z"/>
      <path d="M865 618L873 623L871 625L877 637L866 626Z" fill="#58514a"/>
      <path d="M865 627Q868 622 872 629L882 647L901 642L903 650Q878 663 875 653L863 635Z" fill="url(#em-legs)" stroke="#71695f" stroke-width=".75"/>
      <path d="M873 630L882 646L898 642M875 654Q879 657 890 654" stroke="#cebfa9" stroke-opacity=".43" fill="none" stroke-width=".65"/>
      <path d="M897 642L903 640L905 647L900 649Z" fill="#b7a792"/>
      <path id="em-rod" fill="var(--fg)"/>
      <path fill="var(--face)" stroke="var(--fg)" stroke-width="1.1" d="M899 642Q902 641 904 638 Q909 634 912 639L909 644L901 648Z"/>
    </g>
    <path id="em-line" fill="none" stroke="var(--fg)" stroke-width="1.05"/>
    <g id="em-star" data-hit="star" style="cursor:pointer">
      <circle r="76" fill="transparent" pointer-events="all"/>
      <g id="em-glint" pointer-events="none">
        <path fill="var(--fg)" d="M0 -36L6 -6L35 0L6 6L0 36L-6 6L-35 0L-6 -6Z"/>
        <path fill="var(--ash)" opacity=".44" d="M0 -36L6 -6L0 0L35 0L6 6L0 0V36L-6 6L0 0H-35L-6 -6L0 0Z"/>
      </g>
    </g>`

  function part(id: string) {
    const node = host.querySelector<SVGElement>('#em-' + id)
    if (!node) throw new Error(`Missing moon element: ${id}`)
    return node
  }

  const big = part('great')
  const small = part('small')
  const head = part('head')
  const foot = part('near-foot')
  const far = part('far-foot')
  const tail = part('tail')
  const scarfA = part('scarf-a')
  const scarfB = part('scarf-b')
  const rod = part('rod')
  const line = part('line')
  const star = part('star')
  const glint = part('glint')

  function frame(t: number, x = 0, y = 0, pulse = 99) {
    const lift = exp(-2.85 * pulse) * sin(5.7 * pulse)
    const sway = exp(-1.42 * pulse) * sin(5.2 * pulse)
    const breeze = sin(1.62 * t) + 0.32 * sin(2.7 * t)
    const swing = 8.5 * sin(0.88 * t) + 3.8 * sin(1.47 * t)
    const rotation = 2.6 * t + 4 * lift

    // The translated wrappers place each shaft at its local origin.
    rotate(big, mesh + rotation)
    rotate(small, mesh + 180 + 180 / smallTeeth - (rotation * largeTeeth) / smallTeeth)
    rotate(foot, swing + 5 * sway, 900, 678)
    rotate(far, 5 * sin(0.88 * t + 0.91) + 3 * sway, 909, 673)
    rotate(head, 2.3 * breeze + 3 * y - 7 * lift, 868, 615)

    const a = round(5 * cos(t * 1.92))
    const b = round(5.8 * sin(t * 1.92))
    const c = round(breeze * 3.2)
    const w = round(6 * sin(t * 1.92 - 1.2) + y * 3)
    tail.setAttribute(
      'd',
      `M860 619 C842 635 850 ${660 + c} 805 ${675 + c} Q820 ${680 + c} 821 ${684 + c} Q844 681 855 644Z`,
    )
    scarfB.setAttribute(
      'd',
      `M862 615 C831 ${633 + a} 822 ${597 + b} 774 ${604 + w} L780 ${610 + w} L778 ${614 + w} C818 ${602 + b} 828 ${638 + a} 863 618Z`,
    )
    scarfA.setAttribute(
      'd',
      `M861 616 C831 ${639 + c} 828 ${607 + a} 790 ${618 + b} Q777 ${622 + b} 764 ${618 + w} L772 ${625 + w}L769 ${629 + w} C819 ${626 + a} 794 ${617 + a} 824 ${627 + c} Q846 ${637 + c} 862 618Z`,
    )

    const tx = round(1174 + 5 * x + 1.7 * breeze - 21 * lift)
    const ty = round(481 + 4 * y + 1.8 * breeze - 49 * lift)
    const sx = round(1247 + 17 * x + 9.8 * sin(t * 0.84) + 4.5 * sin(t * 1.13) - 29 * sway)
    const sy = round(699 + 9 * y + 4 * sin(1.34 * t) + 2 * breeze - 53 * lift)
    rod.setAttribute(
      'd',
      `M880 675 L906 639 Q${1061 - 29 * lift} ${442 - 45 * lift + 3 * y} ${tx} ${ty} L${tx - 0.38} ${ty + 1} Q${1061 - 29 * lift} ${445 - 45 * lift + 3 * y} 909 642L884 674Z`,
    )
    line.setAttribute(
      'd',
      `M${tx - 0.19} ${ty + 0.47} C${tx + 55} ${ty + 19} ${sx - 9} ${sy - 109} ${sx} ${sy}`,
    )
    star.setAttribute(
      'transform',
      `translate(${sx} ${sy}) rotate(${round(3 * sin(0.84 * t) + 10 * sway)})`,
    )
    glint.setAttribute('transform', `scale(${round(1 + 0.034 * sin(1.7 * t) + 0.36 * lift)})`)
    return { x: sx, y: sy }
  }

  frame(0)
  return { frame }
}
