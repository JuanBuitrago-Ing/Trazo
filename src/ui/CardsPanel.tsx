import { useState } from 'preact/hooks'
import type { Card, Side } from '../types'
import { canQuiz, filled, isDue, QUIZ_MIN } from '../lib/study'
import { Face } from './Face'
import { Btn } from './shared'

const example = (id: string, q: string, a: string): Card => ({ id, q: { text: q }, a: { text: a }, step: 0, due: 0, created: 0 })
/** Solo para mostrar cómo funciona: no se guardan. */
export const EXAMPLE = [
  example('1', '¿Cuál es la capital de Boyacá?', 'Tunja'),
  example('2', '¿Qué río llega al mar en Barranquilla?', 'El Magdalena'),
  example('3', '¿Dónde se ven las ballenas jorobadas?', 'En Nuquí, Chocó'),
  example('4', '¿Qué planta guarda el agua en el páramo?', 'El frailejón'),
]

/** Tarjeta que se está armando. `id` solo si ya existía. */
export interface CardDraft { id?: string; q: Side | null; a: Side | null }

export function CardsPanel(p: {
  cards: Card[]
  draft: CardDraft | null
  onDraft(d: CardDraft | null): void
  onSave(): void
  onDelete(c: Card): void
  onStudy(mode: 'repaso' | 'quiz'): void
  onExample(): void
  onLasso(): void
  onClose(): void
}) {
  const { cards, draft } = p
  const due = cards.filter((c) => isDue(c)).length
  const [help, setHelp] = useState(false)
  const editing = draft?.id && cards.find((c) => c.id === draft.id)
  return (
    <aside class="layers cards" aria-label="Estudio">
      <header>
        <h2>{draft ? (draft.id ? 'Editar tarjeta' : 'Nueva tarjeta') : 'Estudio'}</h2>
        {!draft && <Btn icon="mas" label="Nueva tarjeta" onClick={() => p.onDraft({ q: null, a: null })} />}
        <Btn icon="cerrar" label="Cerrar estudio" onClick={p.onClose} />
      </header>
      {draft ? (
        <>
          <Slot name="Pregunta" id="tarjeta-pregunta" side={draft.q} onChange={(q) => p.onDraft({ ...draft, q })} />
          <Slot name="Respuesta" id="tarjeta-respuesta" side={draft.a} onChange={(a) => p.onDraft({ ...draft, a })} />
          <footer>
            {editing && <Btn icon="basura" label="Eliminar tarjeta" class="del" onClick={() => p.onDelete(editing)} />}
            <button type="button" class="secondary" onClick={() => p.onDraft(null)}>Cancelar</button>
            <button type="button" class="primary" disabled={!filled(draft.q) || !filled(draft.a)} onClick={p.onSave}>Guardar</button>
          </footer>
        </>
      ) : (
        <>
          {cards.length ? (
            <div class="study-go">
              <button type="button" class="primary" onClick={() => p.onStudy('repaso')}>{due ? `Repasar ${due}` : 'Practicar'}</button>
              <button type="button" class="secondary" disabled={!canQuiz(cards)} onClick={() => p.onStudy('quiz')}>Quiz</button>
            </div>
          ) : null}
          {(!cards.length || help) && <Steps {...p} />}
          {!help && !!cards.length && !canQuiz(cards) && <p>El quiz se abre con {QUIZ_MIN} respuestas distintas.</p>}
          {!help && !!cards.length && !due && <p>Vas al día. Practicar no cambia tus fechas, salvo las que falles.</p>}
          {!help && <ul>
            {[...cards].reverse().map((c) => (
              <li key={c.id}>
                <button type="button" class="mini" aria-label={`Editar tarjeta${c.q.text ? `: ${c.q.text}` : ''}`} onClick={() => p.onDraft({ id: c.id, q: c.q, a: c.a })}><Face side={c.q} zoom={0.6} /></button>
              </li>
            ))}
          </ul>}
          {!!cards.length && <button type="button" class="how" aria-expanded={help} onClick={() => setHelp(!help)}>{help ? 'Ocultar ayuda' : 'Cómo funciona'}</button>}
        </>
      )}
    </aside>
  )
}

function Steps({ onLasso, onExample }: { onLasso(): void; onExample(): void }) {
  return (
    <div class="steps">
      <ol>
        <li>En tu hoja, encierra una pregunta con el lazo y toca <b>Hacer tarjeta</b>.</li>
        <li>Encierra la respuesta y toca <b>Usar como respuesta</b>. También puedes escribirla.</li>
        <li>Guarda. Al repasar verás la pregunta, y la respuesta al voltear la tarjeta.</li>
      </ol>
      <div class="study-go">
        <button type="button" class="primary" onClick={onLasso}>Usar el lazo</button>
        <button type="button" class="secondary" onClick={onExample}>Ver ejemplo</button>
      </div>
    </div>
  )
}

function Slot({ name, id, side, onChange }: { name: string; id: string; side: Side | null; onChange(s: Side | null): void }) {
  return (
    <div class="slot">
      <label for={id}>{name}</label>
      {side?.els ? (
        <div class="mini">
          <Face side={side} zoom={0.8} />
          <Btn icon="cerrar" label={`Quitar ${name.toLowerCase()}`} onClick={() => onChange(null)} />
        </div>
      ) : (
        <textarea id={id} rows={2} maxLength={600} placeholder="Escríbela, o enciérrala con el lazo" value={side?.text ?? ''} onInput={(e) => onChange({ text: e.currentTarget.value })} />
      )}
    </div>
  )
}
