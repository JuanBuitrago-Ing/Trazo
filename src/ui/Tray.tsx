import { useEffect, useState } from 'preact/hooks'
import type { ShapeKind, Tool } from '../types'
import type { ToolState } from '../lib/engine'
import { Icon } from './icons'
import { GRAYS, NEONS, SKINS, TONES } from './palette'
import { Instrument, TOOL_HINTS, TOOL_NAMES } from './tools'

export const PALETTE = [
  '#1a2238', '#5b6478', '#2f55d4', '#1295b8', '#1d8f5f', '#7bb83a',
  '#ffc531', '#f5822a', '#e0483e', '#ee6fa5', '#8d4bc9', '#8a5a3c',
]
export const MARKERS = ['#ffe14d', '#a8f06a', '#7fe3f5', '#ffa3d1', '#ffbe7a', '#cdb2ff']

export const SIZES: Record<Tool, { list: [number, number, number]; min: number; max: number }> = {
  pluma: { list: [1.8, 3, 5.5], min: 1, max: 24 },
  boligrafo: { list: [2, 3.2, 5], min: 1, max: 16 },
  lapiz: { list: [2.5, 5, 12], min: 1, max: 40 },
  pincel: { list: [8, 18, 36], min: 3, max: 90 },
  acuarela: { list: [24, 48, 90], min: 8, max: 180 },
  resaltador: { list: [16, 26, 40], min: 8, max: 70 },
  balde: { list: [1, 1, 1], min: 1, max: 1 },
  goma: { list: [16, 36, 80], min: 8, max: 160 },
  formas: { list: [2.5, 4.5, 8], min: 1, max: 24 },
  texto: { list: [22, 32, 52], min: 12, max: 140 },
  lazo: { list: [1, 1, 1], min: 1, max: 1 },
}

/** Lo que se puede corregir al dibujar. */
const TIDY: Tool[] = ['pluma', 'boligrafo', 'lapiz', 'pincel', 'acuarela']
const TOOLS: Tool[] = ['pluma', 'boligrafo', 'lapiz', 'pincel', 'acuarela', 'resaltador', 'balde', 'goma', 'formas', 'texto', 'lazo']
const SHAPES: [ShapeKind, string][] = [['linea', 'Línea'], ['flecha', 'Flecha'], ['rect', 'Rectángulo'], ['elipse', 'Óvalo'], ['triangulo', 'Triángulo']]

export function Tray(p: {
  state: ToolState
  colors: Partial<Record<Tool, string>>
  recent: string[]
  quiet: boolean
  onTool(t: Tool): void
  onColor(c: string): void
  onSize(n: number): void
  onPatch(s: Partial<ToolState>): void
  /** Tomando un color del dibujo con el gotero. */
  picking: boolean
  onPicking(on: boolean): void
  onTidy(): void
  /** Esconde las barras y deja solo la hoja. */
  onHide(): void
}) {
  const { state } = p
  const { tool } = state
  const [open, setOpen] = useState(false)
  const [hint, setHint] = useState(false)
  /** Todos los colores, en vez de los ajustes de la herramienta. */
  const [all, setAll] = useState(false)
  useEffect(() => {
    if (p.quiet) {
      setOpen(false)
      setHint(false)
    }
  }, [p.quiet])
  useEffect(() => {
    if (!open) return
    const away = (e: PointerEvent) => !(e.target as HTMLElement).closest('.tray-wrap') && setOpen(false)
    window.addEventListener('pointerdown', away, true)
    return () => window.removeEventListener('pointerdown', away, true)
  }, [open])
  useEffect(() => {
    if (!hint) return
    const t = setTimeout(() => setHint(false), 2600)
    return () => clearTimeout(t)
  }, [hint, tool])
  const sizes = SIZES[tool]
  const hasColor = tool !== 'goma' && tool !== 'lazo'
  const base = tool === 'resaltador' ? MARKERS : PALETTE
  const quick = tool === 'resaltador' ? MARKERS : [PALETTE[0], PALETTE[2], PALETTE[8], PALETTE[4], PALETTE[6]]
  // En pantallas angostas solo caben los primeros: el que se está usando no puede quedar por fuera.
  const place = quick.indexOf(state.color)
  const dots = place >= 0 && place < 3 ? quick : [state.color, ...quick.filter((c) => c !== state.color)].slice(0, quick.length)
  const Swatch = ({ c }: { c: string }) => (
    <button type="button" class="ink" role="radio" aria-checked={state.color === c} aria-label={`Color ${c}`} style={{ '--c': c }} onClick={() => p.onColor(c)} />
  )
  const Grid = ({ name, list }: { name?: string; list: string[] }) => (
    <>
      {name && <h4>{name}</h4>}
      <div class="tones" role="radiogroup" aria-label={name ?? 'Todos los tonos'}>
        {list.map((c) => <button type="button" key={c} role="radio" aria-checked={state.color === c} aria-label={`Color ${c}`} style={{ background: c }} onClick={() => p.onColor(c)} />)}
      </div>
    </>
  )
  const show = (colors: boolean) => {
    setAll(colors)
    setOpen(!open || all !== colors)
  }
  const sized = tool !== 'lazo' && tool !== 'balde'
  return (
    <div class={`tray-wrap ${p.quiet ? 'quiet' : ''}`}>
      {p.picking
        ? <p class="tool-hint"><b>Gotero:</b> toca el color que quieres copiar</p>
        : hint && !open && <p class="tool-hint" key={tool}><b>{TOOL_NAMES[tool]}:</b> {TOOL_HINTS[tool]}</p>}
      {open && all && hasColor && (
        <div class="tool-pop colors">
          <header>
            <i style={{ background: state.color }} /><h3>Todos los colores</h3>
            <label class="ink custom" title="Elegir otro color">
              <Icon n="mas" />
              <input id="color-libre" type="color" aria-label="Elegir otro color" value={state.color} onChange={(e) => p.onColor(e.currentTarget.value)} />
            </label>
          </header>
          {!!p.recent.length && <Grid name="Los que has usado" list={p.recent} />}
          <Grid list={TONES} />
          <Grid name="Grises" list={GRAYS} />
          <Grid name="Pieles" list={SKINS} />
          <Grid name="Neón" list={NEONS} />
        </div>
      )}
      {open && !(all && hasColor) && (
        <div class="tool-pop">
          <h3>{TOOL_NAMES[tool]}</h3>
          {tool === 'goma' && (
            <div class="seg" role="radiogroup" aria-label="Modo de la goma">
              <button type="button" role="radio" aria-checked={!state.eraserWhole} onClick={() => p.onPatch({ eraserWhole: false })}>Borrar por partes</button>
              <button type="button" role="radio" aria-checked={state.eraserWhole} onClick={() => p.onPatch({ eraserWhole: true })}>Trazo completo</button>
            </div>
          )}
          {tool === 'formas' && (
            <>
              <div class="shapes" role="radiogroup" aria-label="Forma">
                {SHAPES.map(([k, name]) => (
                  <button type="button" role="radio" aria-checked={state.shape === k} aria-label={name} title={name} key={k} onClick={() => p.onPatch({ shape: k })}><Icon n={k} /></button>
                ))}
              </div>
              <label class="check"><input id="relleno" type="checkbox" checked={state.fill} onChange={(e) => p.onPatch({ fill: e.currentTarget.checked })} />Relleno suave</label>
            </>
          )}
          {tool === 'balde' && <p>Toca un espacio cerrado y se llena de color. Si tocas una línea, cambia de color.</p>}
          {tool === 'lazo' && <p>Encierra lo que quieras mover, girar o agrandar. También puedes tocar un solo elemento.</p>}
          {sized && (
            <label class="slider">
              <span>{tool === 'texto' ? 'Tamaño de letra' : 'Grosor'}<b>{Math.round(state.size * 10) / 10}</b></span>
              <input id="grosor" type="range" min={sizes.min} max={sizes.max} step="0.5" value={state.size} onInput={(e) => p.onSize(+e.currentTarget.value)} />
            </label>
          )}
          {hasColor && (
            <div class="palette" role="radiogroup" aria-label="Colores">
              {[...base, ...p.recent.filter((c) => !base.includes(c))].map((c) => <Swatch c={c} key={c} />)}
              <button type="button" class="ink iris" aria-label="Todos los colores" title="Todos los colores" onClick={() => setAll(true)} />
            </div>
          )}
          {TIDY.includes(tool) && <label class="check"><input id="corregir" type="checkbox" checked={state.tidy} onChange={p.onTidy} />Corregir lo que dibujo: figuras perfectas y líneas sin temblor</label>}
        </div>
      )}
      <div class="tray" role="toolbar" aria-label="Herramientas">
        <div class="tools">
          {TOOLS.map((t) => (
            <button
              type="button" key={t} class={`tool ${t === tool ? 'on' : ''}`} aria-pressed={t === tool} aria-label={TOOL_NAMES[t]} title={TOOL_NAMES[t]}
              onClick={() => {
                if (t === tool) show(false)
                else {
                  p.onTool(t)
                  setHint(true)
                  setOpen(open && t !== 'lazo')
                  setAll(all && open)
                }
              }}
            >
              <Instrument tool={t} color={(t === tool ? state.color : p.colors[t]) ?? '#1a2238'} />
            </button>
          ))}
        </div>
        <div class="options">
          {tool !== 'lazo' && <>
            {hasColor && <div class="dots" role="radiogroup" aria-label="Color">{dots.map((c) => <Swatch c={c} key={c} />)}<button type="button" class="ink iris" aria-expanded={open && all} aria-label="Todos los colores" title="Todos los colores" onClick={() => show(true)} /></div>}
            {TIDY.includes(tool) && <button type="button" class={`more ${state.tidy ? 'on' : ''}`} aria-pressed={state.tidy} aria-label="Corregir lo que dibujo" title="Corregir lo que dibujo" onClick={p.onTidy}><Icon n="corregir" /></button>}
            {hasColor && <button type="button" class={`more ${p.picking ? 'on' : ''}`} aria-pressed={p.picking} aria-label="Gotero: copiar un color del dibujo" title="Gotero" onClick={() => p.onPicking(!p.picking)}><Icon n="gotero" /></button>}
            {sized && <div class="widths" role="radiogroup" aria-label="Grosor">
              {sizes.list.map((n, i) => (
                <button type="button" role="radio" key={n} aria-checked={state.size === n} aria-label={['Fino', 'Medio', 'Grueso'][i]} onClick={() => p.onSize(n)}>
                  <i style={{ width: `${[6, 11, 18][i]}px`, height: `${[6, 11, 18][i]}px` }} />
                </button>
              ))}
            </div>}
            <button type="button" class="more" aria-expanded={open && !all} aria-label="Ajustes de la herramienta" onClick={() => show(false)}><Icon n="puntos" /></button>
          </>}
          <button type="button" class="more" aria-label="Esconder las barras" title="Solo la hoja" onClick={p.onHide}><Icon n="abajo" /></button>
        </div>
      </div>
    </div>
  )
}
