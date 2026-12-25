import { describe, expect, it } from 'vitest'
import { bounds } from '../src/lib/geometry'
import { along, animate, MOTIONS, type Motion } from '../src/lib/motion'
import type { El, Page } from '../src/types'

const ball = (id: string, cx = 200): El => ({ t: 'forma', id, kind: 'elipse', cx, cy: 300, w: 100, h: 100, r: 0, c: '#000', sw: 4, fill: true })
const page = (id: string, els: El[] = []): Page => ({ id, w: 1600, h: 1000, template: 'blanco', paper: 'blanco', els })
const ids = () => {
  let n = 0
  return () => `n${n++}`
}
const mid = (e: El) => {
  const b = bounds(e)
  return [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2]
}

describe('dar vida', () => {
  it('hace los cuadros que faltan y no toca el fondo', () => {
    const back = page('fondo', [ball('sol')])
    const out = animate([back, page('a', [ball('x'), ball('quieta', 900)])], 1, [ball('x')], 'saltar', ids())
    expect(out).toHaveLength(1 + MOTIONS.saltar.frames)
    expect(out[0]).toBe(back)
    expect(new Set(out.map((p) => p.id)).size).toBe(out.length)
    for (const p of out.slice(1)) {
      expect(p.els.map((e) => e.id).sort()).toEqual(['quieta', 'x'])
      expect(mid(p.els.find((e) => e.id === 'quieta')!)).toEqual([900, 300])
    }
  })

  it('la segunda figura usa los mismos cuadros', () => {
    const one = animate([page('fondo'), page('a', [ball('x'), ball('y', 900)])], 1, [ball('x')], 'volar', ids())
    const two = animate(one, 1, [ball('y', 900)], 'girar', ids())
    expect(two).toHaveLength(one.length)
    expect(two.every((p, i) => !i || p.els.length === 2)).toBe(true)
  })

  it.each(Object.keys(MOTIONS).filter((m) => m !== 'camino' && !MOTIONS[m as Motion].lines) as Motion[])('%s empieza donde estaba', (m) => {
    const out = animate([page('fondo'), page('a', [ball('x')])], 1, [ball('x')], m, ids())
    const [x, y] = mid(out[1].els[0])
    expect(x).toBeCloseTo(200, 1)
    expect(y).toBeCloseTo(300, 1)
  })

  it('sigue el camino de principio a fin, a paso parejo', () => {
    const line = [100, 100, 1, 110, 100, 1, 700, 100, 1]
    const out = animate([page('fondo'), page('a', [ball('x')])], 1, [ball('x')], 'camino', ids(), line)
    const xs = out.slice(1).map((p) => mid(p.els[0])[0])
    expect(xs[0]).toBeCloseTo(100, 1)
    expect(xs[xs.length - 1]).toBeCloseTo(700, 1)
    const steps = xs.slice(1).map((x, i) => x - xs[i])
    expect(Math.max(...steps) - Math.min(...steps)).toBeLessThan(0.1)
  })

  it('aguanta un camino de un solo punto', () => {
    expect(along([5, 6, 1], 3)).toEqual([[5, 6], [5, 6], [5, 6]])
  })
})
