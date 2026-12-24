import type { FillEl } from '../types'
import { inPolygon, segDist, type Pt } from './geometry'

/** Diferencia de color que ya cuenta como borde. */
const TOLERANCE = 44

/** Distancia al borde más cercano, en tercios de píxel y con tope. */
function borderDistance(free: Uint8Array, w: number, h: number) {
  const d = new Uint8Array(w * h)
  for (let i = 0, y = 0; y < h; y++) {
    for (let x = 0; x < w; x++, i++) {
      if (!free[i]) continue
      let m = 250
      if (x) m = Math.min(m, d[i - 1] + 3)
      if (y) {
        m = Math.min(m, d[i - w] + 3)
        if (x) m = Math.min(m, d[i - w - 1] + 4)
        if (x < w - 1) m = Math.min(m, d[i - w + 1] + 4)
      }
      d[i] = m
    }
  }
  for (let i = w * h - 1, y = h - 1; y >= 0; y--) {
    for (let x = w - 1; x >= 0; x--, i--) {
      if (!d[i]) continue
      let m = d[i]
      if (x < w - 1) m = Math.min(m, d[i + 1] + 3)
      if (y < h - 1) {
        m = Math.min(m, d[i + w] + 3)
        if (x < w - 1) m = Math.min(m, d[i + w + 1] + 4)
        if (x) m = Math.min(m, d[i + w - 1] + 4)
      }
      d[i] = m
    }
  }
  return d
}

/** Marca con 1 lo que se alcanza desde el punto sin cruzar bordes. Devuelve el área. */
function flood(open: (i: number) => boolean, w: number, h: number, sx: number, sy: number, out: Uint8Array) {
  const stack = [sy * w + sx]
  let area = 0
  while (stack.length) {
    const s = stack.pop()!
    if (out[s] || !open(s)) continue
    const row = s - (s % w)
    let a = s
    let b = s
    while (a > row && !out[a - 1] && open(a - 1)) a--
    while (b < row + w - 1 && !out[b + 1] && open(b + 1)) b++
    let up = false
    let down = false
    for (let i = a; i <= b; i++) {
      out[i] = 1
      area++
      const u = i - w
      const v = i + w
      const canUp = u >= 0 && !out[u] && open(u)
      const canDown = v < w * h && !out[v] && open(v)
      if (canUp && !up) stack.push(u)
      if (canDown && !down) stack.push(v)
      up = canUp
      down = canDown
    }
  }
  return area
}

function dilate(m: Uint8Array, w: number, h: number, steps: number, free?: Uint8Array) {
  let edge: number[] = []
  const near = (i: number, f: (j: number) => void) => {
    const x = i % w
    if (x) f(i - 1)
    if (x < w - 1) f(i + 1)
    if (i >= w) f(i - w)
    if (i < w * (h - 1)) f(i + w)
  }
  for (let i = 0; i < m.length; i++) if (m[i]) near(i, (j) => { if (!m[j] && (!free || free[j])) edge.push(j) })
  for (let k = 0; k < steps && edge.length; k++) {
    const next: number[] = []
    for (const i of edge) {
      if (m[i]) continue
      m[i] = 1
      near(i, (j) => { if (!m[j] && (!free || free[j])) next.push(j) })
    }
    edge = next
  }
}

export interface Region { mask: Uint8Array; area: number; edge: boolean }

/**
 * Espacio que se pinta al tocar un punto. Si el contorno tiene un huequito de
 * hasta `gap` píxeles y la pintura se saldría por ahí, lo toma como cerrado.
 */
export function region(px: Uint8ClampedArray, w: number, h: number, x: number, y: number, gap: number, grow = 2): Region | null {
  const sx = Math.floor(x)
  const sy = Math.floor(y)
  if (sx < 0 || sy < 0 || sx >= w || sy >= h) return null
  const s = (sy * w + sx) * 4
  const [r, g, b] = [px[s], px[s + 1], px[s + 2]]
  const free = new Uint8Array(w * h)
  for (let i = 0, j = 0; i < free.length; i++, j += 4) {
    if (Math.abs(px[j] - r) <= TOLERANCE && Math.abs(px[j + 1] - g) <= TOLERANCE && Math.abs(px[j + 2] - b) <= TOLERANCE) free[i] = 1
  }
  let mask = new Uint8Array(w * h)
  let area = flood((i) => free[i] === 1, w, h, sx, sy, mask)
  if (gap > 0) {
    const d = borderDistance(free, w, h)
    const reach = Math.min(gap * 1.5, d[sy * w + sx] - 1)
    if (reach > 1) {
      const tight = new Uint8Array(w * h)
      flood((i) => d[i] > reach, w, h, sx, sy, tight)
      dilate(tight, w, h, Math.ceil(reach / 3) * 2, free)
      let n = 0
      for (let i = 0; i < tight.length; i++) n += tight[i]
      // Mucho más grande sin cerrar: se estaba saliendo.
      if (area > n * 1.7) {
        mask = tight
        area = n
      }
    }
  }
  let edge = false
  for (let i = 0; i < w && !edge; i++) edge = !!(mask[i] || mask[(h - 1) * w + i])
  for (let i = 0; i < h && !edge; i++) edge = !!(mask[i * w] || mask[i * w + w - 1])
  if (grow) dilate(mask, w, h, grow)
  return { mask, area, edge }
}

/** Contornos de una mancha, huecos incluidos, en listas planas x, y. */
export function outline(m: Uint8Array, w: number, h: number, minArea = 8): number[][] {
  const seen = new Uint8Array(w * h)
  const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && m[y * w + x] === 1
  const DX = [1, 0, -1, 0]
  const DY = [0, 1, 0, -1]
  // Píxeles delante a la izquierda y a la derecha de cada esquina, según hacia dónde se camina.
  const L = [[0, -1], [0, 0], [-1, 0], [-1, -1]]
  const R = [[0, 0], [-1, 0], [-1, -1], [0, -1]]
  const rings: number[][] = []
  for (let y0 = 0; y0 < h; y0++) {
    for (let x0 = 0; x0 < w; x0++) {
      if (seen[y0 * w + x0] || !inside(x0, y0) || inside(x0, y0 - 1)) continue
      const ring: number[] = []
      let x = x0
      let y = y0
      let d = 0
      let area = 0
      do {
        if (d === 0) seen[y * w + x] = 1
        const nx = x + DX[d]
        const ny = y + DY[d]
        area += x * ny - nx * y
        x = nx
        y = ny
        const right = inside(x + R[d][0], y + R[d][1])
        const left = inside(x + L[d][0], y + L[d][1])
        const turn = !right ? 1 : left ? 3 : 0
        if (turn) {
          ring.push(x, y)
          d = (d + turn) % 4
        }
      } while (x !== x0 || y !== y0 || d !== 0)
      if (Math.abs(area / 2) >= minArea) rings.push(simplifyRing(ring, 0.75))
    }
  }
  return rings
}

/** Quita los puntos que casi no cambian el contorno. */
export function simplifyRing(p: number[], tol: number): number[] {
  const n = p.length / 2
  if (n < 5) return p
  let far = 0
  let best = -1
  for (let i = 1; i < n; i++) {
    const d = Math.hypot(p[i * 2] - p[0], p[i * 2 + 1] - p[1])
    if (d > best) {
      best = d
      far = i
    }
  }
  const keep = new Uint8Array(n)
  keep[0] = keep[far] = 1
  const stack: [number, number][] = [[0, far], [far, n]]
  while (stack.length) {
    const [a, b] = stack.pop()!
    const bx = p[(b % n) * 2]
    const by = p[(b % n) * 2 + 1]
    let m = tol
    let k = -1
    for (let i = a + 1; i < b; i++) {
      const d = segDist(p[i * 2], p[i * 2 + 1], p[a * 2], p[a * 2 + 1], bx, by)
      if (d > m) {
        m = d
        k = i
      }
    }
    if (k > 0) {
      keep[k] = 1
      stack.push([a, k], [k, b])
    }
  }
  const out: number[] = []
  for (let i = 0; i < n; i++) if (keep[i]) out.push(p[i * 2], p[i * 2 + 1])
  return out
}

export const toPage = (rings: number[][], scale: number, x0: number, y0: number) =>
  rings.map((r) => r.map((v, i) => Math.round((v / scale + (i % 2 ? y0 : x0)) * 10) / 10))

const pts = (ring: number[]): Pt[] => {
  const out: Pt[] = []
  for (let i = 0; i < ring.length; i += 2) out.push([ring[i], ring[i + 1]])
  return out
}

export const inFill = (f: Pick<FillEl, 'p'>, x: number, y: number) => f.p.reduce((n, r) => (inPolygon(x, y, pts(r)) ? !n : n), false)

export function nearFill(f: FillEl, ax: number, ay: number, bx: number, by: number, tol: number) {
  if (inFill(f, bx, by)) return true
  for (const r of f.p) {
    for (let i = 0; i < r.length; i += 2) if (segDist(r[i], r[i + 1], ax, ay, bx, by) <= tol) return true
  }
  return false
}
