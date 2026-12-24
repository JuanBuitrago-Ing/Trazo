import { describe, expect, it } from 'vitest'
import { cellAt, Clock, untilNext } from '../src/lib/clock'
import { grid, renewed } from '../src/lib/reel'
import type { El, Page, Reel } from '../src/types'

const reel = (n: number, once?: boolean): Reel => ({ cols: 4, cw: 10, ch: 10, x: 0, y: 0, w: 100, h: 100, ms: Array(n).fill(100), ...(once ? { once } : {}) })
const actor = (id: string, r: Reel): El => ({ t: 'imagen', id, src: 'x', cx: 0, cy: 0, w: 100, h: 100, r: 0, reel: r })
const page = (id: string, els: El[] = [], ms?: number): Page => ({ id, w: 1600, h: 1000, template: 'blanco', paper: 'blanco', els, ...(ms ? { ms } : {}) })
const phase = (c: Clock, e: El, t: number) => c.phase(e as never, t)

describe('personajes comprimidos', () => {
  it('dan vueltas, y los de una sola vez se quedan al final', () => {
    expect([0, 99, 100, 399, 400, 450].map((t) => cellAt(reel(4), t))).toEqual([0, 0, 1, 3, 0, 0])
    expect([0, 350, 400, 9000].map((t) => cellAt(reel(4, true), t))).toEqual([0, 3, 3, 3])
    expect(cellAt(reel(4))).toBe(0)
    expect(cellAt(reel(4, true))).toBe(3)
    expect(untilNext(reel(4), 130)).toBeCloseTo(70)
    expect(untilNext(reel(4, true), 350)).toBe(Infinity)
  })

  it('un solo cuadro dura lo que tarda en moverse completo', () => {
    const a = actor('a', reel(15))
    expect(new Clock([page('1', [a])], 10).ms).toBe(1500)
    // Más lento, todo se demora más.
    expect(new Clock([page('1', [a])], 5).ms).toBe(3000)
    // El tiempo que puso la persona manda.
    expect(new Clock([page('1', [a], 700)], 10).ms).toBe(700)
    expect(new Clock([page('1'), page('2', [a]), page('3')], 10).ms).toBe(1700)
  })

  it('si sigue en el cuadro de al lado no vuelve a empezar', () => {
    const a = actor('a', reel(15))
    const c = new Clock([page('1'), page('2', [a]), page('3', [a]), page('4')], 10)
    expect(c.ms).toBe(400)
    expect(phase(c, a, 100)).toBe(0)
    expect(phase(c, a, 250)).toBe(150)
    // Está en toda la animación: no se corta entre vuelta y vuelta.
    const all = new Clock([page('1', [a]), page('2', [a])], 10)
    expect(phase(all, a, 950)).toBe(950)
  })

  it('avisa cada cambio, también los del fondo', () => {
    const c = new Clock([page('1', [], 1000)], 10, page('f', [actor('a', reel(4))]))
    expect(c.next(0)).toBeCloseTo(100)
    expect(c.next(130)).toBeCloseTo(200)
    const once = new Clock([page('1', [actor('b', reel(3, true))], 1000)], 10)
    expect(once.next(210)).toBeCloseTo(1000)
  })

  it('al corregirlo se queda en su sitio, a su tamaño', () => {
    const placed = { ...actor('a', { ...reel(4), of: 'pepe' }), cx: 400, cy: 300, w: 50, h: 50 } as never
    // Ahora es el doble de ancho: creció hacia la derecha.
    const e = renewed(placed, { src: 'y', reel: { ...reel(6), x: 50, w: 200 } })
    expect([e.src, e.cx, e.cy, e.w, e.h, e.reel!.of, e.reel!.ms.length]).toEqual(['y', 425, 300, 100, 50, 'pepe', 6])
  })

  it('quince cuadros caben en una imagen que una tablet aguanta', () => {
    for (const [n, w, h] of [[1, 300, 300], [15, 300, 400], [24, 1600, 1000], [150, 1600, 1000], [12, 1600, 60]]) {
      const g = grid(n, w, h)
      expect(g.cols * g.rows).toBeGreaterThanOrEqual(n)
      expect(g.cols * g.cw).toBeLessThanOrEqual(4096)
      expect(g.rows * g.ch).toBeLessThanOrEqual(4096)
      expect(g.cols * g.cw * g.rows * g.ch).toBeLessThanOrEqual(8e6)
    }
  })
})
