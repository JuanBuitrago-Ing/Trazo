import type { Recording } from '../types'
import { clock, type Player } from '../lib/audio'
import { Icon } from './icons'
import { Btn } from './shared'

const RATES = [1, 1.25, 1.5, 2]

export function AudioPanel(p: {
  list: Recording[]
  player: Player
  recording: number | null
  onRecord(): void
  onStop(): void
  onPlay(r: Recording): void
  onDelete(r: Recording): void
  onRename(r: Recording, name: string): void
  onClose(): void
}) {
  const { player } = p
  return (
    <aside class="layers audio" aria-label="Audio">
      <header>
        <h2>Audio</h2>
        <Btn icon="cerrar" label="Cerrar audio" onClick={p.onClose} />
      </header>
      {p.recording === null
        ? <button type="button" class="record" onClick={p.onRecord}><i />Grabar</button>
        : <button type="button" class="record live" onClick={p.onStop}><i />Detener<b>{clock(p.recording)}</b></button>}
      {!p.list.length && p.recording === null && <p>Graba la clase mientras escribes. Al escucharla verás qué anotabas en cada momento.</p>}
      <ul>
        {[...p.list].reverse().map((r) => {
          const open = player.id === r.id
          return (
            <li key={r.id} class={open ? 'on' : ''}>
              <div class="rec-row">
                <Btn icon={open && player.playing ? 'pausa' : 'tocar'} fill label={open && player.playing ? 'Pausar' : `Escuchar ${r.name}`} disabled={p.recording !== null} onClick={() => p.onPlay(r)} />
                <input type="text" id={`rec-${r.id}`} aria-label="Nombre de la grabación" maxLength={40} value={r.name} onChange={(e) => p.onRename(r, e.currentTarget.value.trim() || r.name)} />
                <span>{clock(r.ms)}</span>
              </div>
              {open && (
                <div class="rec-play">
                  <input type="range" id="audio-pos" aria-label="Posición" min="0" max={Math.max(1, r.ms)} step="100" value={Math.min(r.ms, player.ms)} onInput={(e) => player.seek(+e.currentTarget.value)} />
                  <div>
                    <span>{clock(player.ms)}</span>
                    <button type="button" class="rate" aria-label="Velocidad" onClick={() => { player.rate = RATES[(RATES.indexOf(player.rate) + 1) % RATES.length] }}>{String(player.rate).replace('.', ',')}×</button>
                    <button type="button" class="rate del" onClick={() => p.onDelete(r)}><Icon n="basura" />Eliminar</button>
                  </div>
                </div>
              )}
            </li>
          )
        })}
      </ul>
    </aside>
  )
}
