import { describe, expect, it } from 'vitest'
import { inLayer, layersOf, mergeDown, nextName } from '../src/lib/layers'
import { pageArea, safeScale } from '../src/lib/view'
import type { Layer, Page, Stroke } from '../src/types'

const s = (id: string, l?: string): Stroke => ({ t: 'trazo', id, l, tool: 'pluma', c: '#000000', w: 10, p: [-50, 20, 0.5, 200, 90, 0.5] })
const L = (id: string, name: string): Layer => ({ id, name, visible: true, opacity: 1 })

describe('capas', () => {
  it('lo dibujado antes de tener capas queda en la primera', () => {
    const [first] = layersOf({})
    expect(inLayer([s('a')], first.id)).toHaveLength(1)
  })
  it('unir deja lo de arriba encima', () => {
    const r = mergeDown([s('arriba', 'x'), s('abajo')], [L('base', 'Capa 1'), L('x', 'Capa 2')], 'x')!
    expect(inLayer(r.els, 'base').map((e) => e.id)).toEqual(['abajo', 'arriba'])
    expect(r.layers).toHaveLength(1)
    expect(r.active).toBe('base')
  })
  it('la primera capa no se puede unir hacia abajo', () => {
    expect(mergeDown([], [L('base', 'Capa 1')], 'base')).toBeNull()
  })
  it('no repite nombres', () => {
    expect(nextName([L('a', 'Capa 1'), L('b', 'Capa 3')])).toBe('Capa 4')
  })
})

describe('hoja infinita', () => {
  const page: Page = { id: 'p', w: 1414, h: 1000, template: 'puntos', paper: 'blanco', inf: true, els: [s('a')] }
  it('exporta lo dibujado con margen', () => {
    expect(pageArea(page)).toEqual({ x0: -120, y0: -50, x1: 270, y1: 160 })
    expect(pageArea({ ...page, els: [] })).toEqual({ x0: 0, y0: 0, x1: 1414, y1: 1000 })
  })
  it('un dibujo enorme no pasa del límite del lienzo', () => {
    const k = safeScale({ x0: 0, y0: 0, x1: 40000, y1: 20000 }, 2)
    expect(40000 * k).toBeLessThanOrEqual(4096)
    expect(40000 * 20000 * k * k).toBeLessThanOrEqual(14e6 + 1)
  })
})
