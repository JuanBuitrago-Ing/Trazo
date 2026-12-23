import type { Card, Side } from '../types'

/** Días hasta volver a ver una tarjeta, según cuántas veces seguidas se supo. */
export const WAITS = [0, 1, 3, 7, 16, 35, 80]
export type Grade = 'no' | 'casi' | 'si'

const DAY = 864e5
const morning = (t: number) => new Date(t).setHours(0, 0, 0, 0)
/** El mediodía evita que un cambio de hora mueva la tarjeta de día. */
const inDays = (now: number, n: number) => morning(morning(now) + n * DAY + DAY / 2)

export const isDue = (c: Card, now = Date.now()) => c.due <= now

export function grade(c: Card, g: Grade, now = Date.now()): Card {
  if (g === 'no') return { ...c, step: 0, due: now }
  // Practicar antes de tiempo no aleja la tarjeta: aún no se sabe si la recordará.
  if (!isDue(c, now)) return g === 'si' ? c : { ...c, due: Math.min(c.due, inDays(now, 1)) }
  const step = g === 'si' ? Math.min(WAITS.length - 1, c.step + 1) : Math.max(1, c.step)
  return { ...c, step, due: inDays(now, g === 'si' ? WAITS[step] : 1) }
}

export const filled = (s: Side | null | undefined): s is Side => !!s && !!(s.els?.length || s.text?.trim())

const plain = (s: string) => s.normalize('NFC').trim().toLowerCase().replace(/\s+/g, ' ')
export const sideKey = (s: Side) => (s.els ? 'd:' + s.els.map((e) => e.id).join() : 't:' + plain(s.text ?? ''))

export function shuffle<T>(l: T[], rnd = Math.random): T[] {
  const a = [...l]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

export interface Question { card: Card; options: Side[]; right: number }

/** Mínimo de respuestas distintas para que el quiz tenga gracia. */
export const QUIZ_MIN = 3
export const canQuiz = (cards: Card[]) => new Set(cards.map((c) => sideKey(c.a))).size >= QUIZ_MIN

/** Preguntas de opción múltiple: las otras respuestas salen de las demás tarjetas. */
export function makeQuiz(cards: Card[], max = 10, rnd = Math.random): Question[] {
  if (!canQuiz(cards)) return []
  return shuffle(cards, rnd).slice(0, max).map((card) => {
    const others = new Map<string, Side>()
    for (const c of shuffle(cards, rnd)) others.set(sideKey(c.a), c.a)
    others.delete(sideKey(card.a))
    // Si una pregunta repetida tiene dos respuestas, la otra también es correcta y no sirve de trampa.
    for (const c of cards) if (c.id !== card.id && sideKey(c.q) === sideKey(card.q)) others.delete(sideKey(c.a))
    // Primero las del mismo tipo: una sola respuesta a mano entre textos se delata.
    const same = (s: Side) => (!!s.els === !!card.a.els ? 0 : 1)
    const wrong = [...others.values()].sort((a, b) => same(a) - same(b)).slice(0, 3)
    const options = shuffle([card.a, ...wrong], rnd)
    return { card, options, right: options.indexOf(card.a) }
  }).filter((q) => q.options.length > 1)
}
