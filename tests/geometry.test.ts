import { describe, expect, it } from 'vitest'
import { bounds, erase, inLasso, recognize, transform, type Pt } from '../src/lib/geometry'
import type { ShapeEl, Stroke } from '../src/types'

const stroke = (p: number[], w = 4): Stroke => ({ t: 'trazo', id: 'a', tool: 'pluma', c: '#000000', w, p })
const path = (pts: Pt[], noise = 0) => {
  const out: number[] = []
  let s = 5
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647 - 0.5) * noise
  for (let i = 1; i < pts.length; i++) {
    for (let k = 0; k < 20; k++) {
      const t = k / 20
      out.push(pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t + r(), pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t + r(), 0.5)
    }
  }
  return out
}
const circle = (rx: number, ry: number, noise = 0) =>
  path(Array.from({ length: 25 }, (_, i): Pt => [300 + Math.cos((i / 24) * 6.28) * rx, 300 + Math.sin((i / 24) * 6.28) * ry]), noise)

describe('goma', () => {
  const line = stroke([0, 0, 0.5, 100, 0, 0.5])
  it('corta un trazo en dos', () => {
    const out = erase([line], 50, -20, 50, 20, 10, false) as Stroke[]
    expect(out).toHaveLength(2)
    expect(bounds(out[0]).x1).toBeLessThan(46)
    expect(bounds(out[1]).x0).toBeGreaterThan(54)
  })
  it('no salta trazos cuando pasa rápido', () => {
    expect(erase([line], 50, -500, 50, 500, 2, true)).toHaveLength(0)
  })
  it('devuelve la misma lista si no toca nada', () => {
    const els = [line]
    expect(erase(els, 50, 200, 60, 200, 10, false)).toBe(els)
  })
  it('borra un punto suelto', () => {
    expect(erase([stroke([5, 5, 0.5])], 5, 5, 5, 5, 8, false)).toHaveLength(0)
  })
  it('no borra textos', () => {
    const t = { t: 'texto', id: 't', text: 'hola', font: 'normal', size: 20, c: '#000000', cx: 50, cy: 0, w: 80, h: 30, r: 0 } as const
    expect(erase([t], 50, 0, 50, 0, 20, true)).toHaveLength(1)
  })
})

describe('reconocer figuras', () => {
  it('línea', () => expect(recognize(path([[0, 0], [300, 40]], 4))?.kind).toBe('linea'))
  it('óvalo', () => expect(recognize(circle(150, 80, 6))?.kind).toBe('elipse'))
  it('rectángulo', () => expect(recognize(path([[0, 0], [200, 4], [204, 120], [2, 118], [0, 3]], 6))?.kind).toBe('rect'))
  it('triángulo', () => expect(recognize(path([[100, 0], [200, 160], [0, 158], [98, 3]], 6))?.kind).toBe('triangulo'))
  it('iguala un círculo casi redondo', () => {
    const f = recognize(circle(100, 95))!
    expect(f.w).toBeCloseTo(f.h)
  })
  it('deja quieta la escritura', () => {
    expect(recognize(path([[0, 0], [30, 60], [60, 0], [90, 60], [120, 0]]))).toBeNull()
    expect(recognize(path([[0, 0], [60, 10], [10, 60], [80, 70]]))).toBeNull()
  })
})

describe('mover y encerrar', () => {
  it('gira y escala alrededor de un punto', () => {
    const s = transform(stroke([10, 0, 0.5, 20, 0, 0.5]), { ox: 0, oy: 0, s: 2, r: Math.PI / 2, dx: 1, dy: 0 }) as Stroke
    expect(s.p).toEqual([1, 20, 0.5, 1, 40, 0.5])
    expect(s.w).toBe(8)
  })
  it('selecciona lo que está mayormente dentro', () => {
    const poly: Pt[] = [[0, 0], [100, 0], [100, 100], [0, 100]]
    const f: ShapeEl = { t: 'forma', id: 'f', kind: 'rect', c: '#000000', sw: 2, fill: false, cx: 50, cy: 50, w: 40, h: 40, r: 0 }
    expect(inLasso(f, poly)).toBe(true)
    expect(inLasso({ ...f, cx: 200 }, poly)).toBe(false)
  })
})
