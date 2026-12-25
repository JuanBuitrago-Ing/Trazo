import { useEffect, useRef } from 'preact/hooks'
import type { Page } from '../types'
import { Clock, hasReel } from '../lib/clock'
import { Icon } from './icons'
import { PageThumb } from './PageThumb'
import { Btn } from './shared'
import { seconds } from './TimeSheet'

/** Tira de cuadros de una animación. `pages[0]` es el fondo. */
export function AnimBar({ pages, index, fps, playing, onPlay, onGo, onAdd, onCopy, onRemove, onMagic, onVideo, onTime }: {
  pages: Page[]
  index: number
  fps: number
  playing: boolean
  onPlay(): void
  onGo(i: number): void
  onAdd(): void
  onCopy(): void
  onRemove(): void
  onMagic(): void
  onVideo(): void
  onTime(): void
}) {
  const list = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = list.current?.querySelector<HTMLElement>('[aria-current]')
    if (el && list.current) list.current.scrollLeft = el.offsetLeft - list.current.clientWidth / 2 + el.offsetWidth / 2
  }, [index, pages.length])
  const clock = new Clock(pages.slice(1), fps)
  return (
    <div class="anim" role="toolbar" aria-label="Animación">
      <button type="button" class={`play ${playing ? 'on' : ''}`} aria-label={playing ? 'Parar' : 'Ver la animación'} onClick={onPlay}><Icon n={playing ? 'pausa' : 'tocar'} fill={!playing} /></button>
      <div class="cels" ref={list}>
        {pages.map((p, i) => (
          <button type="button" key={p.id} class={i ? 'cel' : 'cel fondo'} aria-current={i === index || undefined} aria-label={i ? `Cuadro ${i}` : 'Fondo'} onClick={() => (i && i === index ? onTime() : onGo(i))}>
            <PageThumb page={p} size={120} /><span>{i || 'Fondo'}</span>{!!i && (p.ms || hasReel(p)) && <em>{seconds(clock.lasts(i - 1))}</em>}{hasReel(p) && <i><Icon n="personaje" /></i>}
          </button>
        ))}
        <button type="button" class="cel add" aria-label="Agregar cuadro" onClick={onAdd}><Icon n="mas" /></button>
      </div>
      <div class="anim-end">
        <Btn icon="reloj" label="Cuánto dura este cuadro" class="wide-only" disabled={index === 0} onClick={onTime} />
        <Btn icon="duplicar" label="Repetir este cuadro" disabled={index === 0} onClick={onCopy} />
        <Btn icon="basura" label="Borrar este cuadro" class="wide-only" disabled={index === 0} onClick={onRemove} />
        <Btn icon="pelicula" label="Hacer video" class="wide-only" onClick={onVideo} />
        <button type="button" class="btn magic" onClick={onMagic}><Icon n="varita" /><span>Dar vida</span></button>
      </div>
    </div>
  )
}
