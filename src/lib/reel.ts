import type { El, ImageEl, Notebook, Page, Reel } from '../types'
import { uid } from '../types'
import { NORMAL } from './clock'
import { getPages, putAsset, putNotebook, putPage, release } from './db'
import { Film } from './film'
import { bounds, unionBounds, type Rect } from './geometry'
import { layerId, layersOf } from './layers'
import { blankPage } from './library'
import { MAX_FRAMES } from './motion'

/** Puntos que ocupan todos los dibujos juntos: más, y una tablet se queda sin memoria. */
const BUDGET = 8e6
const SHARP = 1.6
const SIDE = 4096

export interface Piece { src: string; reel: Reel }

/** Lo que se ve de una página, sin la foto de calcar. */
const seen = (p: Page): El[] => {
  const on = new Set(layersOf(p).filter((l) => l.visible && l.role !== 'calco').map((l) => l.id))
  return p.els.filter((e) => on.has(layerId(e)))
}

/** Cuántas columnas y a qué tamaño caben `n` dibujos de `w` por `h` en una sola imagen. */
export function grid(n: number, w: number, h: number) {
  const cols = Math.min(n, Math.max(1, Math.round(Math.sqrt((n * h) / w))))
  const rows = Math.ceil(n / cols)
  const k = Math.min(SHARP, Math.sqrt(BUDGET / (cols * rows * w * h)), SIDE / (cols * w), SIDE / (rows * h))
  return { cols, rows, cw: Math.max(1, Math.floor(w * k)), ch: Math.max(1, Math.floor(h * k)) }
}

/** Todos los cuadros en una sola imagen que se mueve sola. Queda en el mismo sitio de la hoja. */
export async function squeeze(frames: Page[], fps: number, once?: boolean): Promise<Piece | null> {
  const clean = frames.map((p) => ({ ...p, els: seen(p) }))
  const box = unionBounds(clean.flatMap((p) => p.els))
  if (!box) return null
  const { w: pw, h: ph } = frames[0]
  const area: Rect = { x0: Math.max(0, box.x0 - 6), y0: Math.max(0, box.y0 - 6), x1: Math.min(pw, box.x1 + 6), y1: Math.min(ph, box.y1 + 6) }
  const [w, h] = [area.x1 - area.x0, area.y1 - area.y0]
  if (w < 1 || h < 1) return null

  const film = await Film.open([{ ...frames[0], els: [] }, ...clean], Math.max(pw, ph), { area, fps })
  const beats: { t: number; ms: number }[] = []
  for (let t = 0; t < film.ms - 0.5 && beats.length < MAX_FRAMES;) {
    const to = Math.min(film.clock.next(t), film.ms)
    beats.push({ t, ms: Math.round((to - t) * (fps / NORMAL)) })
    t = to
  }
  // Cada dibujo guarda solo el pedazo donde está la figura: así un paseo largo no pierde nitidez.
  const boxes = beats.map(({ t }) => {
    const b = unionBounds(clean[film.at(t)].els)
    return b ? { x0: Math.max(area.x0, b.x0 - 6), y0: Math.max(area.y0, b.y0 - 6), x1: Math.min(area.x1, b.x1 + 6), y1: Math.min(area.y1, b.y1 + 6) } : null
  })
  const most = (f: (b: Rect) => number) => Math.max(1, ...boxes.map((b) => (b ? f(b) : 0)))
  const [sw, sh] = [most((b) => b.x1 - b.x0), most((b) => b.y1 - b.y0)]
  const spots = sw * sh < w * h * 0.8 ? boxes.map((b) => [Math.max(area.x0, Math.min(b?.x0 ?? area.x0, area.x1 - sw)), Math.max(area.y0, Math.min(b?.y0 ?? area.y0, area.y1 - sh))]) : null
  const [cellW, cellH] = spots ? [sw, sh] : [w, h]
  const { cols, rows, cw, ch } = grid(beats.length, cellW, cellH)
  film.resize(cw, ch)
  const all = document.createElement('canvas')
  all.width = cols * cw
  all.height = rows * ch
  const ctx = all.getContext('2d')!
  beats.forEach(({ t }, i) => {
    if (spots) film.look({ x0: spots[i][0], y0: spots[i][1], x1: spots[i][0] + sw, y1: spots[i][1] + sh })
    film.show(t)
    ctx.drawImage(film.canvas, (i % cols) * cw, Math.floor(i / cols) * ch)
  })
  const blob = await new Promise<Blob>((ok, no) => all.toBlob((b) => (b ? ok(b) : no(new Error('personaje'))), 'image/png'))
  all.width = all.height = 0
  const src = uid()
  await putAsset(src, blob)
  return { src, reel: { cols, cw, ch, x: (area.x0 + area.x1) / 2, y: (area.y0 + area.y1) / 2, w, h, ...(spots ? { spot: { w: sw / w, h: sh / h, at: spots.flatMap(([x, y]) => [(x - area.x0) / w, (y - area.y0) / h]) } } : {}), ms: beats.map((b) => Math.max(1, b.ms)), ...(once ? { once } : {}) } }
}

/** La pieza puesta en la hoja. */
export const pieceEl = (p: Piece, of?: string, k = 1, cx = p.reel.x, cy = p.reel.y): ImageEl => (
  { t: 'imagen', id: uid(), src: p.src, reel: { ...p.reel, ...(of ? { of } : {}) }, cx, cy, w: p.reel.w * k, h: p.reel.h * k, r: 0 }
)

/** La misma pieza con el dibujo corregido, en su sitio y a su tamaño. */
export const renewed = (e: ImageEl, p: Piece): ImageEl => {
  const old = e.reel!
  const k = e.w / old.w
  const [dx, dy] = [(p.reel.x - old.x) * k, (p.reel.y - old.y) * k]
  const [c, s] = [Math.cos(e.r), Math.sin(e.r)]
  return { ...e, cx: e.cx + dx * c - dy * s, cy: e.cy + dx * s + dy * c, src: p.src, reel: { ...p.reel, of: old.of }, w: p.reel.w * k, h: p.reel.h * k }
}

type Look = Pick<Notebook, 'pattern' | 'color' | 'template' | 'paper' | 'size'>

/** Un personaje es una animación aparte: así se puede volver a abrir y corregir. */
export async function newCast(title: string, look: Look, frames: Page[] = [], fps?: number, piece?: Piece): Promise<Notebook> {
  const base = { ...look, template: 'blanco' as const }
  const blank = blankPage(base)
  const size = frames[0] ? { w: frames[0].w, h: frames[0].h } : {}
  const pages = [{ ...blank, ...size }, ...(frames.length ? frames : [blank]).map((p) => ({ ...p, id: uid() }))]
  const now = Date.now()
  const n: Notebook = { ...base, title, id: uid(), kind: 'animacion', cast: true, ...(fps ? { fps } : {}), ...(piece ? { piece } : {}), pages: pages.map((p) => p.id), last: 1, fav: false, created: now, updated: now }
  await Promise.all(pages.map(putPage))
  await putNotebook(n)
  return n
}

/** Vuelve a comprimir un personaje después de cambiarlo. El fondo también cuenta como parte de él. */
export async function bakeCast(n: Notebook): Promise<Notebook> {
  const [back, ...frames] = await getPages(n)
  if (!frames.length) return n
  const under = seen(back)
  const made = await squeeze(under.length ? frames.map((p) => ({ ...p, layers: undefined, els: [...under, ...seen(p)].map((e) => ({ ...e, l: undefined }) as El) })) : frames, n.fps ?? NORMAL)
  const next: Notebook = { ...n, piece: made ? { src: made.src, reel: made.reel } : undefined }
  await putNotebook(next)
  if (n.piece) await release([n.piece.src])
  return next
}

/** Si el personaje no tiene nada dibujado, no vale la pena guardarlo. */
export const emptyCast = async (n: Notebook) => (await getPages(n)).every((p) => !p.els.some((e) => bounds(e)))
