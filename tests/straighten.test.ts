import { describe, expect, it } from 'vitest'
import { bounds } from '../src/lib/geometry'
import { straighten, toLines } from '../src/lib/straighten'
import type { Stroke } from '../src/types'

let n = 0
/** Una "palabra" de cinco letras en (x, y) sobre un renglón con esa inclinación. */
const word = (x: number, y: number, slope: number): Stroke[] =>
  Array.from({ length: 5 }, (_, k) => {
    const p: number[] = []
    for (let i = 0; i <= 12; i++) {
      const u = x + k * 24 + i * 1.4
      p.push(u, y + (u - 100) * slope + Math.sin(i) * 14, 0.5)
    }
    return { t: 'trazo', id: `s${n++}`, tool: 'pluma', c: '#000000', w: 3, p }
  })
const row = (y: number, slope: number, x = 100) => [0, 1, 2].flatMap((i) => word(x + i * 150, y, slope))
const mid = (l: Stroke[]) => l.map((s) => (bounds(s).y0 + bounds(s).y1) / 2)

describe('enderezar letra', () => {
  it('separa los renglones aunque estén torcidos', () => {
    expect(toLines([...row(100, 0.12), ...row(160, 0.1), ...row(222, 0.13)]).map((l) => l.length)).toEqual([15, 15, 15])
  })
  it('una tilde puesta al final no abre otro renglón', () => {
    const accent: Stroke = { ...word(120, 80, 0)[0], id: 'tilde' }
    expect(toLines([...row(100, 0), accent])).toHaveLength(1)
  })
  it('deja los renglones horizontales, parejos y alineados', () => {
    const out = straighten([...row(100, 0.15), ...row(158, -0.1, 108), ...row(225, 0.08, 95)])
    const lines = [0, 1, 2].map((i) => out.slice(i * 15, i * 15 + 15))
    for (const l of lines) expect(Math.max(...mid(l)) - Math.min(...mid(l))).toBeLessThan(4)
    const y = lines.map((l) => mid(l).reduce((a, b) => a + b) / 15)
    expect(Math.abs(y[2] - y[1] - (y[1] - y[0]))).toBeLessThan(3)
    const x = lines.map((l) => Math.min(...l.map((s) => bounds(s).x0)))
    expect(Math.max(...x) - Math.min(...x)).toBeLessThan(1)
  })
  it('no cambia ids ni cantidad, y no gira una letra suelta', () => {
    const one: Stroke = { ...word(0, 0, 0)[0], p: [10, 0, 0.5, 12, 40, 0.5, 11, 80, 0.5] }
    expect(straighten([one])[0]).toMatchObject({ id: one.id, p: one.p })
  })
})
