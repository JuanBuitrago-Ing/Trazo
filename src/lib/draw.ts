import type { El, Page, ShapeEl, TextEl, TextFont } from '../types'
import { bounds, type Rect } from './geometry'
import { getImage } from './images'
import { drawStroke } from './ink'
import { drawPaper, PAPERS } from './paper'

/** En papel oscuro la tinta casi negra se dibuja clara, y al revés. */
export function inkOn(color: string, dark: boolean) {
  const n = parseInt(color.slice(1), 16)
  const lum = (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255
  if (dark && lum < 0.24) return '#eef1f8'
  if (!dark && lum > 0.93) return '#1a2238'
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

export function drawEl(ctx: CanvasRenderingContext2D, el: El, dark: boolean) {
  if (el.t === 'trazo') {
    drawStroke(ctx, el, el.tool === 'resaltador' ? el.c : inkOn(el.c, dark), dark)
    return
  }
  ctx.save()
  if (el.t === 'texto') drawText(ctx, el, inkOn(el.c, dark))
  else if (el.t === 'forma') drawShape(ctx, el, inkOn(el.c, dark))
  else {
    const img = getImage(el.src)
    ctx.translate(el.cx, el.cy)
    ctx.rotate(el.r)
    if (img) ctx.drawImage(img, -el.w / 2, -el.h / 2, el.w, el.h)
    else {
      ctx.fillStyle = 'rgba(128,140,165,.18)'
      ctx.fillRect(-el.w / 2, -el.h / 2, el.w, el.h)
    }
  }
  ctx.restore()
}

export function drawPage(ctx: CanvasRenderingContext2D, page: Page, els: El[], view?: Rect, skip?: Set<string>) {
  drawPaper(ctx, page)
  const dark = PAPERS[page.paper].dark
  ctx.save()
  ctx.beginPath()
  ctx.rect(0, 0, page.w, page.h)
  ctx.clip()
  for (const el of els) {
    if (skip?.has(el.id)) continue
    if (view) {
      const b = bounds(el)
      if (b.x1 < view.x0 || b.x0 > view.x1 || b.y1 < view.y0 || b.y0 > view.y1) continue
    }
    drawEl(ctx, el, dark)
  }
  ctx.restore()
}

export function pageToCanvas(page: Page, scale: number) {
  const c = document.createElement('canvas')
  c.width = Math.round(page.w * scale)
  c.height = Math.round(page.h * scale)
  const ctx = c.getContext('2d')!
  ctx.scale(scale, scale)
  drawPage(ctx, page, page.els)
  return c
}
