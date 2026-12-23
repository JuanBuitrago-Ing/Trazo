import { getStroke } from 'perfect-freehand'
import type { InkTool, Stroke } from '../types'

interface Nib {
  /** Cuánto cambia el grosor con la presión. */
  thinning: number
  smoothing: number
  streamline: number
  /** Punta afilada al empezar y al terminar, en múltiplos del grosor. */
  taper: number
  scale: number
}

const NIBS: Record<InkTool, Nib> = {
  pluma: { thinning: 0.62, smoothing: 0.55, streamline: 0.38, taper: 1.2, scale: 1.4 },
  boligrafo: { thinning: 0.12, smoothing: 0.5, streamline: 0.36, taper: 0, scale: 1 },
  lapiz: { thinning: 0.38, smoothing: 0.4, streamline: 0.3, taper: 0.4, scale: 1.25 },
  pincel: { thinning: 0.86, smoothing: 0.62, streamline: 0.46, taper: 3, scale: 1.7 },
  acuarela: { thinning: 0.3, smoothing: 0.7, streamline: 0.5, taper: 0, scale: 1.2 },
  resaltador: { thinning: 0, smoothing: 0.5, streamline: 0.5, taper: 0, scale: 1 },
}

function trace(s: Stroke, scale: number): Path2D {
  const nib = NIBS[s.tool]
  const input: number[][] = []
  for (let i = 0; i < s.p.length; i += 3) input.push([s.p[i], s.p[i + 1], s.p[i + 2]])
  const taper = input.length > 6 ? nib.taper * s.w : 0
  const pts = getStroke(input, {
    size: s.w * nib.scale * scale,
    thinning: nib.thinning,
    smoothing: nib.smoothing,
    streamline: nib.streamline,
    simulatePressure: false,
    last: true,
    start: { taper, cap: true },
    end: { taper, cap: true },
  })
  const path = new Path2D()
  if (pts.length < 3) {
    path.arc(s.p[0], s.p[1], Math.max(0.5, (s.w * scale) / 2), 0, Math.PI * 2)
    return path
  }
  const n = pts.length
  path.moveTo((pts[n - 1][0] + pts[0][0]) / 2, (pts[n - 1][1] + pts[0][1]) / 2)
  for (let i = 0; i < n; i++) {
    const a = pts[i]
    const b = pts[(i + 1) % n]
    path.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
  }
  path.closePath()
  return path
}

const cache = new WeakMap<Stroke, Path2D[]>()

function paths(s: Stroke): Path2D[] {
  let p = cache.get(s)
  if (!p) {
    p = s.tool === 'acuarela' ? [trace(s, 1.12), trace(s, 0.96), trace(s, 0.7)] : [trace(s, 1)]
    cache.set(s, p)
  }
  return p
}

const grains = new Map<string, HTMLCanvasElement>()

/** Textura de grafito: manchas irregulares con huecos de papel. */
function grain(color: string) {
  let c = grains.get(color)
  if (c) return c
  const n = 192
  c = document.createElement('canvas')
  c.width = c.height = n
  const ctx = c.getContext('2d')!
  ctx.fillStyle = color
  ctx.fillRect(0, 0, n, n)
  const img = ctx.getImageData(0, 0, n, n)
  let seed = 7
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  const coarse = Array.from({ length: 64 * 64 }, rnd)
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const base = coarse[((y / 3) | 0) * 64 + ((x / 3) | 0)]
      const v = base * 0.45 + rnd() * 0.55
      img.data[(y * n + x) * 4 + 3] = v < 0.3 ? 40 : 110 + v * 145
    }
  }
  ctx.putImageData(img, 0, 0)
  if (grains.size > 24) grains.clear()
  grains.set(color, c)
  return c
}

export function drawStroke(ctx: CanvasRenderingContext2D, s: Stroke, color: string, dark: boolean) {
  const ps = paths(s)
  ctx.save()
  ctx.fillStyle = color
  if (s.tool === 'lapiz') {
    const pat = ctx.createPattern(grain(color), 'repeat')
    if (pat) {
      pat.setTransform(new DOMMatrix().scale(0.55))
      ctx.fillStyle = pat
    }
    ctx.fill(ps[0])
  } else if (s.tool === 'acuarela') {
    ctx.globalCompositeOperation = dark ? 'screen' : 'multiply'
    ctx.globalAlpha = 0.16
    ctx.fill(ps[0])
    ctx.globalAlpha = 0.24
    ctx.fill(ps[1])
    ctx.globalAlpha = 0.12
    ctx.fill(ps[2])
  } else if (s.tool === 'resaltador') {
    ctx.globalCompositeOperation = dark ? 'screen' : 'multiply'
    ctx.globalAlpha = dark ? 0.5 : 0.62
    ctx.fill(ps[0])
  } else {
    ctx.fill(ps[0])
  }
  ctx.restore()
}
