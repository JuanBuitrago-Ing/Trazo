import type { El, Stroke } from '../types'
import { round, shapeOutline, transform, type Pt, type Rect } from './geometry'

/** Cuánto se corre cada punto de la hoja. Es el mismo para líneas y rellenos: el color no se sale. */
export type Field = (x: number, y: number) => Pt

const STEP = 7
const TAU = Math.PI * 2
const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n))
const tri = (t: number) => 4 * Math.abs(t - Math.floor(t + 0.5)) - 1

/** Líneas vivas: el mismo dibujo, como si se hubiera calcado a mano otra vez. */
export const boil = (size: number, v: number): Field => {
  const a = clamp(size * 0.012, 1.8, 5)
  const [p, q] = [v * 2.4, v * 4.1]
  return (x, y) => [
    a * (0.6 * Math.sin(y / 31 + p) + 0.4 * Math.sin((x + y) / 17 + q)),
    a * (0.6 * Math.sin(x / 29 + q + 1.7) + 0.4 * Math.sin((x - y) / 19 + p + 0.6)),
  ]
}
/** Una ola que recorre el dibujo. `t` va de 0 a 1 y vuelve a empezar. */
export const ripple = (size: number, t: number): Field => {
  const a = clamp(size * 0.04, 4, 16)
  const l = clamp(size * 0.5, 60, 260)
  return (x, y) => [a * 0.5 * Math.sin(TAU * (y / l - t)), a * Math.sin(TAU * (x / l - t))]
}
export const zigzag = (size: number, odd: boolean): Field => {
  const a = clamp(size * 0.02, 3, 9)
  const l = clamp(size * 0.13, 24, 60)
  const k = odd ? 0.5 : 0
  return (x, y) => [a * tri(y / l + k), a * tri(x / l + k)]
}

/** Lista plana con puntos seguidos: `n` valores por punto. */
function dense(p: number[], n: number, closed = false): number[] {
  const out: number[] = p.slice(0, n)
  const count = p.length / n
  for (let i = 1; i < count + (closed ? 1 : 0); i++) {
    const [a, b] = [(i - 1) * n, (i % count) * n]
    const m = Math.max(1, Math.ceil(Math.hypot(p[b] - p[a], p[b + 1] - p[a + 1]) / STEP))
    for (let k = 1; k <= m; k++) for (let j = 0; j < n; j++) out.push(p[a + j] + ((p[b + j] - p[a + j]) * k) / m)
  }
  return out
}
const push = (p: number[], n: number, f: Field) => {
  for (let i = 0; i < p.length; i += n) {
    const [dx, dy] = f(p[i], p[i + 1])
    p[i] = round(p[i] + dx)
    p[i + 1] = round(p[i + 1] + dy)
  }
  return p
}

/** El color con el que se ve un relleno suave sobre papel blanco. */
const pale = (c: string) => '#' + [1, 3, 5].map((i) => Math.round(255 - (255 - parseInt(c.slice(i, i + 2), 16)) * 0.22).toString(16).padStart(2, '0')).join('')

/** Deforma un elemento. Las figuras se vuelven trazos, porque dejan de ser perfectas. */
export function warp(e: El, f: Field, bend?: { a: number; l: number; t: number; zig?: boolean }): El[] {
  if (e.t === 'trazo') return [{ ...e, p: push(dense(e.p, 3), 3, f) }]
  if (e.t === 'relleno') return [{ ...e, p: e.p.map((r) => push(dense(r, 2, true), 2, f)) }]
  if (e.t === 'forma') {
    let o = shapeOutline(e, e.kind)
    if (e.kind === 'flecha') {
      const [a, b] = o
      const dir = Math.atan2(b[1] - a[1], b[0] - a[0])
      const k = Math.min(Math.hypot(e.w, e.h) * 0.4, 14 + e.sw * 3)
      const wing = (s: number): Pt => [b[0] - k * Math.cos(dir + s), b[1] - k * Math.sin(dir + s)]
      o = [a, b, wing(0.5), b, wing(-0.5)]
    }
    const line: Stroke = { t: 'trazo', id: e.id, l: e.l, tool: 'boligrafo', c: e.c, w: e.sw, p: push(dense(o.flatMap(([x, y]) => [x, y, 0.5]), 3), 3, f) }
    const inside: El[] = e.fill && e.kind !== 'linea' && e.kind !== 'flecha'
      ? [{ t: 'relleno', id: `${e.id}~r`, l: e.l, c: pale(e.c), p: [push(dense(o.flat(), 2), 2, f)] }] : []
    return [...inside, line]
  }
  const [dx, dy] = f(e.cx, e.cy)
  const [ex, ey] = f(e.cx + e.w / 2, e.cy)
  const moved = transform(e, { ox: e.cx, oy: e.cy, s: 1, r: clamp((ey - dy) / Math.max(60, e.w / 2 + ex - dx), -0.05, 0.05), dx, dy })
  return [moved.t === 'imagen' && bend ? { ...moved, bend } : moved]
}

/** Gelatina: se aplasta y se estira sin despegarse del piso. */
export function squash(e: El, b: Rect, k: number): El {
  const cx = (b.x0 + b.x1) / 2
  const at: Field = (x, y) => [(x - cx) * k, (b.y1 - y) * k]
  if (e.t === 'trazo') return { ...e, p: push(e.p.slice(), 3, at) }
  if (e.t === 'relleno') return { ...e, p: e.p.map((r) => push(r.slice(), 2, at)) }
  const [dx, dy] = at(e.cx, e.cy)
  return { ...e, cx: e.cx + dx, cy: e.cy + dy, w: e.w * (1 + k), h: e.h * (1 - k) }
}
