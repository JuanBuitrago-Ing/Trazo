import { useEffect, useRef, useState } from 'preact/hooks'
import type { Notebook, Page } from '../types'
import { cellAt, cellBox, lapOf, untilNext } from '../lib/clock'
import { listNotebooks } from '../lib/db'
import { Film, loop } from '../lib/film'
import { getImage, onImage } from '../lib/images'
import { MOTIONS, type Motion } from '../lib/motion'
import { PERSONAJES } from '../lib/personajes'
import type { Piece } from '../lib/reel'
import { stickerUrl } from '../lib/stickers'
import { Icon } from './icons'
import { Btn, Sheet } from './shared'

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches

/** Un personaje guardado, moviéndose. */
export function PieceView({ piece, size = 220 }: { piece: Piece; size?: number }) {
  const el = useRef<HTMLCanvasElement>(null)
  const { reel, src } = piece
  const [w, h] = [reel.cw / (reel.spot?.w ?? 1), reel.ch / (reel.spot?.h ?? 1)]
  const k = Math.min(1, size / Math.max(w, h))
  useEffect(() => {
    let timer = 0
    let shown = false
    const born = performance.now()
    const draw = () => {
      clearTimeout(timer)
      const img = shown && getImage(src)
      const c = el.current
      if (!img || !c) return
      // El que se mueve una sola vez descansa un momento y vuelve a empezar.
      const t = (performance.now() - born) % (reel.once ? lapOf(reel) + 900 : Infinity)
      const b = cellBox(reel, cellAt(reel, calm ? undefined : t))
      const ctx = c.getContext('2d')!
      ctx.clearRect(0, 0, c.width, c.height)
      ctx.drawImage(img, b.sx, b.sy, b.sw, b.sh, b.x * c.width, b.y * c.height, b.w * c.width, b.h * c.height)
      if (!calm && reel.ms.length > 1) timer = window.setTimeout(draw, Math.max(40, Math.min(900, untilNext(reel, t))))
    }
    const io = new IntersectionObserver((es) => {
      shown = es[es.length - 1].isIntersecting
      draw()
    })
    io.observe(el.current!)
    const off = onImage((s) => s === src && draw())
    return () => {
      clearTimeout(timer)
      io.disconnect()
      off()
    }
  }, [src])
  return <canvas ref={el} width={Math.max(1, Math.round(w * k))} height={Math.max(1, Math.round(h * k))} aria-hidden="true" />
}

export async function listCast(): Promise<Notebook[]> {
  return (await listNotebooks()).filter((n) => n.cast && !n.trashed).sort((a, b) => b.updated - a.updated)
}

/** Con qué empezar una animación, o qué agregarle. `not`: el personaje que se está haciendo. */
export function CastSheet({ title, blank, not, onHelp, onPick, onMine, onNew, onEdit, onClose }: {
  title: string; blank?: boolean; not?: string
  onHelp?(): void; onPick(key: string | null): void; onMine(n: Notebook): void; onNew?(): void; onEdit?(n: Notebook): void; onClose(): void
}) {
  const [mine, setMine] = useState<Notebook[]>([])
  useEffect(() => void listCast().then((l) => setMine(l.filter((n) => n.piece && n.id !== not))), [])
  return (
    <Sheet title={title} onClose={onClose} wide>
      {onHelp && <button type="button" class="how" onClick={onHelp}><Icon n="ayuda" />Ver cómo se anima</button>}
      {(onNew || !!mine.length) && <>
        <h3 class="motions-title">Mis personajes <small>Se mueven solos y ocupan un solo cuadro</small></h3>
        <div class="cast mine">
          {onNew && <button type="button" class="own" onClick={onNew}><Icon n="mas" /><b>Crear personaje</b><span>Lo dibujas una vez y lo usas siempre</span></button>}
          {mine.map((n) => (
            <div key={n.id}>
              <button type="button" onClick={() => onMine(n)}><PieceView piece={n.piece!} /><b>{n.title}</b></button>
              {onEdit && <Btn icon="editar" label={`Corregir ${n.title}`} onClick={() => onEdit(n)} />}
            </div>
          ))}
        </div>
        <h3 class="motions-title">{blank ? 'Empezar con' : 'Listos para usar'}</h3>
      </>}
      <div class="cast">
        {blank && <button type="button" class="own" onClick={() => onPick(null)}><Icon n="editar" /><b>Mi propio dibujo</b><span>Empiezas en una hoja en blanco</span></button>}
        {Object.entries(PERSONAJES).filter(([, s]) => !s.second).map(([k, s]) => (
          <button type="button" key={k} onClick={() => onPick(k)}><img src={stickerUrl(k)} alt="" draggable={false} /><b>{s.name}</b></button>
        ))}
      </div>
    </Sheet>
  )
}

const Name = ({ value, onInput }: { value: string; onInput(v: string): void }) => (
  <label class="field"><span class="field-name">Nombre</span><input id="nombre-personaje" type="text" maxLength={40} value={value} onInput={(e) => onInput(e.currentTarget.value)} /></label>
)

const Switch = ({ on, label, hint, onChange }: { on: boolean; label: string; hint: string; onChange(v: boolean): void }) => (
  <button type="button" class="switch" role="switch" aria-checked={on} onClick={() => onChange(!on)}><i /><span><b>{label}</b>{hint}</span></button>
)

/** Ponerle nombre a un personaje. */
export function NameSheet({ title, name, piece, button, onSave, onClose }: { title: string; name: string; piece?: Piece; button: string; onSave(name: string): void; onClose(): void }) {
  const [v, set] = useState(name)
  return (
    <Sheet title={title} onClose={onClose}>
      <form class="squeeze" onSubmit={(e) => { e.preventDefault(); onSave(v.trim() || name) }}>
        {piece && <div class="piece"><PieceView piece={piece} size={300} /></div>}
        <Name value={v} onInput={set} />
        <button type="submit" class="primary">{button}</button>
      </form>
    </Sheet>
  )
}

const Cel = ({ x, y, n, on }: { x: number; y: number; n?: number; on?: boolean }) => (
  <g transform={`translate(${x} ${y})`}><rect width="34" height="26" rx="4" fill="#fff" stroke={on ? '#7a3fa8' : '#b9c4dc'} stroke-width={on ? 3 : 1.8} />{n && <circle cx={8 + n * 4.5} cy="13" r="5" fill="#ffc531" stroke="#1a2238" stroke-width="1.6" />}</g>
)

/** Un movimiento listo puede quedar en un solo cuadro que se mueve solo, o en un cuadro por paso. */
export function HowSheet({ motion, name, onPick, onClose }: { motion: Motion; name: string; onPick(one: boolean, save: string | null): void; onClose(): void }) {
  const [keep, setKeep] = useState(false)
  const [title, setTitle] = useState(name)
  const n = MOTIONS[motion].frames
  return (
    <Sheet title={`${MOTIONS[motion].name}: ¿cómo lo quieres?`} onClose={onClose} wide>
      <div class="draw-tiles ways">
        <button type="button" onClick={() => onPick(true, keep ? title.trim() || name : null)}>
          <svg viewBox="0 0 160 84" aria-hidden="true"><Cel x={18} y={46} /><Cel x={24} y={38} /><Cel x={30} y={30} /><path d="M72 46H92M86 40l6 6-6 6" fill="none" stroke="#7a3fa8" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" /><g transform="translate(102 22) scale(1.300)"><Cel x={0} y={0} on n={2} /></g></svg>
          <span><b>En un solo cuadro</b>Va comprimido y se mueve solo. Ahorra cuadros y lo puedes mover de sitio.</span>
        </button>
        <button type="button" onClick={() => onPick(false, null)}>
          <svg viewBox="0 0 160 84" aria-hidden="true">{[0, 1, 2, 3].map((i) => <Cel key={i} x={6 + i * 38} y={30} n={i + 1} />)}</svg>
          <span><b>En {n} cuadros</b>Uno por cada paso, para retocarlos uno a uno.</span>
        </button>
      </div>
      <Switch on={keep} label="Guardar en Mis personajes" hint="Al hacerlo en un solo cuadro, lo puedes usar en otras animaciones" onChange={setKeep} />
      {keep && <Name value={title} onInput={setTitle} />}
    </Sheet>
  )
}

const Step = ({ label, v, min, max, set }: { label: string; v: number; min: number; max: number; set(n: number): void }) => (
  <div class="range-end"><span>{label}</span>
    <Btn icon="atras" label={`${label}: uno antes`} disabled={v <= min} onClick={() => set(v - 1)} /><b>{v}</b>
    <Btn icon="adelante" label={`${label}: uno después`} disabled={v >= max} onClick={() => set(v + 1)} />
  </div>
)

/** Volver uno solo varios cuadros ya hechos. */
export function SqueezeSheet({ pages, fps, name, onDone, onClose }: {
  pages: Page[]; fps: number; name: string
  onDone(from: number, to: number, save: string | null, replace: boolean): void; onClose(): void
}) {
  const last = pages.length - 1
  const [from, setFrom] = useState(1)
  const [to, setTo] = useState(last)
  const [keep, setKeep] = useState(true)
  const [title, setTitle] = useState(name)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    let stop: (() => void) | undefined
    let alive = true
    void Film.open([{ ...pages[0], els: [] }, ...pages.slice(from, to + 1)], 640, { fps }).then((f) => {
      if (!alive) return
      box.current!.replaceChildren(f.canvas)
      stop = loop(f)
    })
    return () => {
      alive = false
      stop?.()
    }
  }, [from, to])
  const n = to - from + 1
  const save = keep ? title.trim() || name : null
  return (
    <Sheet title="Comprimir cuadros" onClose={onClose}>
      <div class="squeeze">
        <p>Se vuelven un solo cuadro que se sigue moviendo solo.</p>
        <div class="film-box" ref={box} style={{ aspectRatio: `${pages[0].w} / ${pages[0].h}`, '--r': pages[0].w / pages[0].h }} />
        <div class="range-pick"><Step label="Desde" v={from} min={1} max={to} set={setFrom} /><Step label="Hasta" v={to} min={from} max={last} set={setTo} /></div>
        <Switch on={keep} label="Guardar en Mis personajes" hint="Para usarlo en otras animaciones y corregirlo después" onChange={setKeep} />
        {keep && <Name value={title} onInput={setTitle} />}
        <button type="button" class="primary" onClick={() => onDone(from, to, save, true)}>{n === 1 ? 'Convertir en personaje' : `Comprimir ${n} cuadros en uno`}</button>
        {keep && <button type="button" class="secondary" onClick={() => onDone(from, to, save, false)}>Solo guardarlo y dejar mis cuadros</button>}
      </div>
    </Sheet>
  )
}
