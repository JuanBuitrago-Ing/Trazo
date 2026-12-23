import { describe, expect, it } from 'vitest'
import { toRequest } from '../src/lib/recognize'
import { fitSize, follows, inkBox } from '../src/lib/typeset'
import type { Stroke, TextEl } from '../src/types'

const m = (l: string) => l.length * 0.5
const s = (p: number[]): Stroke => ({ t: 'trazo', id: 'a', tool: 'pluma', c: '#000000', w: 3, p })

describe('letra a texto', () => {
  it('envía coordenadas relativas y nada más del trazo', () => {
    const r = toRequest([s([500, 300, 0.5, 520, 340, 0.6])])
    expect(r.strokeGroups[0].strokes).toEqual([{ x: [20, 40], y: [20, 60], pointerType: 'PEN' }])
    expect(r.width).toBe(60)
    expect(r.configuration.lang).toBe('es_CO')
  })
  it('el texto ocupa lo mismo que la letra', () => {
    expect(fitSize('hola mundo', { x0: 0, y0: 0, x1: 200, y1: 50 }, 'normal', undefined, m)).toBe(40)
  })
  it('conserva el tamaño de la frase anterior si se parece', () => {
    expect(fitSize('hola mundo', { x0: 0, y0: 0, x1: 200, y1: 50 }, 'normal', 34, m)).toBe(34)
    expect(fitSize('hola mundo', { x0: 0, y0: 0, x1: 200, y1: 50 }, 'normal', 90, m)).toBe(40)
  })
  it('une lo que sigue en la misma línea y no lo de abajo', () => {
    const prev: TextEl = { t: 'texto', id: 't', text: 'hola', font: 'normal', size: 40, c: '#000000', cx: 400, cy: 127, w: 600, h: 54, r: 0 }
    expect(follows(prev, inkBox([s([200, 110, 0.5, 260, 145, 0.5])]), m)).toBe(true)
    expect(follows(prev, inkBox([s([200, 180, 0.5, 260, 215, 0.5])]), m)).toBe(false)
    expect(follows(prev, inkBox([s([600, 110, 0.5, 660, 145, 0.5])]), m)).toBe(false)
  })
})
