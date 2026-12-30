import { useState } from 'preact/hooks'
import type { Notebook, PageSize } from '../types'
import { PAGE_SIZES } from '../types'
import { Cover, COVER_COLORS, PATTERNS } from './covers'
import { PLACES } from './lugares'
import { ENDLESS } from '../lib/view'
import { kindOf } from '../lib/library'
import { NotebookCover } from './NotebookCover'
import { PaperPicker } from './PaperPicker'
import { Later, Sheet } from './shared'

export type Draft = Pick<Notebook, 'title' | 'pattern' | 'color' | 'template' | 'paper' | 'size'>

export function NotebookForm({ initial, editing, onClose, onSave }: { initial: Draft; editing?: Notebook; onClose(): void; onSave(d: Draft): void }) {
  const [d, set] = useState(initial)
  const up = (p: Partial<Draft>) => set((x) => ({ ...x, ...p }))
  const size = PAGE_SIZES[d.size]
  /** En Dibujo la portada es el propio dibujo: solo cambian el título y el color. */
  const drawn = !!editing && kindOf(editing) !== 'notas'
  // El botón no depende de enviar el formulario: un marco aislado, como la vista previa, no lo permite.
  const done = () => onSave({ ...d, title: d.title.trim() || 'Sin título' })
  return (
    <Sheet title={drawn ? 'Personalizar dibujo' : editing ? 'Personalizar cuaderno' : 'Nuevo cuaderno'} onClose={onClose} wide>
      <form class="nb-form" onSubmit={(e) => { e.preventDefault(); done() }}>
        <div class="nb-preview">
          {drawn ? <NotebookCover n={{ ...editing!, title: d.title, color: d.color }} /> : <Cover pattern={d.pattern} color={d.color} title={d.title} />}
          {!drawn && PLACES[d.pattern] && <p><b>{PLACES[d.pattern].name}</b>{PLACES[d.pattern].region}</p>}
        </div>
        <div class="nb-fields">
          <label class="field">
            <span class="field-name">Título</span>
            <input id="nb-title" type="text" value={d.title} maxLength={60} placeholder="Matemáticas, bocetos, ideas" onInput={(e) => up({ title: e.currentTarget.value })} />
          </label>
          <div class="field">
            <span class="field-name">{!drawn && PLACES[d.pattern] ? 'Color del lomo' : 'Color'}</span>
            <div class="swatches" role="radiogroup" aria-label="Color de la portada">
              {Object.entries(COVER_COLORS).map(([k, c]) => (
                <button type="button" role="radio" aria-checked={d.color === k} aria-label={c.name} title={c.name} key={k} style={{ background: `linear-gradient(135deg, ${c.base} 58%, ${c.b} 58%)` }} onClick={() => up({ color: k })} />
              ))}
            </div>
          </div>
          {!drawn && <><div class="field">
            <span class="field-name">Lugares de Colombia</span>
            <div class="patterns places" role="radiogroup" aria-label="Portadas de lugares de Colombia">
              {Object.entries(PLACES).map(([k, p]) => (
                <button type="button" role="radio" aria-checked={d.pattern === k} aria-label={`${p.name}, ${p.region}`} title={p.name} key={k} onClick={() => up({ pattern: k })}>
                  <Cover pattern={k} color={d.color} big="chica" />
                </button>
              ))}
            </div>
          </div>
          <Later h={120}><div class="field">
            <span class="field-name">Estampados</span>
            <div class="patterns" role="radiogroup" aria-label="Portadas con estampado">
              {Object.entries(PATTERNS).map(([k, name]) => (
                <button type="button" role="radio" aria-checked={d.pattern === k} aria-label={name} title={name} key={k} onClick={() => up({ pattern: k })}>
                  <Cover pattern={k} color={d.color} />
                </button>
              ))}
            </div>
          </div></Later>
          </>}
          {!editing && (
            <>
              <div class="field">
                <span class="field-name">Forma de la hoja</span>
                <div class="sizes" role="radiogroup" aria-label="Forma de la hoja">
                  {(Object.keys(PAGE_SIZES) as PageSize[]).map((k) => (
                    <button type="button" role="radio" aria-checked={d.size === k} key={k} onClick={() => up({ size: k, ...(k === 'infinita' && !ENDLESS.includes(d.template) ? { template: 'puntos' } : {}) })}>
                      <i class={k === 'infinita' ? 'endless' : ''} style={{ width: `${PAGE_SIZES[k].w / 60}px`, height: `${PAGE_SIZES[k].h / 60}px` }} />{PAGE_SIZES[k].name}
                    </button>
                  ))}
                </div>
              </div>
              <Later h={420}><PaperPicker only={d.size === 'infinita' ? ENDLESS : undefined} template={d.template} paper={d.paper} w={size.w} h={size.h} onChange={(template, paper) => up({ template, paper })} /></Later>
            </>
          )}
        </div>
        <footer><button type="button" class="primary" onClick={done}>{editing ? 'Guardar cambios' : 'Crear cuaderno'}</button></footer>
      </form>
    </Sheet>
  )
}
