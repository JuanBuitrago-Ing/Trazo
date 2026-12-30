import type { Page, PaperColor, Template } from '../types'
import type { Rect } from './geometry'

export const PAPERS: Record<PaperColor, { name: string; bg: string; line: string; soft: string; margin: string; dark: boolean }> = {
  blanco: { name: 'Blanco', bg: '#ffffff', line: '#b9cdee', soft: '#dde7f7', margin: '#f0a3a0', dark: false },
  crema: { name: 'Crema', bg: '#fdf6e3', line: '#d9cba6', soft: '#ebe1c6', margin: '#e5a08c', dark: false },
  azul: { name: 'Cielo', bg: '#eaf3fb', line: '#a9c6e2', soft: '#cfe0f0', margin: '#eba0ab', dark: false },
  noche: { name: 'Noche', bg: '#1b2130', line: '#3b475f', soft: '#2b3447', margin: '#7d4653', dark: true },
}

export const TEMPLATES: Record<Template, string> = {
  cuadros: 'Cuadriculado',
  rayado: 'Rayado',
  puntos: 'Puntos',
  blanco: 'Blanco',
  cornell: 'Apuntes Cornell',
  tareas: 'Lista de tareas',
  semana: 'Semana',
  vinetas: 'Viñetas',
  isometrico: 'Isométrico',
  pentagrama: 'Pentagrama',
}

const DAYS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo', 'Notas']

/** Un punto por trazo: miles en un solo trazo obligan a la tarjeta gráfica a calcular una figura enorme. */
function dot(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.fill()
}

export function drawPaper(ctx: CanvasRenderingContext2D, page: Pick<Page, 'w' | 'h' | 'template' | 'paper'>, bold = 1) {
  const { w, h } = page
  const c = PAPERS[page.paper]
  ctx.save()
  ctx.fillStyle = c.bg
  ctx.fillRect(0, 0, w, h)
  ctx.beginPath()
  ctx.rect(0, 0, w, h)
  ctx.clip()
  ctx.lineWidth = 1.2 * bold

  const lines = (color: string, draw: () => void) => {
    ctx.strokeStyle = color
    ctx.beginPath()
    draw()
    ctx.stroke()
  }
  const hl = (y: number, a = 0, b = w) => {
    ctx.moveTo(a, y)
    ctx.lineTo(b, y)
  }
  const vl = (x: number, a = 0, b = h) => {
    ctx.moveTo(x, a)
    ctx.lineTo(x, b)
  }
  const heading = (text: string, x: number, y: number, size = 22) => {
    ctx.fillStyle = c.line
    ctx.font = `600 ${size}px "Hanken Grotesk Variable", sans-serif`
    ctx.fillText(text, x, y)
  }

  switch (page.template) {
    case 'rayado':
      lines(c.line, () => {
        for (let y = 132; y < h - 20; y += 42) hl(y)
      })
      lines(c.margin, () => vl(110))
      break
    case 'cuadros':
      lines(c.soft, () => {
        for (let x = 30; x < w; x += 30) vl(x)
        for (let y = 30; y < h; y += 30) hl(y)
      })
      break
    case 'puntos':
      ctx.fillStyle = c.line
      for (let y = 34; y < h; y += 34) for (let x = (w % 34) / 2 + 17; x < w; x += 34) dot(ctx, x, y, 2 * bold)
      break
    case 'cornell': {
      const side = w * 0.29
      const foot = h - h * 0.17
      lines(c.soft, () => {
        for (let y = 172; y < foot - 10; y += 42) hl(y, side)
      })
      lines(c.margin, () => {
        hl(120)
        vl(side, 120, foot)
        hl(foot)
      })
      heading('Tema', 34, 72)
      heading('Ideas clave', 34, 156)
      heading('Resumen', 34, foot + 38)
      break
    }
    case 'tareas':
      heading('Tareas', 60, 92, 40)
      lines(c.line, () => {
        for (let y = 178; y < h - 40; y += 62) {
          ctx.rect(62, y - 34, 28, 28)
          hl(y, 112, w - 60)
        }
      })
      break
    case 'semana': {
      const cols = w > h ? 4 : 2
      const rows = 8 / cols
      const m = 44
      const top = 120
      const cw = (w - m * 2) / cols
      const ch = (h - top - m) / rows
      heading('Semana', m, 82, 40)
      lines(c.line, () => {
        for (let i = 0; i <= cols; i++) vl(m + i * cw, top, h - m)
        for (let i = 0; i <= rows; i++) hl(top + i * ch, m, w - m)
      })
      DAYS.forEach((d, i) => heading(d, m + (i % cols) * cw + 16, top + ((i / cols) | 0) * ch + 34))
      break
    }
    case 'vinetas': {
      const cols = w > h ? 3 : 2
      const rows = w > h ? 2 : 3
      const m = 50
      const g = 28
      const cw = (w - m * 2 - g * (cols - 1)) / cols
      const ch = (h - m * 2 - g * (rows - 1)) / rows
      ctx.lineWidth = 2.4 * bold
      lines(c.line, () => {
        for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) ctx.rect(m + k * (cw + g), m + r * (ch + g), cw, ch)
      })
      break
    }
    case 'isometrico':
      lines(c.soft, () => {
        const step = 40
        const dy = w * Math.tan(Math.PI / 6)
        for (let x = 0; x <= w; x += step * Math.cos(Math.PI / 6)) vl(x)
        for (let y = -dy; y < h + dy; y += step) {
          ctx.moveTo(0, y)
          ctx.lineTo(w, y + dy)
          ctx.moveTo(0, y)
          ctx.lineTo(w, y - dy)
        }
      })
      break
    case 'pentagrama':
      lines(c.line, () => {
        for (let y = 110; y + 72 < h - 30; y += 150) for (let i = 0; i < 5; i++) hl(y + i * 18, 50, w - 50)
      })
      break
  }
  ctx.restore()
}

/** Papel sin bordes: la trama se repite en lo que se ve y se abre al alejarse. */
export function drawEndless(ctx: CanvasRenderingContext2D, page: Pick<Page, 'template' | 'paper'>, view: Rect, scale: number) {
  const c = PAPERS[page.paper]
  const { x0, y0, x1, y1 } = view
  ctx.fillStyle = c.bg
  ctx.fillRect(x0, y0, x1 - x0, y1 - y0)
  if (page.template === 'blanco') return
  let step = { rayado: 42, puntos: 34, isometrico: 40 }[page.template as string] ?? 30
  while (step * scale < 13) step *= 2
  const px = 1 / scale
  const first = (v: number, s = step) => Math.floor(v / s) * s
  if (page.template === 'puntos') {
    const r = Math.max(2, 1.1 * px)
    ctx.fillStyle = c.line
    for (let y = first(y0); y <= y1 + r; y += step) for (let x = first(x0); x <= x1 + r; x += step) dot(ctx, x, y, r)
    return
  }
  ctx.lineWidth = Math.max(1.2, px * 0.9)
  ctx.strokeStyle = page.template === 'rayado' ? c.line : c.soft
  ctx.beginPath()
  if (page.template === 'isometrico') {
    const dx = step * Math.cos(Math.PI / 6)
    const k = Math.tan(Math.PI / 6)
    for (let x = first(x0, dx); x <= x1; x += dx) {
      ctx.moveTo(x, y0)
      ctx.lineTo(x, y1)
    }
    for (const m of [k, -k]) {
      const lo = Math.min(y0 - m * x0, y0 - m * x1)
      const hi = Math.max(y1 - m * x0, y1 - m * x1)
      for (let b = first(lo); b <= hi; b += step) {
        ctx.moveTo(x0, m * x0 + b)
        ctx.lineTo(x1, m * x1 + b)
      }
    }
  } else {
    for (let y = first(y0); y <= y1; y += step) {
      ctx.moveTo(x0, y)
      ctx.lineTo(x1, y)
    }
    if (page.template !== 'rayado') {
      for (let x = first(x0); x <= x1; x += step) {
        ctx.moveTo(x, y0)
        ctx.lineTo(x, y1)
      }
    }
  }
  ctx.stroke()
}
