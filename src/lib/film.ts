import type { Page } from '../types'
import { drawPage } from './draw'
import { holdImages } from './images'

export const FPS = { Lento: 6, Normal: 10, Rápido: 15 } as const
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
  private back = document.createElement('canvas')
  private shown = -1
  /** Vueltas que da `draw` de 0 a 1. */
  loops = 1

  private constructor(private frames: Page[], back: Page, private images: Images, private k: number) {
    for (const c of [this.canvas, this.back]) {
      // Los videos necesitan medidas pares.
      c.width = Math.round((back.w * k) / 2) * 2
      c.height = Math.round((back.h * k) / 2) * 2
    }
    this.paint(this.back.getContext('2d')!, back, true)
    this.frame(0)
  }

  static async open(pages: Page[], side: number) {
    const images: Images = new Map()
    for (const p of pages) for (const [k, v] of await holdImages(p)) images.set(k, v)
    return new Film(pages.slice(1), pages[0], images, side / Math.max(pages[0].w, pages[0].h))
  }

  get count() {
    return this.frames.length
  }

  private paint(ctx: CanvasRenderingContext2D, page: Page, paper: boolean) {
    ctx.setTransform(this.k, 0, 0, this.k, 0, 0)
    drawPage(ctx, page, page.els, { view: { x0: 0, y0: 0, x1: page.w, y1: page.h }, scale: this.k, paper, images: (s) => this.images.get(s) })
  }

  frame(i: number) {
    if (i === this.shown) return
    this.shown = i
    this.ctx.setTransform(1, 0, 0, 1, 0, 0)
    this.ctx.drawImage(this.back, 0, 0)
    this.paint(this.ctx, this.frames[i], false)
  }

  draw(t: number) {
    const total = this.count * this.loops
    this.frame(Math.min(total - 1, Math.floor(t * total)) % this.count)
  }
}

/** Repite la animación hasta que se llame lo que devuelve. */
export function loop(film: Film, fps: number, step: (i: number) => void) {
  let raf = 0
  let t0 = 0
  const tick = (now: number) => {
    t0 ||= now
    const i = Math.floor(((now - t0) * fps) / 1000) % film.count
    film.frame(i)
    step(i)
    raf = requestAnimationFrame(tick)
  }
  raf = requestAnimationFrame(tick)
  return () => cancelAnimationFrame(raf)
}
