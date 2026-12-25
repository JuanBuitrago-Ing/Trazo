import type { El, Stroke } from '../types'
import { recognize, round, segDist, simplify, type Pt } from './geometry'

/** Por debajo de esto suele ser letra o un detalle: se deja tal cual. */
const SMALL = 60

const length = (p: Pt[]) => p.reduce((n, q, i) => (i ? n + Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0), 0)

/** Puntos sobre lados rectos. Las esquinas llevan varios puntos juntos para que no se redondeen. */
export function straight(corners: Pt[], step = 12): number[] {
  const out: number[] = []
  corners.forEach(([x, y], i) => {
    for (let k = 0; k < 3; k++) out.push(round(x), round(y), 0.5)
    const next = corners[i + 1]
    if (!next) return
    const n = Math.ceil(Math.hypot(next[0] - x, next[1] - y) / step)
    for (let k = 1; k < n; k++) out.push(round(x + ((next[0] - x) * k) / n), round(y + ((next[1] - y) * k) / n), 0.5)
  })
  return out
}

/** Una estrella dibujada a mano, con todas sus puntas iguales. */
function star(c: Pt[]): Pt[] | null {
  const n = c.length
  if (n < 8 || n > 16 || n % 2) return null
  const ox = c.reduce((s, p) => s + p[0], 0) / n
  const oy = c.reduce((s, p) => s + p[1], 0) / n
  const r = c.map(([x, y]) => Math.hypot(x - ox, y - oy))
  const mean = (k: number) => r.filter((_, i) => i % 2 === k).reduce((s, v) => s + v, 0) / (n / 2)
  const [a, b] = [mean(0), mean(1)]
  if (Math.min(a, b) > Math.max(a, b) * 0.75) return null
  if (r.some((v, i) => Math.abs(v - (i % 2 ? b : a)) > Math.max(a, b) * 0.3)) return null
  const turn = Math.sign(c.reduce((s, [x, y], i) => s + x * c[(i + 1) % n][1] - c[(i + 1) % n][0] * y, 0))
  // El giro que mejor sirve para todas las puntas a la vez.
  let [sin, cos] = [0, 0]
  c.forEach(([x, y], i) => {
    const d = Math.atan2(y - oy, x - ox) - (turn * i * Math.PI * 2) / n
    sin += Math.sin(d)
    cos += Math.cos(d)
  })
  const base = Math.atan2(sin, cos)
  return c.map((_, i) => {
    const t = base + (turn * i * Math.PI * 2) / n
    return [ox + Math.cos(t) * (i % 2 ? b : a), oy + Math.sin(t) * (i % 2 ? b : a)]
  })
}

/** Esquinas de una figura cerrada de lados rectos: estrella, rombo, casa… */
export function polygon(pts: Pt[], size: number): Pt[] | null {
  const len = length(pts)
  const [a, b] = [pts[0], pts[pts.length - 1]]
  if (Math.hypot(b[0] - a[0], b[1] - a[1]) > len * 0.08) return null
  // Se empieza en el punto más lejano del centro, que siempre es una esquina.
  const ox = pts.reduce((s, p) => s + p[0], 0) / pts.length
  const oy = pts.reduce((s, p) => s + p[1], 0) / pts.length
  let far = 0
  pts.forEach((p, i) => Math.hypot(p[0] - ox, p[1] - oy) > Math.hypot(pts[far][0] - ox, pts[far][1] - oy) && (far = i))
  const ring = [...pts.slice(far), ...pts.slice(0, far), pts[far]]
  const c = simplify(ring, size * 0.045).slice(0, -1)
  if (c.length < 4 || c.length > 16) return null
  // Los lados tienen que ser rectos de verdad: una nube o un corazón no pasan.
  let sum = 0
  for (const p of ring) sum += Math.min(...c.map((q, i) => segDist(...p, ...q, ...c[(i + 1) % c.length])))
  if (sum / ring.length > size * 0.011) return null
  return star(c) ?? c
}

/** Quita el temblor de la mano sin mover los extremos. */
export function smooth(p: number[], closed: boolean): number[] {
  const n = p.length / 3
  const at = [0]
  for (let i = 1; i < n; i++) at.push(at[i - 1] + Math.hypot(p[i * 3] - p[i * 3 - 3], p[i * 3 + 1] - p[i * 3 - 2]))
  const len = at[n - 1]
  const sigma = Math.min(12, len * 0.018)
  const out = p.slice()
  for (let i = 0; i < n; i++) {
    // Cerca de los extremos se promedia menos, para que no se encojan.
    const reach = closed ? sigma * 2.5 : Math.min(sigma * 2.5, at[i], len - at[i])
    let [x, y, w] = [0, 0, 0]
    const add = (k: number, d: number) => {
      const g = Math.exp(-(d * d) / (2 * sigma * sigma))
      x += p[k * 3] * g
      y += p[k * 3 + 1] * g
      w += g
    }
    for (let k = i; k >= 0 && at[i] - at[k] <= reach; k--) add(k, at[i] - at[k])
    for (let k = i + 1; k < n && at[k] - at[i] <= reach; k++) add(k, at[k] - at[i])
    if (closed) {
      for (let k = n - 1; k > i && at[i] + len - at[k] <= reach; k--) add(k, at[i] + len - at[k])
      for (let k = 0; k < i && at[k] + len - at[i] <= reach; k++) add(k, at[k] + len - at[i])
    }
    out[i * 3] = round(x / w)
    out[i * 3 + 1] = round(y / w)
  }
  return out
}

/** Lo mismo que se dibujó, corregido: figura perfecta, o línea sin temblor y bien cerrada. */
export function tidy(s: Stroke): El | null {
  const pts: Pt[] = []
  for (let i = 0; i < s.p.length; i += 3) pts.push([s.p[i], s.p[i + 1]])
  if (pts.length < 6) return null
  const xs = pts.map((p) => p[0])
  const ys = pts.map((p) => p[1])
  const size = Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys))
  if (size < SMALL) return null
  const solid = s.tool !== 'resaltador' && s.tool !== 'acuarela'
  const f = recognize(s.p)
  if (f?.kind === 'linea') return { ...s, p: straight([[f.cx - f.w / 2, f.cy - f.h / 2], [f.cx + f.w / 2, f.cy + f.h / 2]]) }
  if (f && solid) return { ...f, t: 'forma', id: s.id, l: s.l, rec: s.rec, at: s.at, c: s.c, sw: s.w, fill: false }
  const c = polygon(pts, size)
  if (c) return { ...s, p: straight([...c, c[0]]) }
  const [a, b] = [pts[0], pts[pts.length - 1]]
  const gap = Math.hypot(b[0] - a[0], b[1] - a[1])
  // Un huequito al final se cierra: así el balde puede llenarla.
  const closed = gap < length(pts) * 0.05 && gap < 40 && length(pts) > 180
  const p = smooth(s.p, closed)
  return { ...s, p: closed ? [...p, p[0], p[1], p[2]] : p }
}
