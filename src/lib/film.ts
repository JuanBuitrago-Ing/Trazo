import type { Page } from '../types'
import { Clock, hasReel, isReel, NORMAL } from './clock'
import { drawPage } from './draw'
import type { Rect } from './geometry'
import { holdImages } from './images'

export const FPS = { Lento: 6, Normal: NORMAL, Rápido: 15 } as const
export const DEFAULT_FPS = FPS.Normal

type Images = Map<string, HTMLImageElement>

/** Lo dibujado en una página, sin el papel. */
export async function cel(page: Page, scale: number): Promise<HTMLCanvasElement> {
  const images = await holdImages(page)
  const c = document.createElement('canvas')
  c.width = Math.round(page.w * scale)
  c.height = Math.round(page.h * scale)
  const ctx = c.getContext('2d')!
  ctx.scale(scale, scale)
  drawPage(ctx, page, page.els, { view: { x0: 0, y0: 0, x1: page.w, y1: page.h }, scale, paper: false, images: (s) => images.get(s) })
  return c
}

/** Una animación lista para verse o grabarse. `pages[0]` es el fondo; las demás, los cuadros. */
export class Film {
  readonly canvas = document.createElement('canvas')
  private ctx = this.canvas.getContext('2d')!
  /** El fondo ya pintado, si nada se mueve en él. */
  private still: HTMLCanvasElement | null = null
  /** Entre qué momentos se ve lo que está pintado. */
  private from = 0
  private to = 0
  /** Vueltas que da `draw` de 0 a 1. */
  loops = 1
  /** Lo que duran los cuadros que no tienen un tiempo propio. */
  fps: number = DEFAULT_FPS
  private made?: { fps: number; clock: Clock }

  private constructor(private frames: Page[], private back: Page, private images: Images, private area: Rect, private bare: boolean) {}

  /** `area`: solo esa parte de la hoja y sin papel, para hacer un personaje. */
  static async open(pages: Page[], side: number, o: { area?: Rect; fps?: number } = {}) {
    const images: Images = new Map()
    for (const p of pages) for (const [k, v] of await holdImages(p)) images.set(k, v)
    const { w, h } = pages[0]
    const film = new Film(pages.slice(1), pages[0], images, o.area ?? { x0: 0, y0: 0, x1: w, y1: h }, !!o.area)
    if (o.fps) film.fps = o.fps
    const k = side / Math.max(w, h)
    // Los videos necesitan medidas pares.
    film.resize(Math.round((w * k) / 2) * 2, Math.round((h * k) / 2) * 2)
    return film
  }

  resize(w: number, h: number) {
    this.canvas.width = w
    this.canvas.height = h
    this.still = null
    if (!this.bare && !hasReel(this.back)) {
      this.still = document.createElement('canvas')
      this.still.width = w
      this.still.height = h
      this.paint(this.still.getContext('2d')!, this.back, true, 0)
    }
    this.to = 0
    this.show(0)
  }

  /** Mira otra parte de la hoja, del mismo tamaño. */
  look(area: Rect) {
    this.area = area
    this.to = 0
  }

  get clock() {
    if (this.made?.fps !== this.fps) this.made = { fps: this.fps, clock: new Clock(this.frames, this.fps, this.back) }
    return this.made!.clock
  }

  get count() {
    return this.frames.length
  }

  /** Lo que dura una vuelta, en milisegundos. */
  get ms() {
    return this.clock.ms
  }

  /** El cuadro que toca en ese momento de la vuelta. */
  at(ms: number) {
    return this.clock.at(ms)
  }

  private paint(ctx: CanvasRenderingContext2D, page: Page, paper: boolean, t: number) {
    const { area: a, clock } = this
    const [kx, ky] = [this.canvas.width / (a.x1 - a.x0), this.canvas.height / (a.y1 - a.y0)]
    ctx.setTransform(kx, 0, 0, ky, -a.x0 * kx, -a.y0 * ky)
    drawPage(ctx, page, page.els, { view: a, scale: kx, paper, images: (s) => this.images.get(s), time: (e) => (isReel(e) ? clock.phase(e, t) : undefined) })
  }

  /** Pinta lo que se ve en ese momento. `t` sigue de largo entre vuelta y vuelta. */
  show(t: number) {
    if (t >= this.from && t < this.to) return
    this.from = t
    this.to = this.clock.next(t)
    this.ctx.setTransform(1, 0, 0, 1, 0, 0)
    if (this.still) this.ctx.drawImage(this.still, 0, 0)
    else {
      this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height)
      if (!this.bare) this.paint(this.ctx, this.back, true, t)
    }
    this.paint(this.ctx, this.frames[this.at(t)], false, t)
  }

  draw(t: number) {
    this.show(Math.min(t, 1) * this.loops * this.ms - (t >= 1 ? 0.01 : 0))
  }
}

/** Repite la animación hasta que se llame lo que devuelve. */
export function loop(film: Film, step?: (i: number) => void) {
  let raf = 0
  let t0 = 0
  const tick = (now: number) => {
    t0 ||= now
    film.show(now - t0)
    step?.(film.at(now - t0))
    raf = requestAnimationFrame(tick)
  }
  raf = requestAnimationFrame(tick)
  return () => cancelAnimationFrame(raf)
}
