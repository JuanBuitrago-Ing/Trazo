import type { El, ImageEl, Page, Reel } from '../types'

/** Velocidad normal, en cuadros por segundo. Los tiempos de un personaje se guardan a esta velocidad. */
export const NORMAL = 10

type Moving = ImageEl & { reel: Reel }
export const isReel = (e: El): e is Moving => e.t === 'imagen' && !!e.reel
export const hasReel = (p: Pick<Page, 'els'>) => p.els.some(isReel)

/** Lo que tarda un personaje en dar una vuelta, a velocidad normal. */
export const lapOf = (r: Reel) => r.ms.reduce((a, b) => a + b, 0)

/** Qué dibujo del personaje toca. Sin tiempo, el que lo muestra mejor quieto. */
export function cellAt(r: Reel, t?: number) {
  const last = r.ms.length - 1
  if (t === undefined) return r.once ? last : 0
  const lap = lapOf(r)
  if (r.once && t >= lap) return last
  let left = ((t % lap) + lap) % lap
  for (let i = 0; i < last; i++) if ((left -= r.ms[i]) < 0) return i
  return last
}

/** Dónde está el dibujo `i` en la imagen, y dónde va dentro del personaje (en partes de 1). */
export function cellBox(r: Reel, i: number) {
  const { cols, cw, ch, spot } = r
  return { sx: (i % cols) * cw, sy: Math.floor(i / cols) * ch, sw: cw, sh: ch, x: spot?.at[i * 2] ?? 0, y: spot?.at[i * 2 + 1] ?? 0, w: spot?.w ?? 1, h: spot?.h ?? 1 }
}

/** Cuánto falta para que el personaje cambie de dibujo. */
export function untilNext(r: Reel, t: number) {
  const lap = lapOf(r)
  if (r.ms.length < 2 || (r.once && t >= lap - r.ms[r.ms.length - 1])) return Infinity
  let left = ((t % lap) + lap) % lap
  // Al borde mismo entre dos dibujos ya cuenta el que sigue.
  for (const ms of r.ms) if ((left -= ms) < -1e-6) return -left
  return r.ms[0]
}

/** Dice qué se ve en cada momento de una animación: el cuadro y el dibujo de cada personaje. */
export class Clock {
  readonly ms: number
  private rate: number
  private starts: number[] = []
  /** Primer cuadro seguido en el que está cada personaje. */
  private since: Map<string, number>[]
  private always = new Set<string>()

  constructor(private frames: Page[], fps: number, private back?: Page) {
    this.rate = fps / NORMAL
    this.since = []
    const has = frames.map((p) => new Set(p.els.filter(isReel).map((e) => e.id)))
    has.forEach((ids, i) => {
      const from = new Map<string, number>()
      for (const id of ids) {
        from.set(id, this.since[i - 1]?.get(id) ?? i)
        if (has.every((s) => s.has(id))) this.always.add(id)
      }
      this.since.push(from)
    })
    let t = 0
    frames.forEach((_, i) => {
      this.starts.push(t)
      t += this.lasts(i)
    })
    this.ms = t
  }

  /**
   * Lo que dura un cuadro. Si un personaje está solo en ese, alcanza para que se mueva completo;
   * si sigue en el de al lado, cada cuadro dura lo normal.
   */
  lasts(i: number) {
    const p = this.frames[i]
    if (p.ms) return p.ms
    const alone = p.els.filter(isReel).filter((e) => !this.since[i - 1]?.has(e.id) && !this.since[i + 1]?.has(e.id))
    return Math.max(1000 / (this.rate * NORMAL), ...alone.map((e) => lapOf(e.reel) / this.rate))
  }

  at(t: number) {
    const now = t % this.ms
    let i = this.frames.length - 1
    while (i > 0 && this.starts[i] > now + 1e-6) i--
    return i
  }

  /** Tiempo propio de un personaje. Si está en toda la animación, no se corta al volver a empezar. */
  phase(e: Moving, t: number) {
    const now = t % this.ms
    const from = this.since[this.at(t)].get(e.id)
    const whole = from === undefined || this.always.has(e.id)
    return (whole ? (e.reel.once ? now : t) : now - this.starts[from]) * this.rate
  }

  /** Cuándo cambia algo de lo que se ve. */
  next(t: number) {
    const i = this.at(t)
    const now = t % this.ms
    let wait = this.starts[i] + this.lasts(i) - now
    for (const e of [...this.frames[i].els, ...(this.back?.els ?? [])]) if (isReel(e)) wait = Math.min(wait, untilNext(e.reel, this.phase(e, t)) / this.rate)
    return t + Math.max(1, wait)
  }
}
