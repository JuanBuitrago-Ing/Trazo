import { useRef } from 'preact/hooks'
import type { Layer } from '../types'
import { uid } from '../types'
import type { Engine } from '../lib/engine'
import { inLayer, layerId, MAX_LAYERS, mergeDown, nextName } from '../lib/layers'
import { Icon } from './icons'
import { Btn, toast } from './shared'

/** Lista de capas, con la de encima arriba. Flota para poder dibujar mientras está abierta. */
export function LayersPanel({ engine, layers, active, onClose }: { engine: Engine; layers: Layer[]; active: string; onClose(): void }) {
  const dragging = useRef(false)
  const i = layers.findIndex((l) => l.id === active)
  const patch = (id: string, p: Partial<Layer>) => layers.map((l) => (l.id === id ? { ...l, ...p } : l))

  /** Siempre queda al menos una en la que se puede dibujar. */
  const free = layers.filter((l) => !l.lock).length

  const add = () => {
    const l: Layer = { id: uid(), name: nextName(layers), visible: true, opacity: 1 }
    engine.setLayers([...layers.slice(0, i + 1), l, ...layers.slice(i + 1)], undefined, l.id)
  }
  const move = (d: number) => {
    const next = [...layers]
    ;[next[i], next[i + d]] = [next[i + d], next[i]]
    engine.setLayers(next)
  }
  const merge = () => {
    const r = mergeDown(engine.content(), layers, active)
    if (r) engine.setLayers(r.layers, r.els, r.active)
  }
  const remove = () => {
    const had = inLayer(engine.content(), active).length
    const next = layers[i - 1] ?? layers[i + 1]
    engine.setLayers(layers.filter((l) => l.id !== active), engine.content().filter((e) => layerId(e) !== active), next.id)
    if (had) toast('Capa eliminada', 'Deshacer', () => engine.undo())
  }

  return (
    <aside class="layers" aria-label="Capas">
      <header>
        <h2>Capas</h2>
        <Btn icon="mas" label="Agregar capa" disabled={layers.length >= MAX_LAYERS} onClick={add} />
        <Btn icon="cerrar" label="Cerrar capas" onClick={onClose} />
      </header>
      <ul>
        {[...layers].reverse().map((l) => (
          <li key={l.id} class={l.id === active ? 'on' : ''}>
            <Btn icon={l.visible ? 'ojo' : 'ojoNo'} label={l.visible ? `Ocultar ${l.name}` : `Mostrar ${l.name}`} class={l.visible ? '' : 'off'} onClick={() => engine.setLayers(patch(l.id, { visible: !l.visible }))} />
            {l.id === active
              ? <input id="nombre-capa" type="text" aria-label="Nombre de la capa" maxLength={24} value={l.name} onChange={(e) => engine.setLayers(patch(l.id, { name: e.currentTarget.value.trim() || l.name }))} />
              : <button type="button" class="pick" onClick={() => engine.setActive(l.id)}>{l.name}</button>}
            {(l.lock || l.id === active) && (
              <Btn icon={l.lock ? 'candado' : 'candadoNo'} label={l.lock ? `Desbloquear ${l.name}` : `Bloquear ${l.name}`} class={l.lock ? '' : 'off'} disabled={!l.lock && free < 2} onClick={() => engine.setLayers(patch(l.id, { lock: !l.lock }))} />
            )}
          </li>
        ))}
      </ul>
      <label class="slider">
        <span>Opacidad<b>{Math.round(layers[i].opacity * 100)}%</b></span>
        <input
          id="opacidad" type="range" min="10" max="100" step="5" value={Math.round(layers[i].opacity * 100)}
          onInput={(e) => {
            engine.tweakLayers(patch(active, { opacity: +e.currentTarget.value / 100 }), !dragging.current)
            dragging.current = true
          }}
          onChange={() => { dragging.current = false }}
        />
      </label>
      <footer>
        <Btn icon="frente" label="Subir capa" disabled={i === layers.length - 1} onClick={() => move(1)} />
        <Btn icon="fondo" label="Bajar capa" disabled={i === 0} onClick={() => move(-1)} />
        <button type="button" class="btn with-text" disabled={i === 0 || !!layers[i].lock || !!layers[i - 1].lock} onClick={merge}><Icon n="unir" /><span>Unir</span></button>
        <Btn icon="basura" label="Eliminar capa" disabled={layers.length === 1 || (!layers[i].lock && free < 2)} onClick={remove} />
      </footer>
    </aside>
  )
}
