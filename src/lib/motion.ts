import type { El, Page } from '../types'
import { BASE, layersOf } from './layers'
import { transform, unionBounds, type Move, type Pt, type Rect } from './geometry'
import { STICKERS } from './stickers'

/** Movimientos listos: la persona escoge uno y los cuadros se hacen solos. */
export type Motion = 'saltar' | 'girar' | 'latir' | 'mecer' | 'temblar' | 'volar' | 'camino'

export const MOTIONS: Record<Motion, { name: string; hint: string; frames: number }> = {
  saltar: { name: 'Saltar', hint: 'Rebota en su puesto', frames: 12 },
  volar: { name: 'Pasear', hint: 'Cruza la hoja y vuelve a entrar', frames: 24 },
  camino: { name: 'Seguir un camino', hint: 'Tú dibujas por dónde va', frames: 24 },
  girar: { name: 'Girar', hint: 'Da una vuelta completa', frames: 12 },
  latir: { name: 'Latir', hint: 'Crece y se encoge', frames: 12 },
  mecer: { name: 'Mecerse', hint: 'Como una mata con el viento', frames: 12 },
  temblar: { name: 'Temblar', hint: 'Se sacude de frío o de susto', frames: 12 },
}

export const MAX_FRAMES = 150

/** Puntos a la misma distancia sobre un trazo `x, y, presión…`: así el paso es parejo. */
export function along(p: number[], n: number): Pt[] {
  const pts: Pt[] = []
  for (let i = 0; i < p.length; i += 3) pts.push([p[i], p[i + 1]])
  const at = [0]
  for (let i = 1; i < pts.length; i++) at.push(at[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]))
  const total = at[at.length - 1]
  let k = 1
  return Array.from({ length: n }, (_, i) => {
    const d = (total * i) / Math.max(1, n - 1)
    while (k < pts.length - 1 && at[k] < d) k++
    const [a, b] = [pts[k - 1], pts[Math.min(k, pts.length - 1)]]
    const f = Math.min(1, (d - at[k - 1]) / (at[Math.min(k, pts.length - 1)] - at[k - 1] || 1))
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]
  })
}

/** Dónde está la figura en el cuadro `i` de una vuelta de `n`. */
export function pose(m: Motion, i: number, n: number, b: Rect, w: number, path?: Pt[]): Move {
  const t = i / n
  const [cx, cy] = [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2]
  const [bw, bh] = [b.x1 - b.x0, b.y1 - b.y0]
  const o: Move = { ox: cx, oy: cy, s: 1, r: 0, dx: 0, dy: 0 }
  const wave = Math.sin(t * Math.PI * 2)
  if (m === 'saltar') return { ...o, dy: -Math.max(70, bh * 0.55) * Math.sin(t * Math.PI) }
  if (m === 'girar') return { ...o, r: t * Math.PI * 2 }
  if (m === 'latir') return { ...o, s: 1 + 0.17 * wave }
  if (m === 'mecer') return { ...o, oy: b.y1, r: 0.2 * wave }
  if (m === 'temblar') return { ...o, dx: [0, 9, -7, 8, -9, 6][i % 6], dy: [0, -4, 5, 3, -5, 2][i % 6], r: [0, 0.03, -0.03][i % 3] }
  if (m === 'camino' && path) return { ...o, dx: path[i][0] - cx, dy: path[i][1] - cy }
  // Sale por la derecha y vuelve a entrar por la izquierda.
  const lap = w + bw
  const x = (b.x0 + bw + lap * t) % lap
  return { ...o, dx: x - bw - b.x0, dy: Math.min(26, bh * 0.12) * Math.sin(t * Math.PI * 6) }
}

/** Los personajes tienen dos dibujos, para que aleteen o rueden al moverse. */
const alternate = (e: El, i: number): El => {
  if (e.t !== 'imagen' || !e.src.startsWith('st:')) return e
  const s = STICKERS[e.src.slice(3)]
  return s?.alt && i % 2 ? { ...e, src: 'st:' + s.alt } : e
}

/**
 * Pone la figura en movimiento desde el cuadro `from`. Cambia los cuadros que ya existen
 * y agrega los que falten, copiando lo demás del último. `pages[0]` es el fondo.
 */
export function animate(pages: Page[], from: number, els: El[], m: Motion, make: () => string, stroke?: number[]): Page[] {
  const box = unionBounds(els)
  if (!box) return pages
  const lap = MOTIONS[m].frames
  const count = Math.min(MAX_FRAMES - from + 1, m === 'camino' ? lap : Math.max(lap, pages.length - from))
  const path = stroke && along(stroke, lap)
  const ids = new Set(els.map((e) => e.id))
  const out = pages.slice(0, from)
  for (let i = 0; i < Math.max(count, pages.length - from); i++) {
    const old = pages[from + i]
    const base = old ?? { ...pages[pages.length - 1], id: make() }
    const layers = new Set(layersOf(base).map((l) => l.id))
    // Al terminar el camino, la figura se queda donde llegó.
    const at = pose(m, m === 'camino' ? Math.min(i, lap - 1) : i % lap, lap, box, base.w, path)
    const moved = els.map((e) => alternate(transform(layers.has(e.l ?? BASE) ? e : { ...e, l: undefined }, at), m === 'camino' && i >= lap ? 0 : i))
    let placed = false
    const rest = base.els.flatMap((e) => {
      if (!ids.has(e.id)) return [e]
      if (placed) return []
      placed = true
      return moved
    })
    out.push({ ...base, els: placed ? rest : [...rest, ...moved] })
  }
  return out
}
