import { useEffect, useRef } from 'preact/hooks'
import { pose, along, MOTIONS, type Motion } from '../lib/motion'
import { PERSONAJES } from '../lib/personajes'
import { stickerUrl } from '../lib/stickers'
import { Icon } from './icons'
import { Sheet } from './shared'

const PATH = Array.from({ length: 40 }, (_, i) => [12 + i * 2.4, 42 - Math.sin(i / 6) * 17, 1]).flat()
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches

/** Cada tarjeta muestra el movimiento con las mismas cuentas que hacen los cuadros. */
function Demo({ m }: { m: Motion }) {
  const el = useRef<SVGGElement>(null)
  useEffect(() => {
    const n = MOTIONS[m].frames
    const path = along(PATH, n)
    const b = { x0: 42, y0: 30, x1: 78, y1: 62 }
    const step = (i: number) => {
      const p = pose(m, i, n, b, 120, m === 'camino' ? path : undefined)
      const k = m === 'temblar' ? 0.35 : m === 'saltar' ? 0.34 : 1
      el.current?.setAttribute('transform', `translate(${p.dx * k} ${p.dy * k}) rotate(${(p.r * 180) / Math.PI} ${p.ox} ${p.oy}) translate(${p.ox * (1 - p.s)} ${p.oy * (1 - p.s)}) scale(${p.s})`)
    }
    let i = 3
    step(i)
    if (calm) return
    const t = setInterval(() => step((i = (i + 1) % n)), 90)
    return () => clearInterval(t)
  }, [])
  return (
    <svg viewBox="0 0 120 80" aria-hidden="true">
      {m === 'camino' && <path d={'M' + along(PATH, 20).map((p) => p.join(' ')).join('L')} fill="none" stroke="#2f55d4" stroke-width="2" stroke-dasharray="4 4" />}
      <g ref={el}><path d="M60 29L65.500 40.500L78 42L68.700 50.500L71.200 63L60 56.800L48.800 63L51.300 50.500L42 42L54.500 40.500Z" fill="#ffc531" stroke="#1a2238" stroke-width="2.200" stroke-linejoin="round" /><path d="M56 47v1.500M64 47v1.500M57 53Q60 55.500 63 53" fill="none" stroke="#1a2238" stroke-width="2" stroke-linecap="round" /></g>
    </svg>
  )
}

export function MotionSheet({ onPick, onClose }: { onPick(m: Motion): void; onClose(): void }) {
  return (
    <Sheet title="¿Cómo se mueve?" onClose={onClose} wide>
      <div class="draw-tiles motions">
        {(Object.keys(MOTIONS) as Motion[]).map((m) => (
          <button type="button" key={m} onClick={() => onPick(m)}><Demo m={m} /><span><b>{MOTIONS[m].name}</b>{MOTIONS[m].hint}</span></button>
        ))}
      </div>
    </Sheet>
  )
}

/** Con qué empezar una animación, o qué agregarle. */
export function CastSheet({ title, blank, onHelp, onPick, onClose }: { title: string; blank?: boolean; onHelp?(): void; onPick(key: string | null): void; onClose(): void }) {
  return (
    <Sheet title={title} onClose={onClose} wide>
      {onHelp && <button type="button" class="how" onClick={onHelp}><Icon n="ayuda" />Ver cómo se anima</button>}
      <div class="cast">
        {blank && <button type="button" class="own" onClick={() => onPick(null)}><Icon n="editar" /><b>Mi propio dibujo</b><span>Empiezas en una hoja en blanco</span></button>}
        {Object.entries(PERSONAJES).filter(([, s]) => !s.second).map(([k, s]) => (
          <button type="button" key={k} onClick={() => onPick(k)}><img src={stickerUrl(k)} alt="" draggable={false} /><b>{s.name}</b></button>
        ))}
      </div>
    </Sheet>
  )
}
