import { describe, expect, it } from 'vitest'
import { canQuiz, grade, isDue, makeQuiz, sideKey, WAITS } from '../src/lib/study'
import type { Card, Side, Stroke } from '../src/types'

const now = new Date(2026, 11, 23, 15, 30).getTime()
const day = (n: number) => new Date(2026, 11, 23 + n).getTime()
const card = (id: string, q: Side, a: Side, p: Partial<Card> = {}): Card => ({ id, q, a, step: 0, due: 0, created: 0, ...p })
const ink = (id: string): Side => ({ els: [{ t: 'trazo', id, tool: 'pluma', c: '#000000', w: 5, p: [0, 0, 1] } as Stroke] })

describe('repaso', () => {
  it('cada acierto aleja más la tarjeta', () => {
    let c = card('a', { text: 'x' }, { text: 'y' })
    let t = now
    for (const w of WAITS.slice(1)) {
      c = grade(c, 'si', t)
      expect(Math.round((c.due - new Date(t).setHours(0, 0, 0, 0)) / 864e5)).toBe(w)
      t = c.due + 1000
    }
    expect(grade(c, 'si', t).step).toBe(WAITS.length - 1)
  })
  it('fallar la devuelve al comienzo y casi la deja para mañana', () => {
    const c = card('a', { text: 'x' }, { text: 'y' }, { step: 4 })
    expect(grade(c, 'no', now)).toMatchObject({ step: 0, due: now })
    expect(grade(c, 'casi', now)).toMatchObject({ step: 4, due: day(1) })
  })
  it('se ve desde la mañana del día que toca', () => {
    const c = grade(card('a', { text: 'x' }, { text: 'y' }), 'si', now)
    expect(isDue(c, day(1) - 1)).toBe(false)
    expect(isDue(c, day(1))).toBe(true)
  })
  it('practicar antes de tiempo no la aleja', () => {
    const c = card('a', { text: 'x' }, { text: 'y' }, { step: 3, due: day(5) })
    expect(grade(c, 'si', now)).toEqual(c)
    expect(grade(c, 'casi', now).due).toBe(day(1))
    expect(grade(c, 'no', now).step).toBe(0)
  })
})

describe('quiz', () => {
  const list = ['uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis'].map((t, i) => card(t, { text: `¿${i}?` }, { text: t }))
  it('la correcta siempre está, una sola vez', () => {
    for (let k = 0; k < 40; k++) for (const q of makeQuiz(list)) {
      expect(q.options).toHaveLength(4)
      expect(new Set(q.options.map(sideKey)).size).toBe(4)
      expect(q.options[q.right]).toBe(q.card.a)
    }
  })
  it('respuestas iguales no cuentan como opciones distintas', () => {
    const same = [card('1', { text: 'a' }, { text: 'Bogotá' }), card('2', { text: 'b' }, { text: ' bogotá ' }), card('3', { text: 'c' }, { text: 'Cali' })]
    expect(canQuiz(same)).toBe(false)
    expect(makeQuiz(same)).toEqual([])
  })
  it('la otra respuesta de una pregunta repetida no aparece como trampa', () => {
    const l = [...list, card('x', { text: '¿0?' }, { text: 'también' })]
    for (let k = 0; k < 40; k++) {
      const q = makeQuiz(l).find((x) => x.card.id === 'uno')!
      expect(q.options.map((o) => o.text)).not.toContain('también')
    }
  })
  it('prefiere opciones a mano si la respuesta es a mano', () => {
    const l = [...list, ...['i', 'j', 'k', 'l'].map((t) => card(t, { text: t }, ink(t)))]
    const q = makeQuiz(l, 10).find((x) => x.card.a.els)!
    expect(q.options.every((o) => o.els)).toBe(true)
  })
})
