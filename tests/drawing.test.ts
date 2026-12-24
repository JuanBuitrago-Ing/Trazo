import { describe, expect, it } from 'vitest'
import { addCalco, calcoOf, finished, removeCalco } from '../src/lib/calco'
import { outline, region, toPage } from '../src/lib/fill'
import { copies, copyEl, copyPoint, onRail, railFor, settleAngle } from '../src/lib/guides'
import { BASE, layersOf } from '../src/lib/layers'
import { sketch } from '../src/lib/lines'
import { stepsOf } from '../src/lib/timelapse'
import type { El, Page, Stroke } from '../src/types'

/** Hoja blanca con un cuadrado negro sin relleno; `gap` abre un hueco en su lado de arriba. */
function square(gap = 0) {
  const n = 100
  const px = new Uint8ClampedArray(n * n * 4).fill(255)
  const dot = (x: number, y: number) => px.set([0, 0, 0, 255], (y * n + x) * 4)
  for (let i = 20; i <= 80; i++) {
    for (const w of [0, 1]) {
      if (i < 50 || i >= 50 + gap) dot(i, 20 + w)
      dot(i, 79 + w)
      dot(20 + w, i)
      dot(79 + w, i)
    }
  }
  return { px, n }
}
const count = (m: Uint8Array) => m.reduce((a, b) => a + b, 0)
const stroke = (id: string, p: number[], more: Partial<Stroke> = {}): Stroke => ({ t: 'trazo', id, tool: 'pluma', c: '#000', w: 3, p, ...more })

describe('balde', () => {
  it('llena solo el espacio cerrado', () => {
    const { px, n } = square()
    const r = region(px, n, n, 50, 50, 5)!
    expect(r.edge).toBe(false)
    expect(count(r.mask)).toBeGreaterThan(3200)
    expect(count(r.mask)).toBeLessThan(3900)
  })
  it('no se escapa por un hueco pequeño, pero sí por uno grande', () => {
    const a = square(3)
    expect(region(a.px, a.n, a.n, 50, 50, 5)!.edge).toBe(false)
    const b = square(24)
    expect(region(b.px, b.n, b.n, 50, 50, 5)!.edge).toBe(true)
  })
  it('por fuera deja el cuadrado como hueco', () => {
    const { px, n } = square()
    const r = region(px, n, n, 5, 5, 5)!
    expect(toPage(outline(r.mask, n, n), 1, 0, 0).length).toBe(2)
  })
})

describe('simetría', () => {
  it('hace una copia menos que los lados', () => {
    expect(copies(1)).toHaveLength(1)
    expect(copies(6)).toHaveLength(11)
  })
  it('el espejo voltea de izquierda a derecha', () => {
    const [x, y] = copyPoint(copies(1)[0], 50, 50, 20, 30)
    expect(x).toBeCloseTo(80)
    expect(y).toBeCloseTo(30)
  })
  it('conserva la presión en las copias', () => {
    const c = copyEl(stroke('a', [10, 10, 0.3, 20, 10, 0.7]), copies(2)[0], 50, 50, 'b') as Stroke
    expect([c.p[2], c.p[5]]).toEqual([0.3, 0.7])
  })
})

describe('perspectiva y regla', () => {
  it('la línea apunta al punto de fuga', () => {
    const r = railFor({ k: 'perspectiva', mode: 'uno', pts: [[500, 500]], snap: true }, 100, 100, 160, 155)
    const [x, y] = onRail(r, 300, 290)
    expect(x).toBeCloseTo(y)
  })
  it('cerca de un ángulo común se acomoda', () => {
    expect(settleAngle(0.01)).toBe(0)
    expect(settleAngle(0.1)).toBe(0.1)
  })
})

describe('calcar', () => {
  const page: Page = { id: 'p', w: 1000, h: 1414, template: 'blanco', paper: 'blanco', els: [stroke('a', [1, 1, 1])] }
  const start = { els: page.els, layers: layersOf(page), active: BASE }
  const area = { cx: 500, cy: 707, w: 1000, h: 1414 }
  it('pone la foto debajo, bloqueada, y se sigue dibujando en la misma capa', () => {
    const r = addCalco(start, { id: 'foto', w: 2000, h: 1000 }, area)!
    expect(r.layers[0]).toMatchObject({ role: 'calco', lock: true })
    expect(r.active).toBe(BASE)
    expect(calcoOf(r.layers, r.els)!.photo.w).toBeCloseTo(920)
  })
  it('al terminar o exportar solo queda el dibujo', () => {
    const r = addCalco(start, { id: 'foto', w: 10, h: 10 }, area)!
    expect(removeCalco(r).els).toEqual(page.els)
    expect(finished({ ...page, els: r.els, layers: r.layers }).els).toEqual(page.els)
  })
  it('otra foto reemplaza la anterior', () => {
    const r = addCalco(addCalco(start, { id: 'a', w: 10, h: 10 }, area)!, { id: 'b', w: 10, h: 10 }, area)!
    expect(r.layers).toHaveLength(2)
  })
  it('saca líneas en los bordes y nada en lo liso', () => {
    const n = 60
    const px = new Uint8ClampedArray(n * n * 4)
    for (let i = 0; i < n * n; i++) px.set(i % n < 30 ? [60, 60, 60, 255] : [230, 230, 230, 255], i * 4)
    const l = sketch(px, n, n)
    expect(l[30 * n + 5]).toBe(0)
    expect(l[30 * n + 55]).toBe(0)
    expect(l[30 * n + 29]).toBeGreaterThan(100)
  })
})

describe('video', () => {
  it('sigue el orden en que se dibujó y junta las copias', () => {
    const els: El[] = [
      stroke('00000003x', [0, 0, 1, 9, 9, 1]), stroke('00000001y', [0, 0, 1, 90, 90, 1]), stroke('00000001y~0', [0, 0, 1, 90, 90, 1]),
      { t: 'relleno', id: '00000002z', c: '#f00', p: [[0, 0, 9, 0, 9, 9]] },
    ]
    const s = stepsOf({ id: 'p', w: 100, h: 100, template: 'blanco', paper: 'blanco', els })
    expect(s.map((x) => x.els[0].id)).toEqual(['00000001y', '00000002z', '00000003x'])
    expect(s[0].els).toHaveLength(2)
    expect(s[2].to).toBeCloseTo(1)
  })
})

describe('espacios pequeños de una lámina', () => {
  // Un techo de 6 tejas delgadas, una pared grande debajo y otra teja lejos.
  const [w, h] = [90, 60]
  const px = new Uint8ClampedArray(w * h * 4).fill(0)
  const room = (x0: number, y0: number, x1: number, y1: number) => {
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) px.fill(255, (y * w + x) * 4, (y * w + x) * 4 + 4)
  }
  for (let i = 0; i < 6; i++) room(2 + i * 8, 2, 8 + i * 8, 20)
  room(2, 22, 50, 58)
  room(70, 2, 76, 20)
  const at = (m: Uint8Array, x: number, y: number) => m[y * w + x]

  it('se pintan juntos los que están pegados', () => {
    const r = region(px, w, h, 4, 10, 0, 0, { r: 5, line: 2 })!
    expect(r.count).toBe(6)
    expect(at(r.mask, 45, 10)).toBe(1)
    expect(at(r.mask, 25, 40)).toBe(0)
    expect(at(r.mask, 73, 10)).toBe(0)
  })
  it('de cerca se pinta uno solo, y un espacio grande no arrastra a nadie', () => {
    expect(region(px, w, h, 4, 10, 0, 0, { r: 1, line: 2 })!.count).toBe(1)
    const r = region(px, w, h, 25, 40, 0, 0, { r: 5, line: 2 })!
    expect(r.count).toBe(1)
    expect(at(r.mask, 4, 10)).toBe(0)
  })
})
