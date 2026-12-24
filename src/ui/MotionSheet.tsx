import { useEffect, useRef } from 'preact/hooks'
import { pose, along, MOTIONS, type Motion } from '../lib/motion'
import type { Pt } from '../lib/geometry'
import { PERSONAJES } from '../lib/personajes'
import { stickerUrl } from '../lib/stickers'
import { boil, ripple, zigzag } from '../lib/warp'
import { Icon } from './icons'
import { Sheet } from './shared'

const PATH = Array.from({ length: 40 }, (_, i) => [12 + i * 2.4, 42 - Math.sin(i / 6) * 17, 1]).flat()
/** La estrella con muchos puntos por lado, para que las líneas puedan ondear. */
const TIPS: Pt[] = [[60, 29], [65.5, 40.5], [78, 42], [68.7, 50.5], [71.2, 63], [60, 56.8], [48.8, 63], [51.3, 50.5], [42, 42], [54.5, 40.5]]
const STAR = TIPS.flatMap(([x, y], i) => { const [a, b] = TIPS[(i + 1) % 10]; return [0, 1, 2, 3, 4].map((k): Pt => [x + ((a - x) * k) / 5, y + ((b - y) * k) / 5]) })
const EYES: Pt[][] = [[[56, 47], [56, 48.5]], [[64, 47], [64, 48.5]]]
const SMILE: Pt[] = [[57, 53], [58.5, 54], [60, 54.3], [61.5, 54], [63, 53]]
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches

/** Cada tarjeta muestra el movimiento con las mismas cuentas que hacen los cuadros. */
function Demo({ m }: { m: Motion }) {
  const el = useRef<SVGGElement>(null)
  useEffect(() => {
    const n = MOTIONS[m].frames
    const path = along(PATH, n)
    const b = { x0: 42, y0: 30, x1: 78, y1: 62 }
    const [body, face] = [...el.current!.children] as SVGPathElement[]
    const step = (i: number) => {
      if (MOTIONS[m].lines) {
        // Las mismas líneas de la estrella, movidas punto por punto.
        const two = Math.floor(i / 2)
        const f = m === 'vivas' ? boil(150, two % 6) : m === 'ondear' ? ripple(90, i / n) : zigzag(110, two % 2 > 0)
        const line = (pts: Pt[]) => 'M' + pts.map(([x, y]) => { const [dx, dy] = f(x, y); return `${(x + dx).toFixed(1)} ${(y + dy).toFixed(1)}` }).join('L')
        body.setAttribute('d', line(STAR) + 'Z')
        face.setAttribute('d', EYES.map((e) => line(e)).join('') + line(SMILE))
        return
      }
      if (m === 'gelatina') {
        const k = 0.18 * Math.sin((i / n) * Math.PI * 2)
        return el.current?.setAttribute('transform', `translate(60 62) scale(${1 + k} ${1 - k}) translate(-60 -62)`)
      }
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

/** `whole`: no hay nada escogido, así que se mueve todo lo que hay en el cuadro. */
export function MotionSheet({ whole, onPick, onLasso, onCast, onClose }: { whole: boolean; onPick(m: Motion): void; onLasso(): void; onCast(): void; onClose(): void }) {
  const all = Object.keys(MOTIONS) as Motion[]
  const Tiles = ({ list }: { list: Motion[] }) => (
    <div class="draw-tiles motions">
      {list.map((m) => (
        <button type="button" key={m} onClick={() => onPick(m)}><Demo m={m} /><span><b>{MOTIONS[m].name}</b>{MOTIONS[m].hint}</span></button>
      ))}
    </div>
  )
  return (
    <Sheet title="¿Cómo se mueve?" onClose={onClose} wide>
      {whole && (
        <div class="whole">
          <p>Se va a mover todo lo de este cuadro.</p>
          <button type="button" class="secondary" onClick={onLasso}><Icon n="lazo" />Escoger solo una parte</button>
          <button type="button" class="secondary" onClick={onCast}><Icon n="varita" />Traer un personaje</button>
        </div>
      )}
      <h3 class="motions-title">Que se muevan las líneas <small>Se suma a los movimientos de abajo</small></h3>
      <Tiles list={all.filter((m) => MOTIONS[m].lines)} />
      <h3 class="motions-title">Que se mueva el dibujo</h3>
      <Tiles list={all.filter((m) => !MOTIONS[m].lines)} />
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
