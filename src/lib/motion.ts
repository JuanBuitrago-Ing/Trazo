import type { El, Page } from '../types'
import { BASE, layersOf } from './layers'
import { transform, unionBounds, type Move, type Pt, type Rect } from './geometry'
import { STICKERS } from './stickers'
import { boil, ripple, squash, warp, zigzag } from './warp'

/** Movimientos listos: la persona escoge uno y los cuadros se hacen solos. */
export type Motion = 'vivas' | 'ondear' | 'zigzag' | 'gelatina' | 'flotar' | 'aparecer' | 'saltar' | 'girar' | 'latir' | 'mecer' | 'temblar' | 'volar' | 'camino'

/** `lines`: solo mueve las líneas, así que se suma al movimiento que ya hubiera. `once`: no se repite. */
export const MOTIONS: Record<Motion, { name: string; hint: string; frames: number; lines?: boolean; once?: boolean }> = {
  vivas: { name: 'Líneas vivas', hint: 'Está quieto, pero las líneas tiemblan', frames: 12, lines: true },
  ondear: { name: 'Ondear', hint: 'Una ola recorre las líneas', frames: 12, lines: true },
  zigzag: { name: 'Zigzag', hint: 'Las líneas se quiebran en puntas', frames: 12, lines: true },
  saltar: { name: 'Saltar', hint: 'Rebota en su puesto', frames: 12 },
  volar: { name: 'Pasear', hint: 'Cruza la hoja y vuelve a entrar', frames: 24 },
  camino: { name: 'Seguir un camino', hint: 'Tú dibujas por dónde va', frames: 24, once: true },
  girar: { name: 'Girar', hint: 'Da una vuelta completa', frames: 12 },
  latir: { name: 'Palpitar', hint: 'Crece y se encoge, como un corazón', frames: 12 },
  gelatina: { name: 'Gelatina', hint: 'Se aplasta y se estira', frames: 12 },
  flotar: { name: 'Flotar', hint: 'Sube y baja despacito', frames: 24 },
  mecer: { name: 'Mecerse', hint: 'Como una mata con el viento', frames: 12 },
  temblar: { name: 'Temblar', hint: 'Se sacude de frío o de susto', frames: 12 },
  aparecer: { name: 'Aparecer', hint: 'Crece desde un puntico', frames: 10, once: true },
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
  if (m === 'gelatina') return o
  if (m === 'flotar') return { ...o, dy: -Math.max(16, bh * 0.12) * (1 - Math.cos(t * Math.PI * 2)) * 0.5, r: 0.04 * wave }
  if (m === 'aparecer') {
    // Se pasa un poquito de grande y se acomoda.
    const k = i / (n - 1) - 1
    return { ...o, s: Math.max(0.04, 1 + 2.7 * k ** 3 + 1.7 * k ** 2) }
  }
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

/** Las líneas de la figura en el cuadro `i`, sin moverla de su puesto. */
function lively(m: Motion, e: El, i: number, size: number): El[] {
  // Cada dibujo dura dos cuadros: más rápido marea.
  const two = Math.floor(i / 2)
  if (m === 'vivas') return warp(e, boil(size, two % 6), { a: Math.min(4, size * 0.01), l: size * 0.45, t: ((two * 5) % 6) / 6 })
  const t = (i % 12) / 12
  if (m === 'ondear') return warp(e, ripple(size, t), { a: Math.min(18, size * 0.05), l: size * 0.6, t })
  return warp(e, zigzag(size, two % 2 > 0), { a: Math.min(9, size * 0.03), l: size * 0.13, t: two % 2 ? 0.5 : 0, zig: true })
}

/** Cuadro que dura mucho: se parte en varios para que las líneas no se queden congeladas. */
const LONG = 300
const BEAT = 200
function split(pages: Page[], from: number, make: () => string): Page[] {
  let room = MAX_FRAMES + 1 - pages.length
  return pages.flatMap((p, k) => {
    const n = k >= from && p.ms && p.ms >= LONG ? Math.min(Math.round(p.ms / BEAT), room + 1) : 1
    room -= n - 1
    return n > 1 ? Array.from({ length: n }, (_, i) => ({ ...p, id: i ? make() : p.id, ms: Math.round(p.ms! / n) })) : [p]
  })
}

/**
 * Pone la figura en movimiento desde el cuadro `from`. Cambia los cuadros que ya existen
 * y agrega los que falten, repitiendo desde el principio lo demás. `pages[0]` es el fondo.
 */
export function animate(pages: Page[], from: number, els: El[], m: Motion, make: () => string, stroke?: number[]): Page[] {
  const box = unionBounds(els)
  if (!box) return pages
  const { frames: lap, once, lines } = MOTIONS[m]
  if (lines) pages = split(pages, from, make)
  let beat = 0
  const size = Math.hypot(box.x1 - box.x0, box.y1 - box.y0)
  const count = Math.min(MAX_FRAMES - from + 1, once ? lap : Math.max(lap, pages.length - from))
  const path = stroke && along(stroke, lap)
  const ids = new Set(els.map((e) => e.id))
  const out = pages.slice(0, from)
  for (let i = 0; i < Math.max(count, pages.length - from); i++) {
    const old = pages[from + i]
    const base = old ?? { ...pages[from + (i % (pages.length - from))], id: make(), ms: undefined }
    const layers = new Set(layersOf(base).map((l) => l.id))
    const own = (e: El): El => (layers.has(e.l ?? BASE) ? e : { ...e, l: undefined })
    let moved: El[]
    if (lines) {
      const here = base.els.filter((e) => ids.has(e.id))
      moved = (here.length ? here : els.map(own)).flatMap((e) => lively(m, e, beat, size).map((x) => ({ ...x, fx: m as El['fx'] })))

    } else {
      // Al terminar, la figura se queda donde llegó.
      const step = once ? Math.min(i, lap - 1) : i % lap
      const at = pose(m, step, lap, box, base.w, path)
      moved = els.map((e) => alternate(
        m === 'gelatina' ? squash(own(e), box, 0.16 * Math.sin((step / lap) * Math.PI * 2)) : transform(own(e), at),
        once && i >= lap ? 0 : i,
      )).flatMap((e) => (e.fx ? lively(e.fx, e, beat, size) : [e]))
    }
    beat += (base.ms ?? 0) >= 150 ? 2 : 1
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
