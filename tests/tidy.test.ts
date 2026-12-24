import { describe, expect, it } from 'vitest'
import { Film } from '../src/lib/film'
import { bounds } from '../src/lib/geometry'
import { animate } from '../src/lib/motion'
import { tidy } from '../src/lib/tidy'
import type { El, Page, Stroke } from '../src/types'

let seed = 5
const shake = (n: number) => (((seed = (seed * 16807) % 2147483647) / 2147483647) - 0.5) * 2 * n
const stroke = (pts: number[][]): Stroke => ({ t: 'trazo', id: 'a', tool: 'pluma', c: '#000', w: 3, p: pts.flatMap(([x, y]) => [x, y, 0.5]) })
const walk = (corners: number[][], noise: number) => corners.slice(1).flatMap(([x, y], i) => {
  const [a, b] = corners[i]
  return Array.from({ length: 25 }, (_, k) => [a + ((x - a) * k) / 25 + shake(noise), b + ((y - b) * k) / 25 + shake(noise)])
})
const wobble = (s: Stroke) => {
  let n = 0
  for (let i = 6; i < s.p.length; i += 3) n += Math.abs(Math.atan2(Math.sin(a(s, i) - a(s, i - 3)), Math.cos(a(s, i) - a(s, i - 3))))
  return n
}
const a = (s: Stroke, i: number) => Math.atan2(s.p[i + 1] - s.p[i - 2], s.p[i] - s.p[i - 3])

describe('corregir lo que se dibuja', () => {
  it('un círculo torcido queda redondo', () => {
    const el = tidy(stroke(Array.from({ length: 60 }, (_, i) => [300 + Math.cos(i / 9.4) * 100 + shake(4), 300 + Math.sin(i / 9.4) * 94 + shake(4)])))
    expect(el).toMatchObject({ t: 'forma', kind: 'elipse' })
    expect((el as { w: number }).w).toBe((el as { h: number }).h)
  })

  it('una estrella queda con las puntas iguales', () => {
    const tips = Array.from({ length: 11 }, (_, i) => { const r = (i % 10) % 2 ? 48 : 120, t = -Math.PI / 2 + (i * Math.PI) / 5; return [400 + Math.cos(t) * r + (i % 10 ? shake(9) : 0), 400 + Math.sin(t) * r + (i % 10 ? shake(9) : 0)] })
    const el = tidy(stroke(walk(tips, 1.5))) as Stroke
    expect(el.t).toBe('trazo')
    const r: number[] = []
    for (let i = 0; i < el.p.length; i += 3) if (el.p[i] === el.p[i + 3] && el.p[i + 1] === el.p[i + 4]) r.push(Math.hypot(el.p[i] - 400, el.p[i + 1] - 400))
    const far = r.filter((v) => v > 85)
    expect(far.length).toBeGreaterThanOrEqual(10)
    expect(Math.max(...far) - Math.min(...far)).toBeLessThan(14)
  })

  it('un rombo queda con lados rectos', () => {
    const el = tidy(stroke(walk([[300, 100], [420, 260], [300, 420], [180, 260], [300, 100]], 2))) as Stroke
    expect(el.t).toBe('trazo')
    // Cuatro esquinas suman una vuelta; sin temblor no hay nada más.
    const p = el.p.filter((_, i) => { const k = i - (i % 3); return !k || el.p[k] !== el.p[k - 3] || el.p[k + 1] !== el.p[k - 2] })
    expect(wobble({ ...el, p })).toBeLessThan(5)
  })

  it('una curva libre solo pierde el temblor', () => {
    const s = stroke(Array.from({ length: 120 }, (_, i) => [100 + i * 4 + shake(1.5), 300 + Math.sin(i / 14) * 70 + shake(1.5)]))
    const el = tidy(s) as Stroke
    expect(el.p.length).toBe(s.p.length)
    expect(wobble(el)).toBeLessThan(wobble(s) * 0.35)
    expect(el.p.slice(0, 2)).toEqual(s.p.slice(0, 2).map((v) => Math.round(v * 100) / 100))
  })

  it('la letra pequeña no se toca', () => {
    expect(tidy(stroke(Array.from({ length: 30 }, (_, i) => [50 + Math.cos(i / 4.7) * 14, 50 + Math.sin(i / 4.7) * 16])))).toBeNull()
  })
})

const page = (id: string, els: El[], ms?: number): Page => ({ id, w: 1000, h: 1000, template: 'blanco', paper: 'blanco', els, ms })
const line = (): El => stroke([[100, 100], [300, 100]])
let n = 0
const make = () => `n${n++}`

describe('líneas que se mueven', () => {
  it('se suman al movimiento que ya había', () => {
    const jump = animate([page('f', []), page('a', [line()])], 1, [line()], 'saltar', make)
    const both = animate(jump, 1, [line()], 'ondear', make)
    expect(both).toHaveLength(jump.length)
    const top = (l: Page[]) => l.slice(1).map((p) => bounds(p.els[0]).y0)
    top(jump).forEach((y, i) => expect(Math.abs(top(both)[i] - y)).toBeLessThan(20))
    expect(top(both)).not.toEqual(top(jump))
  })

  it('un cuadro largo no se congela y dura lo mismo', () => {
    const out = animate([page('f', []), page('a', [line()], 3000)], 1, [line()], 'vivas', make)
    const own = out.slice(1).filter((p) => p.ms)
    expect(own.reduce((s, p) => s + p.ms!, 0)).toBe(3000)
    expect(JSON.stringify(own[0].els)).not.toBe(JSON.stringify(own[1].els))
  })

  it('no se pierden al darle otro movimiento', () => {
    const live = animate([page('f', []), page('a', [line()])], 1, [line()], 'vivas', make)
    const out = animate(live, 1, live[1].els, 'girar', make)
    expect(out[1].els[0].fx).toBe('vivas')
    expect((out[1].els[0] as Stroke).p).not.toEqual((live[1].els[0] as Stroke).p)
  })

  it('cada cuadro sale en su momento', () => {
    const film = Object.assign(Object.create(Film.prototype), { frames: [page('a', []), page('b', [], 1000), page('c', [])], fps: 10 }) as Film
    expect(film.ms).toBe(1200)
    expect([0, 99, 100, 1099, 1100, 1199].map((t) => film.at(t))).toEqual([0, 0, 1, 1, 2, 2])
  })
})
