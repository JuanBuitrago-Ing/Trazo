import { useEffect, useRef, useState } from 'preact/hooks'
import type { Card } from '../types'
import { canQuiz, grade, isDue, makeQuiz, shuffle, type Grade, type Question } from '../lib/study'
import { Face } from './Face'
import { Icon } from './icons'
import { Btn } from './shared'

export type StudyMode = 'repaso' | 'quiz'
type Props = { title: string; cards: Card[]; mode: StudyMode; onGrade(c: Card): void; onClose(): void }

/** Repaso y quiz a pantalla completa. */
export function Study(p: Props) {
  // La lista se fija al empezar: calificar cambia las fechas y movería las tarjetas a mitad del repaso.
  const cards = useRef(new Map(p.cards.map((c) => [c.id, c])))
  const [round, setRound] = useState<{ mode: StudyMode; only?: string[]; n: number }>({ mode: p.mode, n: 0 })
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null
    box.current?.focus()
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && p.onClose()
    window.addEventListener('keydown', esc)
    return () => {
      window.removeEventListener('keydown', esc)
      before?.focus?.()
    }
  }, [])

  const mark = (id: string, g: Grade) => {
    const next = grade(cards.current.get(id)!, g)
    cards.current.set(id, next)
    p.onGrade(next)
  }
  const all = [...cards.current.values()]
  const again = (mode: StudyMode, only?: string[]) => setRound({ mode, only, n: round.n + 1 })
  const pool = round.only ? all.filter((c) => round.only!.includes(c.id)) : all
  const shared = { mark, again, close: p.onClose, title: p.title, quizable: canQuiz(all) }
  return (
    <div class="study" role="dialog" aria-modal="true" aria-label={round.mode === 'quiz' ? 'Quiz' : 'Repaso'} tabIndex={-1} ref={box}>
      {round.mode === 'quiz' ? <Quiz key={round.n} cards={all} {...shared} /> : <Review key={round.n} cards={pool} chosen={!!round.only} {...shared} />}
    </div>
  )
}

interface Shared {
  cards: Card[]
  title: string
  quizable: boolean
  mark(id: string, g: Grade): void
  again(mode: StudyMode, only?: string[]): void
  close(): void
}

function Top({ title, done, total, close }: { title: string; done: number; total: number; close(): void }) {
  return (
    <header>
      <Btn icon="cerrar" label="Terminar" onClick={close} />
      <div class="study-bar" role="progressbar" aria-label={title} aria-valuemin={0} aria-valuemax={total} aria-valuenow={done}><i style={{ width: `${total ? (done / total) * 100 : 0}%` }} /></div>
      <span>{done} / {total}</span>
    </header>
  )
}

function Review({ cards, chosen, title, quizable, mark, again, close }: Shared & { chosen: boolean }) {
  const [queue, setQueue] = useState(() => {
    const due = cards.filter((c) => isDue(c))
    return shuffle(chosen || !due.length ? cards : due)
  })
  const [total] = useState(queue.length)
  const [turn, setTurn] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const failed = useRef(new Set<string>())
  const card = queue[0]

  const answer = (g: Grade) => {
    if (!card || !flipped) return
    mark(card.id, g)
    if (g === 'no') failed.current.add(card.id)
    const rest = queue.slice(1)
    // La que no supo vuelve un poco más adelante, hasta que le salga.
    setQueue(g === 'no' ? [...rest.slice(0, 4), card, ...rest.slice(4)] : rest)
    setFlipped(false)
    setTurn(turn + 1)
  }
  const keys = useRef((_: KeyboardEvent) => undefined as void)
  keys.current = (e) => {
    const g = ({ 1: 'no', 2: 'casi', 3: 'si' } as Record<string, Grade>)[e.key]
    if (g) answer(g)
    else if (e.key === ' ' && !(e.target as HTMLElement).closest('button')) setFlipped(!flipped)
  }
  useEffect(() => {
    const f = (e: KeyboardEvent) => keys.current(e)
    window.addEventListener('keydown', f)
    return () => window.removeEventListener('keydown', f)
  }, [])

  if (!card) {
    const n = failed.current.size
    return (
      <>
        <Top title={title} done={total} total={total} close={close} />
        <div class="study-end">
          <h2>{n ? 'Repaso terminado' : 'Te las sabías todas'}</h2>
          <p>{total === 1 ? 'Repasaste 1 tarjeta.' : `Repasaste ${total} tarjetas.`}{n ? ` ${n === 1 ? 'Una te costó' : `${n} te costaron`} y volverá${n === 1 ? '' : 'n'} mañana.` : ''}</p>
          <div class="study-go">
            <button type="button" class="primary" onClick={close}>Listo</button>
            {quizable && <button type="button" class="secondary" onClick={() => again('quiz')}>Hacer un quiz</button>}
          </div>
        </div>
      </>
    )
  }
  return (
    <>
      <Top title={title} done={total - queue.length} total={total} close={close} />
      <div class="study-main">
        <button type="button" key={turn} class={`flip ${flipped ? 'turned' : ''}`} aria-label={flipped ? 'Ver la pregunta' : 'Ver la respuesta'} onClick={() => setFlipped(!flipped)}>
          <span class="card front" aria-hidden={flipped}><Face side={card.q} /></span>
          <span class="card back" aria-hidden={!flipped}><Face side={card.a} /></span>
        </button>
      </div>
      <footer class={flipped ? '' : 'waiting'}>
        {flipped ? (
          <>
            <button type="button" class="g-no" onClick={() => answer('no')}>No la sabía</button>
            <button type="button" class="g-casi" onClick={() => answer('casi')}>Casi</button>
            <button type="button" class="g-si" onClick={() => answer('si')}>La sabía</button>
          </>
        ) : <button type="button" class="primary" onClick={() => setFlipped(true)}>Ver respuesta</button>}
      </footer>
    </>
  )
}

function Quiz({ cards, title, mark, again, close }: Shared) {
  const [list] = useState<Question[]>(() => makeQuiz(cards))
  const [i, setI] = useState(0)
  const [picked, setPicked] = useState<number | null>(null)
  const [wrong, setWrong] = useState<string[]>([])
  const q = list[i]

  const choose = (k: number) => {
    if (picked !== null) return
    setPicked(k)
    if (k !== q.right) {
      setWrong([...wrong, q.card.id])
      mark(q.card.id, 'no')
    }
  }
  if (!q) {
    const good = list.length - wrong.length
    return (
      <>
        <Top title={title} done={list.length} total={list.length} close={close} />
        <div class="study-end">
          <h2>{good} de {list.length}</h2>
          <p>{!wrong.length ? 'Todas correctas.' : wrong.length === 1 ? 'La que fallaste quedó lista para repasar.' : `Las ${wrong.length} que fallaste quedaron listas para repasar.`}</p>
          <div class="study-go">
            {wrong.length
              ? <button type="button" class="primary" onClick={() => again('repaso', wrong)}>{wrong.length === 1 ? 'Repasarla' : 'Repasarlas'}</button>
              : <button type="button" class="primary" onClick={close}>Listo</button>}
            <button type="button" class="secondary" onClick={() => again('quiz')}>Otro quiz</button>
          </div>
        </div>
      </>
    )
  }
  return (
    <>
      <Top title={title} done={i} total={list.length} close={close} />
      <div class="study-main quiz" key={i}>
        <div class="card front"><Face side={q.card.q} /></div>
        <div class="options-grid">
          {q.options.map((o, k) => {
            const state = picked === null ? '' : k === q.right ? 'right' : k === picked ? 'wrong' : 'dim'
            return (
              <button type="button" key={k} class={`option ${state}`} aria-disabled={picked !== null} onClick={() => choose(k)}>
                <Face side={o} zoom={0.9} />
                {(state === 'right' || state === 'wrong') && <b class="mark" role="img" aria-label={state === 'right' ? 'Correcta' : 'Incorrecta'}><Icon n={state === 'right' ? 'listo' : 'cerrar'} /></b>}
              </button>
            )
          })}
        </div>
      </div>
      <footer class="waiting">
        {picked !== null && <button type="button" class="primary" onClick={() => { setPicked(null); setI(i + 1) }}>{i === list.length - 1 ? 'Ver resultado' : 'Siguiente'}</button>}
      </footer>
    </>
  )
}
