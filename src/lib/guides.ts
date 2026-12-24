import type { El } from '../types'
import type { Pt } from './geometry'

/** Ayudas para dibujar. Se ven en pantalla, pero no quedan en la hoja. */
export type Guide =
  | { k: 'simetria'; n: number; cx: number; cy: number }
  /** Quieta en la pantalla aunque se mueva la hoja, como una regla de verdad. */
  | { k: 'regla'; x: number; y: number; a: number }
  | { k: 'perspectiva'; mode: 'uno' | 'dos' | 'iso'; pts: Pt[]; snap: boolean }

const round = (n: number) => Math.round(n * 100) / 100

// ---------- simetría ----------

/** Copia girada y, si hace falta, volteada como en un espejo. */
export interface Copy { rot: number; flip: boolean }

/** Las copias que acompañan cada trazo. `n` es cuántas veces se repite el giro. */
export function copies(n: number): Copy[] {
  const out: Copy[] = []
  for (let i = 0; i < n; i++) for (const flip of [false, true]) if (i || flip) out.push({ rot: (i / n) * Math.PI * 2, flip })
  return out
}

export function copyPoint(c: Copy, cx: number, cy: number, x: number, y: number): Pt {
  const u = c.flip ? cx - x : x - cx
  const v = y - cy
  const cos = Math.cos(c.rot)
  const sin = Math.sin(c.rot)
  return [cx + u * cos - v * sin, cy + u * sin + v * cos]
}

export function copyEl(el: El, c: Copy, cx: number, cy: number, id: string): El {
  const at = (x: number, y: number) => copyPoint(c, cx, cy, x, y).map(round)
  if (el.t === 'trazo') {
    const p: number[] = []
    for (let i = 0; i < el.p.length; i += 3) p.push(...at(el.p[i], el.p[i + 1]), el.p[i + 2])
    return { ...el, id, p }
  }
  if (el.t === 'relleno') {
    return { ...el, id, p: el.p.map((r) => {
      const o: number[] = []
      for (let i = 0; i < r.length; i += 2) o.push(...at(r[i], r[i + 1]))
      return o
    }) }
  }
  const [x, y] = copyPoint(c, cx, cy, el.cx, el.cy)
  return { ...el, id, cx: x, cy: y, w: c.flip ? -el.w : el.w, r: (c.flip ? -el.r : el.r) + c.rot } as El
}

export function copyTransform(ctx: CanvasRenderingContext2D, c: Copy, cx: number, cy: number) {
  ctx.translate(cx, cy)
  ctx.rotate(c.rot)
  if (c.flip) ctx.scale(-1, 1)
  ctx.translate(-cx, -cy)
}

// ---------- líneas guiadas ----------

/** Recta por la que corre la punta. */
export interface Rail { x: number; y: number; dx: number; dy: number }

export function onRail(r: Rail, x: number, y: number): Pt {
  const t = (x - r.x) * r.dx + (y - r.y) * r.dy
  return [r.x + r.dx * t, r.y + r.dy * t]
}

const unit = (x: number, y: number): Pt => {
  const d = Math.hypot(x, y) || 1
  return [x / d, y / d]
}

/** Direcciones posibles desde un punto: hacia cada fuga, derecho y acostado. */
export function directions(g: Extract<Guide, { k: 'perspectiva' }>, x: number, y: number): Pt[] {
  if (g.mode === 'iso') return [[0, 1], unit(Math.cos(Math.PI / 6), 0.5), unit(-Math.cos(Math.PI / 6), 0.5)]
  const to = g.pts.filter((p) => Math.hypot(p[0] - x, p[1] - y) > 1).map((p) => unit(p[0] - x, p[1] - y))
  return g.mode === 'uno' ? [...to, [0, 1], [1, 0]] : [...to, [0, 1]]
}

/** Escoge la dirección que más se parece a lo que la mano empezó a hacer. */
export function railFor(g: Extract<Guide, { k: 'perspectiva' }>, x: number, y: number, x1: number, y1: number): Rail {
  const [ux, uy] = unit(x1 - x, y1 - y)
  let best: Pt = [ux, uy]
  let max = -1
  for (const d of directions(g, x, y)) {
    const k = Math.abs(d[0] * ux + d[1] * uy)
    if (k > max) {
      max = k
      best = d
    }
  }
  return { x, y, dx: best[0], dy: best[1] }
}

export function newPerspective(mode: 'uno' | 'dos' | 'iso', x0: number, y0: number, w: number, h: number, snap = true): Guide {
  const y = y0 + h * 0.42
  const pts: Pt[] = mode === 'uno' ? [[x0 + w / 2, y]] : mode === 'dos' ? [[x0 + w * 0.06, y], [x0 + w * 0.94, y]] : []
  return { k: 'perspectiva', mode, pts, snap }
}

// ---------- regla ----------

export const RULER = { half: 36, near: 30 }
export const rulerLength = (vw: number) => Math.min(760, vw * 0.8)

/** Punto de pantalla visto desde la regla: `u` a lo largo, `v` a lo ancho. */
export function onRuler(g: Extract<Guide, { k: 'regla' }>, x: number, y: number) {
  const cos = Math.cos(g.a)
  const sin = Math.sin(g.a)
  return { u: (x - g.x) * cos + (y - g.y) * sin, v: -(x - g.x) * sin + (y - g.y) * cos }
}

/** Se queda en los ángulos más usados cuando pasa cerca. */
export function settleAngle(a: number) {
  const step = Math.PI / 12
  const q = Math.round(a / step) * step
  return Math.abs(a - q) < 0.022 ? q : a
}

/** De 0 a 179 grados, como se lee en un transportador. */
export const degrees = (a: number) => ((Math.round((-a * 180) / Math.PI) % 180) + 180) % 180

// ---------- cómo se ven ----------

export function drawGuide(ctx: CanvasRenderingContext2D, g: Guide, o: { dpr: number; view: { s: number; x: number; y: number }; vw: number; vh: number; page: { w: number; h: number } | null; dark: boolean }) {
  const { view, dpr } = o
  const blue = o.dark ? '160,184,255' : '47,85,212'
  ctx.save()
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  if (g.k === 'regla') {
    drawRuler(ctx, g, o.vw)
    ctx.restore()
    return
  }
  const sx = (x: number) => x * view.s + view.x
  const sy = (y: number) => y * view.s + view.y
  ctx.save()
  if (o.page) {
    ctx.beginPath()
    ctx.rect(view.x, view.y, o.page.w * view.s, o.page.h * view.s)
    ctx.clip()
  }
  const far = (o.vw + o.vh) * 3
  if (g.k === 'simetria') {
    const x = sx(g.cx)
    const y = sy(g.cy)
    ctx.strokeStyle = `rgba(${blue},.4)`
    ctx.lineWidth = 1.2
    ctx.setLineDash([7, 7])
    ctx.beginPath()
    for (let i = 0; i < g.n * 2; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / g.n
      ctx.moveTo(x, y)
      ctx.lineTo(x + Math.cos(a) * far, y + Math.sin(a) * far)
    }
    ctx.stroke()
    ctx.setLineDash([])
    ctx.beginPath()
    ctx.arc(x, y, 5, 0, 7)
    ctx.fillStyle = `rgba(${blue},.75)`
    ctx.fill()
  } else {
    ctx.lineWidth = 1
    ctx.strokeStyle = `rgba(${blue},.24)`
    ctx.beginPath()
    if (g.mode === 'iso') {
      const step = 46 * view.s * Math.max(1, Math.round(0.8 / view.s))
      const t = Math.tan(Math.PI / 6)
      const gap = step / Math.cos(Math.PI / 6)
      const top = view.y % gap
      for (let y = top - o.vw * t - gap * 2; y < o.vh + o.vw * t + gap; y += gap) {
        const k = view.x * t
        ctx.moveTo(0, y - (k % gap))
        ctx.lineTo(o.vw, y - (k % gap) + o.vw * t)
        ctx.moveTo(0, y + (k % gap))
        ctx.lineTo(o.vw, y + (k % gap) - o.vw * t)
      }
      for (let x = view.x % step; x < o.vw; x += step) {
        ctx.moveTo(x, 0)
        ctx.lineTo(x, o.vh)
      }
      ctx.stroke()
    } else {
      for (const [px, py] of g.pts) {
        for (let i = 0; i < 36; i++) {
          const a = (i * Math.PI) / 18
          ctx.moveTo(sx(px), sy(py))
          ctx.lineTo(sx(px) + Math.cos(a) * far, sy(py) + Math.sin(a) * far)
        }
      }
      ctx.stroke()
      ctx.strokeStyle = `rgba(${blue},.6)`
      ctx.lineWidth = 1.6
      ctx.beginPath()
      ctx.moveTo(-10, sy(g.pts[0][1]))
      ctx.lineTo(o.vw + 10, sy(g.pts[0][1]))
      ctx.stroke()
    }
  }
  ctx.restore()
  if (g.k === 'perspectiva') {
    for (const [px, py] of g.pts) {
      ctx.beginPath()
      ctx.arc(sx(px), sy(py), 11, 0, 7)
      ctx.fillStyle = '#2f55d4'
      ctx.fill()
      ctx.lineWidth = 3
      ctx.strokeStyle = '#fff'
      ctx.stroke()
    }
  }
  ctx.restore()
}

function drawRuler(ctx: CanvasRenderingContext2D, g: Extract<Guide, { k: 'regla' }>, vw: number) {
  const len = rulerLength(vw)
  const h = RULER.half
  ctx.translate(g.x, g.y)
  ctx.rotate(g.a)
  ctx.shadowColor = 'rgba(12,22,52,.3)'
  ctx.shadowBlur = 16
  ctx.shadowOffsetY = 4
  ctx.fillStyle = 'rgba(255,214,92,.9)'
  ctx.beginPath()
  ctx.roundRect ? ctx.roundRect(-len / 2, -h, len, h * 2, 8) : ctx.rect(-len / 2, -h, len, h * 2)
  ctx.fill()
  ctx.shadowColor = 'transparent'
  ctx.strokeStyle = 'rgba(92,62,0,.72)'
  ctx.lineWidth = 1.2
  ctx.beginPath()
  for (let i = 0, x = -len / 2 + 14; x < len / 2 - 10; x += 8, i++) {
    const k = i % 10 === 0 ? 15 : i % 5 === 0 ? 11 : 6
    ctx.moveTo(x, -h)
    ctx.lineTo(x, -h + k)
    ctx.moveTo(x, h)
    ctx.lineTo(x, h - k)
  }
  ctx.stroke()
  for (const s of [-1, 1]) {
    ctx.beginPath()
    ctx.arc(s * (len / 2 - 34), 0, 15, 0, 7)
    ctx.fillStyle = 'rgba(92,62,0,.14)'
    ctx.fill()
    ctx.beginPath()
    ctx.arc(s * (len / 2 - 34), 0, 7, -0.6, 4)
    ctx.lineWidth = 2
    ctx.stroke()
  }
  // El ángulo se lee siempre derecho.
  ctx.rotate(-g.a)
  ctx.fillStyle = '#4b3500'
  ctx.font = '700 17px "Hanken Grotesk Variable", sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(`${degrees(g.a)}°`, 0, 0)
}
