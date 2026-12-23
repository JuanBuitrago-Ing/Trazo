import type { Stroke } from '../types'
import { bounds, transform } from './geometry'

interface Line { strokes: Stroke[]; n: number; sx: number; sy: number; sxx: number; sxy: number; x1: number }

const median = (l: number[]) => {
  const s = [...l].sort((a, b) => a - b)
  return s[s.length >> 1]
}

const MAX_TILT = Math.PI / 6

/** Separa los renglones por el orden en que se escribieron: volver a la izquierda y bajar abre uno nuevo. */
export function toLines(strokes: Stroke[]): Stroke[][] {
  const h = median(strokes.map((s) => bounds(s).y1 - bounds(s).y0)) || 20
  const lines: Line[] = []
  for (const s of strokes) {
    const b = bounds(s)
    const cx = (b.x0 + b.x1) / 2
    const cy = (b.y0 + b.y1) / 2
    let line = lines[lines.length - 1]
    if (line) {
      const back = line.x1 - b.x0 > h * 2
      const below = cy - at(line, cx) > h * 0.75
      if (back && below) line = undefined as unknown as Line
    }
    if (!line) lines.push((line = { strokes: [], n: 0, sx: 0, sy: 0, sxx: 0, sxy: 0, x1: -Infinity }))
    line.strokes.push(s)
    line.x1 = Math.max(line.x1, b.x1)
    for (let i = 0; i < s.p.length; i += 3) {
      const x = s.p[i]
      const y = s.p[i + 1]
      line.n++
      line.sx += x
      line.sy += y
      line.sxx += x * x
      line.sxy += x * y
    }
  }
  return lines.map((l) => l.strokes)

  /** Altura del renglón en `x`. Con poco escrito aún no se confía en la inclinación. */
  function at(l: Line, x: number) {
    const my = l.sy / l.n
    const mx = l.sx / l.n
    const vx = l.sxx / l.n - mx * mx
    if (Math.sqrt(vx) < h * 1.5) return my
    return my + ((l.sxy / l.n - mx * my) / vx) * (x - mx)
  }
}

function tilt(line: Stroke[]) {
  let n = 0, sx = 0, sy = 0
  for (const s of line) for (let i = 0; i < s.p.length; i += 3) {
    n++
    sx += s.p[i]
    sy += s.p[i + 1]
  }
  const mx = sx / n
  const my = sy / n
  let vx = 0, vxy = 0, vy = 0
  for (const s of line) for (let i = 0; i < s.p.length; i += 3) {
    vx += (s.p[i] - mx) ** 2
    vy += (s.p[i + 1] - my) ** 2
    vxy += (s.p[i] - mx) * (s.p[i + 1] - my)
  }
  // Una letra suelta o un palito no dicen hacia dónde va el renglón.
  if (vx < vy * 3) return null
  return Math.atan2(vxy, vx)
}

/** Deja los renglones horizontales, alineados a la izquierda y con espacio parejo. */
export function straighten(strokes: Stroke[]): Stroke[] {
  const lines = toLines(strokes)
  const tilts = lines.map(tilt)
  const known = tilts.filter((t): t is number => t !== null)
  const usual = known.length ? median(known) : 0
  const flat = lines.map((line, i) => {
    const r = -Math.max(-MAX_TILT, Math.min(MAX_TILT, tilts[i] ?? usual))
    const x0 = Math.min(...line.map((s) => bounds(s).x0))
    const first = line.reduce((a, s) => (bounds(s).x0 < bounds(a).x0 ? s : a))
    const oy = (bounds(first).y0 + bounds(first).y1) / 2
    const out = line.map((s) => transform(s, { ox: x0, oy, s: 1, r, dx: 0, dy: 0 }) as Stroke)
    const ys = out.flatMap((s) => s.p.filter((_, k) => k % 3 === 1))
    return { out, y: ys.reduce((a, b) => a + b, 0) / ys.length, x: Math.min(...out.map((s) => bounds(s).x0)) }
  })
  const h = median(strokes.map((s) => bounds(s).y1 - bounds(s).y0)) || 20
  const left = Math.min(...flat.map((l) => l.x))
  const gaps = flat.slice(1).map((l, i) => l.y - flat[i].y)
  const pitch = gaps.length ? median(gaps) : 0
  let y = flat[0].y
  return flat.flatMap((l, i) => {
    // Un espacio claramente mayor es un párrafo aparte y se respeta.
    if (i) y += gaps[i - 1] > pitch * 1.6 || gaps[i - 1] < pitch * 0.4 ? gaps[i - 1] : pitch
    const dx = l.x - left < h * 2.5 ? left - l.x : 0
    return l.out.map((s) => transform(s, { ox: 0, oy: 0, s: 1, r: 0, dx, dy: y - l.y }) as Stroke)
  })
}
