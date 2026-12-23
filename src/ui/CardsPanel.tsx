import type { Card, Side } from '../types'
import { canQuiz, filled, isDue, QUIZ_MIN } from '../lib/study'
import { Face } from './Face'
import { Btn } from './shared'

/** Tarjeta que se está armando. `id` solo si ya existía. */
export interface CardDraft { id?: string; q: Side | null; a: Side | null }

export function CardsPanel(p: {
  cards: Card[]
  draft: CardDraft | null
  onDraft(d: CardDraft | null): void
  onSave(): void
  onDelete(c: Card): void
  onStudy(mode: 'repaso' | 'quiz'): void
  onClose(): void
}) {
  const { cards, draft } = p
  const due = cards.filter((c) => isDue(c)).length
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
          ) : <p>Encierra una pregunta con el lazo y toca “Hacer tarjeta”. Luego encierra la respuesta o escríbela.</p>}
          {!!cards.length && !canQuiz(cards) && <p>El quiz se abre con {QUIZ_MIN} respuestas distintas.</p>}
          {!!cards.length && !due && <p>Vas al día. Practicar no cambia tus fechas, salvo las que falles.</p>}
          <ul>
            {[...cards].reverse().map((c) => (
              <li key={c.id}>
                <button type="button" class="mini" aria-label={`Editar tarjeta${c.q.text ? `: ${c.q.text}` : ''}`} onClick={() => p.onDraft({ id: c.id, q: c.q, a: c.a })}><Face side={c.q} zoom={0.6} /></button>
              </li>
            ))}
          </ul>
        </>
      )}
    </aside>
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
