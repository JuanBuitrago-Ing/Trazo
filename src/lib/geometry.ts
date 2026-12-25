import type { Box, El, ShapeKind, Stroke } from '../types'
import { inFill, nearFill } from './fill'

export interface Rect { x0: number; y0: number; x1: number; y1: number }
export type Pt = [number, number]

export function segDist(px: number, py: number, ax: number, ay: number, bx: number, by: number) {
  const dx = bx - ax
  const dy = by - ay
  const l2 = dx * dx + dy * dy
  const t = l2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2)) : 0
  return Math.hypot(px - ax - t * dx, py - ay - t * dy)
}

export function boxCorners(b: Box): Pt[] {
  const cos = Math.cos(b.r)
  const sin = Math.sin(b.r)
  return ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as Pt[]).map(([sx, sy]) => {
    const x = (sx * b.w) / 2
    const y = (sy * b.h) / 2
    return [b.cx + x * cos - y * sin, b.cy + x * sin + y * cos]
  })
}

const boundsCache = new WeakMap<El, Rect>()

export function bounds(el: El): Rect {
  const hit = boundsCache.get(el)
  if (hit) return hit
  const r: Rect = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity }
  const add = (x: number, y: number) => {
    if (x < r.x0) r.x0 = x
    if (y < r.y0) r.y0 = y
    if (x > r.x1) r.x1 = x
    if (y > r.y1) r.y1 = y
  }
  let pad = 0
  if (el.t === 'trazo') {
    for (let i = 0; i < el.p.length; i += 3) add(el.p[i], el.p[i + 1])
    pad = el.w
  } else if (el.t === 'relleno') {
    for (const r of el.p) for (let i = 0; i < r.length; i += 2) add(r[i], r[i + 1])
  } else {
    for (const [x, y] of boxCorners(el)) add(x, y)
    if (el.t === 'forma') pad = el.sw * (el.kind === 'flecha' ? 3 : 1)
  }
  r.x0 -= pad
  r.y0 -= pad
  r.x1 += pad
  r.y1 += pad
  boundsCache.set(el, r)
  return r
}

export function unionBounds(els: El[]): Rect | null {
  if (!els.length) return null
  const u: Rect = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity }
  for (const el of els) {
    const b = bounds(el)
    u.x0 = Math.min(u.x0, b.x0)
    u.y0 = Math.min(u.y0, b.y0)
    u.x1 = Math.max(u.x1, b.x1)
    u.y1 = Math.max(u.y1, b.y1)
  }
  return u
}

/** Gira `r`, escala `s` alrededor de (ox, oy) y luego desplaza (dx, dy). */
export interface Move { ox: number; oy: number; s: number; r: number; dx: number; dy: number }

export function transform(el: El, m: Move): El {
  const cos = Math.cos(m.r) * m.s
  const sin = Math.sin(m.r) * m.s
  const fx = (x: number, y: number) => m.ox + m.dx + (x - m.ox) * cos - (y - m.oy) * sin
  const fy = (x: number, y: number) => m.oy + m.dy + (x - m.ox) * sin + (y - m.oy) * cos
  if (el.t === 'trazo') {
    const p = new Array<number>(el.p.length)
    for (let i = 0; i < p.length; i += 3) {
      p[i] = round(fx(el.p[i], el.p[i + 1]))
      p[i + 1] = round(fy(el.p[i], el.p[i + 1]))
      p[i + 2] = el.p[i + 2]
    }
    return { ...el, p, w: el.w * m.s }
  }
  if (el.t === 'relleno') {
    return { ...el, p: el.p.map((r) => r.map((v, i) => round(i % 2 ? fy(r[i - 1], v) : fx(v, r[i + 1])))) }
  }
  const box = {
    cx: fx(el.cx, el.cy),
    cy: fy(el.cx, el.cy),
    w: el.w * m.s,
    h: el.h * m.s,
    r: el.r + m.r,
  }
  if (el.t === 'texto') return { ...el, ...box, size: el.size * m.s }
  if (el.t === 'forma') return { ...el, ...box, sw: el.sw * m.s }
  return { ...el, ...box }
}

export const round = (n: number) => Math.round(n * 100) / 100

/** Puntos del contorno de una figura, ya girados. Sirven para tocarla, borrarla y encerrarla. */
export function shapeOutline(b: Box, kind: ShapeKind): Pt[] {
  const cos = Math.cos(b.r)
  const sin = Math.sin(b.r)
  const at = (u: number, v: number): Pt => {
    const x = (u * b.w) / 2
    const y = (v * b.h) / 2
    return [b.cx + x * cos - y * sin, b.cy + x * sin + y * cos]
  }
  if (kind === 'linea' || kind === 'flecha') return [at(-1, -1), at(1, 1)]
  if (kind === 'triangulo') return [at(0, -1), at(1, 1), at(-1, 1), at(0, -1)]
  if (kind === 'rect') return [at(-1, -1), at(1, -1), at(1, 1), at(-1, 1), at(-1, -1)]
  const pts: Pt[] = []
  for (let i = 0; i <= 36; i++) {
    const a = (i / 36) * Math.PI * 2
    pts.push(at(Math.cos(a), Math.sin(a)))
  }
  return pts
}

export function inPolygon(x: number, y: number, poly: Pt[]) {
  let inside = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i]
    const [xj, yj] = poly[j]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside
  }
  return inside
}

/** Un elemento queda dentro del lazo cuando más de la mitad de sus puntos lo está. */
export function inLasso(el: El, poly: Pt[]) {
  let n = 0
  let hit = 0
  const test = (x: number, y: number) => {
    n++
    if (inPolygon(x, y, poly)) hit++
  }
  if (el.t === 'trazo') {
    for (let i = 0; i < el.p.length; i += 3) test(el.p[i], el.p[i + 1])
  } else if (el.t === 'relleno') {
    for (let i = 0; i < el.p[0].length; i += 2) test(el.p[0][i], el.p[0][i + 1])
  } else if (el.t === 'forma') {
    for (const [x, y] of shapeOutline(el, el.kind)) test(x, y)
  } else {
    for (const [x, y] of boxCorners(el)) test(x, y)
    test(el.cx, el.cy)
  }
  return n > 0 && hit / n > 0.5
}

function inBox(b: Box, x: number, y: number) {
  const dx = x - b.cx
  const dy = y - b.cy
  const u = dx * Math.cos(b.r) + dy * Math.sin(b.r)
  const v = -dx * Math.sin(b.r) + dy * Math.cos(b.r)
  return Math.abs(u) <= Math.abs(b.w) / 2 && Math.abs(v) <= Math.abs(b.h) / 2
}

export function hitTest(el: El, x: number, y: number, tol: number) {
  const b = bounds(el)
  if (x < b.x0 - tol || x > b.x1 + tol || y < b.y0 - tol || y > b.y1 + tol) return false
  if (el.t === 'trazo') return strokeNear(el, x, y, x, y, tol)
  if (el.t === 'relleno') return inFill(el, x, y)
  if (el.t === 'forma') return (el.fill && inBox(el, x, y)) || outlineNear(el, el.kind, x, y, x, y, tol + el.sw / 2)
  return inBox(el, x, y)
}

function segSeg(a: Pt, b: Pt, c: Pt, d: Pt) {
  const o = (p: Pt, q: Pt, r: Pt) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]))
  if (o(a, b, c) !== o(a, b, d) && o(c, d, a) !== o(c, d, b)) return 0
  return Math.min(
    segDist(...a, ...c, ...d), segDist(...b, ...c, ...d),
    segDist(...c, ...a, ...b), segDist(...d, ...a, ...b),
  )
}

function outlineNear(b: Box, kind: ShapeKind, ax: number, ay: number, bx: number, by: number, tol: number) {
  const o = shapeOutline(b, kind)
  for (let i = 1; i < o.length; i++) if (segSeg(o[i - 1], o[i], [ax, ay], [bx, by]) <= tol) return true
  return false
}

function strokeNear(s: Stroke, ax: number, ay: number, bx: number, by: number, tol: number) {
  const reach = tol + s.w / 2
  const p = s.p
  if (p.length === 3) return segDist(p[0], p[1], ax, ay, bx, by) <= reach
  for (let i = 3; i < p.length; i += 3) {
    if (segSeg([p[i - 3], p[i - 2]], [p[i], p[i + 1]], [ax, ay], [bx, by]) <= reach) return true
  }
  return false
}

/**
 * Pasa la goma por el segmento a→b. En modo preciso corta los trazos; en modo
 * trazo los quita enteros. Textos e imágenes no se borran con la goma.
 * Devuelve la misma lista si no tocó nada.
 */
export function erase(els: El[], ax: number, ay: number, bx: number, by: number, radius: number, whole: boolean): El[] {
  let changed = false
  const out: El[] = []
  const x0 = Math.min(ax, bx) - radius
  const x1 = Math.max(ax, bx) + radius
  const y0 = Math.min(ay, by) - radius
  const y1 = Math.max(ay, by) + radius
  for (const el of els) {
    const b = bounds(el)
    if (el.t === 'texto' || el.t === 'imagen' || b.x1 < x0 || b.x0 > x1 || b.y1 < y0 || b.y0 > y1) {
      out.push(el)
      continue
    }
    if (el.t === 'relleno') {
      if (!nearFill(el, ax, ay, bx, by, radius)) {
        out.push(el)
        continue
      }
      changed = true
      if (!whole) {
        const cuts = [...(el.cuts ?? [])]
        const k = cuts.findIndex((c) => c.r === radius && c.p[c.p.length - 2] === ax && c.p[c.p.length - 1] === ay)
        if (k < 0) cuts.push({ r: radius, p: [ax, ay, bx, by] })
        else cuts[k] = { r: radius, p: [...cuts[k].p, bx, by] }
        out.push({ ...el, cuts })
      }
      continue
    }
    if (el.t === 'forma') {
      if (outlineNear(el, el.kind, ax, ay, bx, by, radius + el.sw / 2)) changed = true
      else out.push(el)
      continue
    }
    if (!strokeNear(el, ax, ay, bx, by, radius)) {
      out.push(el)
      continue
    }
    changed = true
    if (!whole) out.push(...cut(el, ax, ay, bx, by, radius))
  }
  return changed ? out : els
}

/** El comienzo del id es la hora en que se dibujó: el pedazo la conserva para el video. */
const piece = (id: string) => id.slice(0, 8) + Math.random().toString(36).slice(2, 10)

function cut(s: Stroke, ax: number, ay: number, bx: number, by: number, radius: number): Stroke[] {
  const step = Math.max(1, radius / 3)
  const parts: Stroke[] = []
  let run: number[] = []
  const flush = () => {
    if (run.length >= 6) parts.push({ ...s, id: piece(s.id), p: run })
    run = []
  }
  const reach = radius + s.w * 0.25
  const visit = (x: number, y: number, pr: number) => {
    if (segDist(x, y, ax, ay, bx, by) <= reach) flush()
    else run.push(round(x), round(y), pr)
  }
  const p = s.p
  visit(p[0], p[1], p[2])
  for (let i = 3; i < p.length; i += 3) {
    const n = Math.ceil(Math.hypot(p[i] - p[i - 3], p[i + 1] - p[i - 2]) / step)
    // Solo se agregan puntos intermedios donde la goma pasa cerca.
    const edge = segSeg([p[i - 3], p[i - 2]], [p[i], p[i + 1]], [ax, ay], [bx, by]) <= reach + step
    if (edge) {
      for (let k = 1; k < n; k++) {
        const t = k / n
        visit(
          p[i - 3] + (p[i] - p[i - 3]) * t,
          p[i - 2] + (p[i + 1] - p[i - 2]) * t,
          round(p[i - 1] + (p[i + 2] - p[i - 1]) * t),
        )
      }
    }
    visit(p[i], p[i + 1], p[i + 2])
  }
  flush()
  return parts
}

export interface Recognized extends Box { kind: ShapeKind }

export function simplify(pts: Pt[], eps: number): Pt[] {
  if (pts.length < 3) return pts
  let idx = 0
  let max = 0
  const a = pts[0]
  const b = pts[pts.length - 1]
  for (let i = 1; i < pts.length - 1; i++) {
    const d = segDist(...pts[i], ...a, ...b)
    if (d > max) {
      max = d
      idx = i
    }
  }
  if (max <= eps) return [a, b]
  return [...simplify(pts.slice(0, idx + 1), eps).slice(0, -1), ...simplify(pts.slice(idx), eps)]
}

/** Reconoce una línea, un óvalo, un rectángulo o un triángulo hecho a mano. */
export function recognize(flat: number[]): Recognized | null {
  const pts: Pt[] = []
  for (let i = 0; i < flat.length; i += 3) pts.push([flat[i], flat[i + 1]])
  if (pts.length < 4) return null
  let len = 0
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  pts.forEach(([x, y], i) => {
    if (i) len += Math.hypot(x - pts[i - 1][0], y - pts[i - 1][1])
    x0 = Math.min(x0, x)
    x1 = Math.max(x1, x)
    y0 = Math.min(y0, y)
    y1 = Math.max(y1, y)
  })
  const w = x1 - x0
  const h = y1 - y0
  const diag = Math.hypot(w, h)
  if (diag < 30) return null
  const a = pts[0]
  const b = pts[pts.length - 1]
  const gap = Math.hypot(b[0] - a[0], b[1] - a[1])
  if (gap / len > 0.9) {
    const dev = Math.max(...pts.map((p) => segDist(...p, ...a, ...b)))
    if (dev < gap * 0.09) {
      return { kind: 'linea', cx: (a[0] + b[0]) / 2, cy: (a[1] + b[1]) / 2, w: b[0] - a[0], h: b[1] - a[1], r: 0 }
    }
  }
  if (gap / len > 0.16 || w < 20 || h < 20) return null
  const box = { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, w, h, r: 0 }
  // El área llena de la caja separa bien las tres figuras: 0.5, 0.785 y 1.
  let area = 0
  pts.forEach(([x, y], i) => {
    const [nx, ny] = pts[(i + 1) % pts.length]
    area += x * ny - nx * y
  })
  const ratio = Math.abs(area / 2) / (w * h)
  const err = (kind: ShapeKind) => {
    const o = shapeOutline(box, kind)
    let sum = 0
    for (const p of pts) {
      let d = Infinity
      for (let i = 1; i < o.length; i++) d = Math.min(d, segDist(...p, ...o[i - 1], ...o[i]))
      sum += d
    }
    return sum / pts.length / diag
  }
  if (ratio > 0.4 && ratio < 0.64 && err('triangulo') < 0.06) return { kind: 'triangulo', ...box }
  if (ratio < 0.6) return null
  // Un rombo o un cuadro girado no es ninguna de estas: se deja como está.
  const corners = simplify([...pts, a], diag * 0.07).length - 1
  const eR = err('rect')
  const eE = err('elipse')
  if (Math.min(eR, eE) > 0.05) return null
  const isRect = corners <= 5 && ratio > 0.86 ? true : eR < eE
  // Casi cuadrado o casi redondo: se iguala.
  if (Math.abs(w - h) / Math.max(w, h) < 0.12) box.w = box.h = (w + h) / 2
  return { kind: isRect ? 'rect' : 'elipse', ...box }
}
