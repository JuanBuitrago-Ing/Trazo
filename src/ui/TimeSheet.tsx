import { useState } from 'preact/hooks'
import { Clock } from '../lib/clock'
import type { Page } from '../types'
import { Sheet } from './shared'

const QUICK = [0.2, 0.5, 1, 2, 3, 5]
export const seconds = (ms: number) => `${(Math.round(ms / 100) / 10).toLocaleString('es-CO')} s`

/** Cuánto dura un cuadro, o todos. `null` es lo que diga la velocidad. */
export function TimeSheet({ pages, index, fps, onSet, onClose }: { pages: Page[]; index: number; fps: number; onSet(ms: number | null, all: boolean): void; onClose(): void }) {
  const [all, setAll] = useState(false)
  const now = pages[index].ms
  const clock = new Clock(pages.slice(1).map((p, i) => (i === index - 1 ? { ...p, ms: undefined } : p)), fps)
  /** Lo que dura si nadie le pone un tiempo. */
  const base = clock.lasts(index - 1)
  const set = (ms: number | null) => onSet(ms, all)
  return (
    <Sheet title={all ? '¿Cuánto dura cada cuadro?' : `¿Cuánto dura el cuadro ${index}?`} onClose={onClose}>
      <div class="time">
        <output>{seconds(now ?? base)}</output>
        <input id="tiempo" type="range" aria-label="Segundos" min="0.1" max="10" step="0.1" value={(now ?? base) / 1000} onInput={(e) => set(Math.round(+e.currentTarget.value * 1000))} />
        <div class="chips" role="radiogroup" aria-label="Tiempos listos">
          <button type="button" role="radio" aria-checked={now === undefined} onClick={() => set(null)}>Normal</button>
          {QUICK.map((s) => <button type="button" role="radio" key={s} aria-checked={now === s * 1000} onClick={() => set(s * 1000)}>{seconds(s * 1000)}</button>)}
        </div>
        <div class="seg" role="radiogroup" aria-label="A cuáles cuadros">
          <button type="button" role="radio" aria-checked={!all} onClick={() => setAll(false)}>Solo este cuadro</button>
          <button type="button" role="radio" aria-checked={all} onClick={() => { setAll(true); onSet(now ?? null, true) }}>Todos</button>
        </div>
        <p>La animación completa dura <b>{seconds(new Clock(pages.slice(1), fps).ms)}</b></p>
        <button type="button" class="primary" onClick={onClose}>Listo</button>
      </div>
    </Sheet>
  )
}
