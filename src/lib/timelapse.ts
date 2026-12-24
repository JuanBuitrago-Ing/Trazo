import type { El, Page } from '../types'
import { finished } from './calco'
import { drawEl, drawPage } from './draw'
import { bounds, unionBounds } from './geometry'
import { inLayer, layersOf } from './layers'
import { PAPERS } from './paper'
import { pageArea } from './view'

/** Lo que se dibujó de una vez: un trazo con sus copias de simetría. */
export interface Step { els: El[]; layer: number; first: number; last: number; from: number; to: number }

/** El principio de cada id es la hora en que se creó. */
const born = (e: El) => e.id.slice(0, 8)

function effort(e: El) {
  if (e.t === 'trazo') {
    let len = 0
    for (let i = 3; i < e.p.length; i += 3) len += Math.hypot(e.p[i] - e.p[i - 3], e.p[i + 1] - e.p[i - 2])
    return Math.sqrt(Math.max(60, Math.min(4000, len)))
  }
  return e.t === 'relleno' ? 16 : 12
}

/** Ordena lo dibujado como se hizo y reparte el tiempo, de 0 a 1. Lo que venía en la lámina no cuenta. */
export function stepsOf(page: Page): Step[] {
  const layers = layersOf(page)
  const groups = new Map<string, { els: El[]; layer: number; at: number[]; t: string }>()
  layers.forEach((l, layer) => {
    if (!l.visible || l.role) return
    inLayer(page.els, l.id).forEach((e, i) => {
      const key = `${layer}:${e.id.split('~')[0]}`
      const g = groups.get(key)
      if (g) {
        g.els.push(e)
        g.at.push(i)
      } else groups.set(key, { els: [e], layer, at: [i], t: born(e) })
    })
  })
  const list = [...groups.values()].sort((a, b) => (a.t < b.t ? -1 : a.t > b.t ? 1 : 0))
  const total = list.reduce((n, g) => n + effort(g.els[0]), 0)
  let sum = 0
  return list.map((g) => {
    const from = sum / total
    sum += effort(g.els[0])
    return { els: g.els, layer: g.layer, first: g.at[0], last: g.at[g.at.length - 1], from, to: sum / total }
  })
}

const SIDE = 1280

export class Timelapse {
  readonly canvas = document.createElement('canvas')
  readonly steps: Step[]
  private page: Page
  private ctx = this.canvas.getContext('2d')!
  private paper: HTMLCanvasElement
  private stacks: { under: HTMLCanvasElement; over: HTMLCanvasElement; busy: boolean; done: Set<El>; top: number; els: El[] }[]
  private next = 0
  private at = 0
  private readonly k: number
  private readonly x: number
  private readonly y: number

  constructor(page: Page, private images: Map<string, HTMLImageElement>) {
    this.page = page = finished(page)
    this.steps = stepsOf(page)
    const area = pageArea(page)
    const w = area.x1 - area.x0
    const h = area.y1 - area.y0
    this.k = SIDE / Math.max(w, h)
    this.x = area.x0
    this.y = area.y0
    // Los videos necesitan medidas pares.
    this.canvas.width = Math.max(2, Math.round((w * this.k) / 2) * 2)
    this.canvas.height = Math.max(2, Math.round((h * this.k) / 2) * 2)
    this.paper = this.sheet()
    drawPage(this.brush(this.paper), page, [], { view: area, scale: this.k, images: (s) => images.get(s) })
    this.stacks = layersOf(page).map((l) => ({ under: this.sheet(), over: this.sheet(), busy: false, done: new Set(), top: -1, els: inLayer(page.els, l.id) }))
    this.reset()
  }

  private sheet() {
    const c = document.createElement('canvas')
    c.width = this.canvas.width
    c.height = this.canvas.height
    return c
  }

  private brush(c: HTMLCanvasElement) {
    const ctx = c.getContext('2d')!
    ctx.setTransform(this.k, 0, 0, this.k, -this.x * this.k, -this.y * this.k)
    return ctx
  }

  private get dark() {
    return PAPERS[this.page.paper].dark
  }

  private put(ctx: CanvasRenderingContext2D, e: El) {
    drawEl(ctx, e, this.dark, (s) => this.images.get(s))
  }

  private wipe(c: HTMLCanvasElement) {
    const ctx = c.getContext('2d')!
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, c.width, c.height)
    return this.brush(c)
  }

  private reset() {
    this.next = 0
    this.at = 0
    layersOf(this.page).forEach((l, i) => {
      const s = this.stacks[i]
      const ctx = this.wipe(s.under)
      this.wipe(s.over)
      s.busy = false
      s.done.clear()
      s.top = -1
      // Las líneas de una lámina están desde el comienzo.
      if (l.role) for (const e of s.els) this.put(ctx, e)
    })
  }

  /** Prepara la capa: lo ya hecho que va encima de este paso queda aparte. */
  private open(step: Step) {
    const s = this.stacks[step.layer]
    if (s.busy || s.top <= step.last) return
    const under = this.wipe(s.under)
    const over = this.wipe(s.over)
    s.els.forEach((e, i) => s.done.has(e) && this.put(i < step.first ? under : over, e))
    s.busy = true
  }

  private close(step: Step) {
    const s = this.stacks[step.layer]
    this.open(step)
    const ctx = this.brush(s.under)
    for (const e of step.els) {
      this.put(ctx, e)
      s.done.add(e)
    }
    s.top = Math.max(s.top, step.last)
    if (!s.busy) return
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.drawImage(s.over, 0, 0)
    this.wipe(s.over)
    s.busy = false
  }

  /** Dibuja el momento `t`, de 0 (hoja limpia) a 1 (dibujo terminado). */
  draw(t: number) {
    if (t < this.at) this.reset()
    this.at = t
    const { ctx, steps } = this
    while (this.next < steps.length && steps[this.next].to <= t) this.close(steps[this.next++])
    const now = steps[this.next]
    const live = now && now.from < t ? now : null
    if (live) this.open(live)
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.globalAlpha = 1
    ctx.drawImage(this.paper, 0, 0)
    layersOf(this.page).forEach((l, i) => {
      if (!l.visible) return
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.globalAlpha = l.opacity
      ctx.drawImage(this.stacks[i].under, 0, 0)
      if (live?.layer === i) {
        this.partial(live, (t - live.from) / (live.to - live.from), l.opacity)
        ctx.setTransform(1, 0, 0, 1, 0, 0)
        ctx.globalAlpha = l.opacity
        if (this.stacks[i].busy) ctx.drawImage(this.stacks[i].over, 0, 0)
      }
    })
  }

  private partial(step: Step, f: number, opacity: number) {
    const ctx = this.brush(this.canvas)
    for (const e of step.els) {
      ctx.save()
      ctx.globalAlpha = opacity
      if (e.t === 'trazo') {
        const n = Math.max(1, Math.ceil((e.p.length / 3) * f))
        this.put(ctx, { ...e, p: e.p.slice(0, n * 3) })
      } else if (e.t === 'relleno') {
        const b = bounds(e)
        ctx.beginPath()
        ctx.arc((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, (Math.hypot(b.x1 - b.x0, b.y1 - b.y0) / 2) * f, 0, Math.PI * 2)
        ctx.clip()
        this.put(ctx, e)
      } else {
        ctx.globalAlpha = opacity * f
        this.put(ctx, e)
      }
      ctx.restore()
    }
  }
}

/** Hay equipos que dicen saber grabar un formato y al intentarlo fallan. */
const broken = new Set<string>()
const container = (type: string) => type.split(';')[0]

/** El primer formato que este navegador sabe grabar. MP4 es el que más apps abren. */
export function videoType(): string | null {
  if (typeof MediaRecorder === 'undefined' || !HTMLCanvasElement.prototype.captureStream) return null
  return ['video/mp4;codecs=avc1.640028', 'video/mp4;codecs=avc1.42E01F', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm']
    .find((t) => !broken.has(container(t)) && MediaRecorder.isTypeSupported(t)) ?? null
}

const HOLD = 1300

/**
 * Reproduce el dibujo y, si se puede, lo graba al mismo tiempo.
 * Devuelve una función para detenerlo.
 */
export function play(show: Timelapse, ms: number, on: { progress(f: number): void; done(video: Blob | null): void; fail(): void }) {
  let raf = 0
  let stopped = false
  let rec: MediaRecorder | null = null
  let t0 = 0
  let last = 0
  show.draw(0)
  const record = () => {
    const type = videoType()
    if (!type) return
    const chunks: Blob[] = []
    try {
      const r = new MediaRecorder(show.canvas.captureStream(30), { mimeType: type, videoBitsPerSecond: 6e6 })
      // Si el formato falla, el dibujo empieza otra vez y se graba con el siguiente.
      const retry = () => {
        if (rec !== r) return
        rec = null
        broken.add(container(type))
        if (stopped) return
        cancelAnimationFrame(raf)
        t0 = 0
        record()
        raf = requestAnimationFrame(frame)
      }
      r.ondataavailable = (e) => e.data.size && chunks.push(e.data)
      r.onerror = retry
      r.onstop = () => {
        if (rec !== r || stopped) return
        if (chunks.length) on.done(new Blob(chunks, { type: container(type) }))
        else retry()
      }
      rec = r
      r.start(500)
    } catch {
      rec = null
      broken.add(container(type))
      record()
    }
  }
  const frame = (now: number) => {
    // Si la app estuvo en segundo plano, se sigue desde donde iba.
    if (!t0) t0 = now
    else if (now - last > 400) t0 += now - last - 16
    last = now
    const f = Math.min(1, (now - t0) / ms)
    try {
      show.draw(f)
    } catch {
      stop()
      return on.fail()
    }
    on.progress(Math.min(1, (now - t0) / (ms + HOLD)))
    if (now - t0 < ms + HOLD) raf = requestAnimationFrame(frame)
    else if (rec && rec.state !== 'inactive') rec.stop()
    else on.done(null)
  }
  const stop = () => {
    stopped = true
    cancelAnimationFrame(raf)
    if (rec && rec.state !== 'inactive') rec.stop()
  }
  record()
  raf = requestAnimationFrame(frame)
  return stop
}

export const hasDrawing = (page: Page) => !!unionBounds(stepsOf(finished(page)).flatMap((s) => s.els))
