import type { El, FillEl, ImageEl, Layer, Page, ShapeEl, TextEl, TextFont } from '../types'
import { cellAt, cellBox } from './clock'
import { bounds, type Rect } from './geometry'
import { getImage } from './images'
import { drawStroke } from './ink'
import { inLayer, layersOf } from './layers'
import { drawEndless, drawPaper, PAPERS } from './paper'
import { pageArea, safeScale } from './view'

/** En papel oscuro la tinta casi negra se dibuja clara, y al revés. */
export function inkOn(color: string, dark: boolean) {
  const n = parseInt(color.slice(1), 16)
  const lum = (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255
  if (dark && lum < 0.24) return '#eef1f8'
  if (!dark && lum > 0.93 && color !== '#ffffff') return '#1a2238'
  return color
}

export const FONTS: Record<TextFont, { name: string; css: string; lead: number }> = {
  normal: { name: 'Letra limpia', css: '"Hanken Grotesk Variable", "Hanken Grotesk", sans-serif', lead: 1.35 },
  cursiva: { name: 'Cursiva escolar', css: '"Playwrite CO Variable", "Playwrite CO", cursive', lead: 1.85 },
  mono: { name: 'Máquina', css: 'ui-monospace, "Roboto Mono", Menlo, monospace', lead: 1.45 },
}

const measure = () => {
  const c = document.createElement('canvas').getContext('2d')!
  return c
}
let mctx: CanvasRenderingContext2D | null = null

export function wrapText(text: string, font: TextFont, size: number, width: number): string[] {
  const ctx = (mctx ??= measure())
  ctx.font = `${size}px ${FONTS[font].css}`
  const out: string[] = []
  for (const para of text.split('\n')) {
    let line = ''
    for (const token of para.split(/(\s+)/)) {
      let word = token
      if (ctx.measureText(line + word.trimEnd()).width <= width) {
        line += word
        continue
      }
      if (line.trim()) out.push(line.trimEnd())
      line = ''
      word = word.trimStart()
      while (ctx.measureText(word).width > width && word.length > 1) {
        let n = word.length - 1
        while (n > 1 && ctx.measureText(word.slice(0, n)).width > width) n--
        out.push(word.slice(0, n))
        word = word.slice(n)
      }
      line = word
    }
    out.push(line.trimEnd())
  }
  return out
}

export const textHeight = (text: string, font: TextFont, size: number, width: number) =>
  wrapText(text, font, size, width).length * size * FONTS[font].lead

function drawText(ctx: CanvasRenderingContext2D, el: TextEl, color: string) {
  const lead = el.size * FONTS[el.font].lead
  ctx.translate(el.cx, el.cy)
  ctx.rotate(el.r)
  ctx.fillStyle = color
  ctx.font = `${el.size}px ${FONTS[el.font].css}`
  ctx.textBaseline = 'middle'
  wrapText(el.text, el.font, el.size, el.w + 0.5).forEach((l, i) => ctx.fillText(l, -el.w / 2, -el.h / 2 + lead * (i + 0.5)))
}

function drawShape(ctx: CanvasRenderingContext2D, el: ShapeEl, color: string) {
  ctx.translate(el.cx, el.cy)
  ctx.rotate(el.r)
  const x = el.w / 2
  const y = el.h / 2
  ctx.strokeStyle = ctx.fillStyle = color
  ctx.lineWidth = el.sw
  ctx.lineJoin = ctx.lineCap = 'round'
  ctx.beginPath()
  if (el.kind === 'rect') ctx.rect(-Math.abs(x), -Math.abs(y), Math.abs(el.w), Math.abs(el.h))
  else if (el.kind === 'elipse') ctx.ellipse(0, 0, Math.abs(x), Math.abs(y), 0, 0, Math.PI * 2)
  else if (el.kind === 'triangulo') {
    ctx.moveTo(0, -y)
    ctx.lineTo(x, y)
    ctx.lineTo(-x, y)
    ctx.closePath()
  } else {
    ctx.moveTo(-x, -y)
    ctx.lineTo(x, y)
    if (el.kind === 'flecha') {
      const a = Math.atan2(el.h, el.w)
      const k = Math.min(Math.hypot(el.w, el.h) * 0.4, 14 + el.sw * 3)
      ctx.moveTo(x - k * Math.cos(a - 0.5), y - k * Math.sin(a - 0.5))
      ctx.lineTo(x, y)
      ctx.lineTo(x - k * Math.cos(a + 0.5), y - k * Math.sin(a + 0.5))
    }
  }
  if (el.fill && el.kind !== 'linea' && el.kind !== 'flecha') {
    ctx.globalAlpha = 0.22
    ctx.fill()
    ctx.globalAlpha = 1
  }
  ctx.stroke()
}

const fillPaths = new WeakMap<number[][], Path2D>()
let scratch: HTMLCanvasElement | null = null

function drawFill(ctx: CanvasRenderingContext2D, el: FillEl, color: string) {
  let path = fillPaths.get(el.p)
  if (!path) {
    path = new Path2D()
    for (const r of el.p) {
      path.moveTo(r[0], r[1])
      for (let i = 2; i < r.length; i += 2) path.lineTo(r[i], r[i + 1])
      path.closePath()
    }
    fillPaths.set(el.p, path)
  }
  if (!el.cuts) {
    ctx.fillStyle = color
    ctx.fill(path, 'evenodd')
    return
  }
  // Mientras se borra, la goma recorta una copia aparte para no llevarse lo de abajo.
  scratch ??= document.createElement('canvas')
  scratch.width = ctx.canvas.width
  scratch.height = ctx.canvas.height
  const s = scratch.getContext('2d')!
  s.setTransform(ctx.getTransform())
  s.fillStyle = color
  s.fill(path, 'evenodd')
  s.globalCompositeOperation = 'destination-out'
  s.lineCap = s.lineJoin = 'round'
  for (const c of el.cuts) {
    s.lineWidth = c.r * 2
    s.beginPath()
    s.moveTo(c.p[0], c.p[1])
    for (let i = 2; i < c.p.length; i += 2) s.lineTo(c.p[i], c.p[i + 1])
    s.stroke()
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.drawImage(scratch, 0, 0)
}

/** Una imagen o, en un personaje, el dibujo que toca en ese momento. */
function drawImage(ctx: CanvasRenderingContext2D, img: HTMLImageElement, { w, h, bend, reel }: ImageEl, time?: number) {
  const c = reel ? cellBox(reel, cellAt(reel, time)) : { sx: 0, sy: 0, sw: img.naturalWidth, sh: img.naturalHeight, x: 0, y: 0, w: 1, h: 1 }
  const [x, y, dw, dh] = [(c.x - 0.5) * w, (c.y - 0.5) * h, c.w * w, c.h * h]
  if (!bend) return ctx.drawImage(img, c.sx, c.sy, c.sw, c.sh, x, y, dw, dh)
  // Una imagen que ondea se dibuja en tiras, cada una un poco más arriba o más abajo.
  const { a, l, t, zig } = bend
  const n = Math.max(24, Math.min(160, Math.ceil(Math.abs(dw) / 4)))
  const [sw, step] = [c.sw / n, dw / n]
  for (let i = 0; i < n; i++) {
    const u = (x + w / 2 + (i + 0.5) * step) / l - t
    const up = a * (zig ? 4 * Math.abs(u - Math.floor(u + 0.5)) - 1 : Math.sin(u * Math.PI * 2))
    // Las tiras se montan un poquito para que no se vea la unión.
    ctx.drawImage(img, c.sx + i * sw, c.sy, sw, c.sh, x + i * step, y + up, step + (i < n - 1 ? 0.6 : 0), dh)
  }
}

type Images = (src: string) => HTMLImageElement | undefined

export function drawEl(ctx: CanvasRenderingContext2D, el: El, dark: boolean, images: Images = getImage, t?: number) {
  if (el.t === 'trazo') {
    drawStroke(ctx, el, el.tool === 'resaltador' ? el.c : inkOn(el.c, dark), dark)
    return
  }
  ctx.save()
  if (el.t === 'texto') drawText(ctx, el, inkOn(el.c, dark))
  else if (el.t === 'relleno') drawFill(ctx, el, dark ? inkOn(el.c, dark) : el.c)
  else if (el.t === 'forma') drawShape(ctx, el, inkOn(el.c, dark))
  else {
    const img = images(el.src)
    ctx.translate(el.cx, el.cy)
    ctx.rotate(el.r)
    if (img) drawImage(ctx, img, el, t)
    else {
      ctx.fillStyle = 'rgba(128,140,165,.18)'
      ctx.fillRect(-el.w / 2, -el.h / 2, el.w, el.h)
    }
  }
  ctx.restore()
}

export interface DrawOptions {
  view: Rect
  /** Píxeles por unidad: decide qué tan densa es la trama de una hoja infinita. */
  scale: number
  layers?: Layer[]
  paper?: boolean
  /** Se dibuja entre el papel y las capas. */
  under?: () => void
  skip?: Set<string>
  images?: Images
  /** Lo que aún no se había escrito en ese momento de la grabación se ve tenue. */
  later?: (el: El) => boolean
  /** En qué momento va cada personaje que se mueve solo. */
  time?: (el: El) => number | undefined
}

let sheet: HTMLCanvasElement | null = null

export function drawPage(ctx: CanvasRenderingContext2D, page: Page, els: El[], o: DrawOptions) {
  const images = o.images ?? getImage
  const { view } = o
  if (o.paper !== false) {
    if (page.inf) drawEndless(ctx, page, view, o.scale)
    else drawPaper(ctx, page)
    if (page.bg) {
      const img = images(page.bg)
      if (img) ctx.drawImage(img, 0, 0, page.w, page.h)
    }
  }
  o.under?.()
  const dark = PAPERS[page.paper].dark
  const clip = (c: CanvasRenderingContext2D) => {
    if (page.inf) return
    c.beginPath()
    c.rect(0, 0, page.w, page.h)
    c.clip()
  }
  const paint = (c: CanvasRenderingContext2D, list: El[]) => {
    c.save()
    clip(c)
    for (const el of list) {
      if (o.skip?.has(el.id)) continue
      const b = bounds(el)
      if (b.x1 < view.x0 || b.x0 > view.x1 || b.y1 < view.y0 || b.y0 > view.y1) continue
      drawEl(c, el, dark, images, o.time?.(el))
    }
    c.restore()
  }
  const faded = (list: El[], opacity: number) => {
    if (!list.length) return
    if (opacity >= 1) return paint(ctx, list)
    // La capa se dibuja aparte para que lo que se cruza no se vea doble.
    sheet ??= document.createElement('canvas')
    sheet.width = ctx.canvas.width
    sheet.height = ctx.canvas.height
    const sctx = sheet.getContext('2d')!
    sctx.setTransform(ctx.getTransform())
    paint(sctx, list)
    ctx.save()
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.globalAlpha = opacity
    ctx.drawImage(sheet, 0, 0)
    ctx.restore()
  }
  for (const layer of o.layers ?? layersOf(page)) {
    if (!layer.visible) continue
    const list = inLayer(els, layer.id)
    if (!o.later) {
      faded(list, layer.opacity)
      continue
    }
    faded(list.filter((e) => o.later!(e)), layer.opacity * 0.2)
    faded(list.filter((e) => !o.later!(e)), layer.opacity)
  }
}

export function pageToCanvas(page: Page, wanted: number, held?: Map<string, HTMLImageElement>) {
  const area = pageArea(page)
  const scale = safeScale(area, wanted)
  const c = document.createElement('canvas')
  c.width = Math.max(1, Math.round((area.x1 - area.x0) * scale))
  c.height = Math.max(1, Math.round((area.y1 - area.y0) * scale))
  const ctx = c.getContext('2d')!
  ctx.setTransform(scale, 0, 0, scale, -area.x0 * scale, -area.y0 * scale)
  drawPage(ctx, page, page.els, { view: area, scale, images: held && ((s) => held.get(s)) })
  return c
}
