import { useEffect, useState } from 'preact/hooks'
import type { ShapeKind, Tool } from '../types'
import type { ToolState } from '../lib/engine'
import { Icon } from './icons'
import { Instrument, TOOL_NAMES } from './tools'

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
  goma: { list: [16, 36, 80], min: 8, max: 160 },
  formas: { list: [2.5, 4.5, 8], min: 1, max: 24 },
  texto: { list: [22, 32, 52], min: 12, max: 140 },
  lazo: { list: [1, 1, 1], min: 1, max: 1 },
}

const TOOLS: Tool[] = ['pluma', 'boligrafo', 'lapiz', 'pincel', 'acuarela', 'resaltador', 'goma', 'formas', 'texto', 'lazo']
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
}) {
  const { state } = p
  const { tool } = state
  const [open, setOpen] = useState(false)
  useEffect(() => {
    if (p.quiet) setOpen(false)
  }, [p.quiet])
  const sizes = SIZES[tool]
  const hasColor = tool !== 'goma' && tool !== 'lazo'
  const base = tool === 'resaltador' ? MARKERS : PALETTE
  const quick = tool === 'resaltador' ? MARKERS : [PALETTE[0], PALETTE[2], PALETTE[8], PALETTE[4], PALETTE[6]]
  const dots = quick.includes(state.color) ? quick : [state.color, ...quick.slice(0, -1)]
  const Swatch = ({ c }: { c: string }) => (
    <button type="button" class="ink" role="radio" aria-checked={state.color === c} aria-label={`Color ${c}`} style={{ '--c': c }} onClick={() => p.onColor(c)} />
  )
  return (
    <div class={`tray-wrap ${p.quiet ? 'quiet' : ''}`}>
      {open && (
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
          {tool !== 'lazo' ? (
            <label class="slider">
              <span>{tool === 'texto' ? 'Tamaño de letra' : 'Grosor'}<b>{Math.round(state.size * 10) / 10}</b></span>
              <input id="grosor" type="range" min={sizes.min} max={sizes.max} step="0.5" value={state.size} onInput={(e) => p.onSize(+e.currentTarget.value)} />
            </label>
          ) : <p>Encierra lo que quieras mover, girar o agrandar. También puedes tocar un solo elemento.</p>}
          {hasColor && (
            <div class="palette" role="radiogroup" aria-label="Colores">
              {[...base, ...p.recent.filter((c) => !base.includes(c))].map((c) => <Swatch c={c} key={c} />)}
              <label class="ink custom" title="Elegir otro color">
                <Icon n="mas" />
                <input id="color-libre" type="color" aria-label="Elegir otro color" value={state.color} onChange={(e) => p.onColor(e.currentTarget.value)} />
              </label>
            </div>
          )}
        </div>
      )}
      <div class="tray" role="toolbar" aria-label="Herramientas">
        <div class="tools">
          {TOOLS.map((t) => (
            <button
              type="button" key={t} class={`tool ${t === tool ? 'on' : ''}`} aria-pressed={t === tool} aria-label={TOOL_NAMES[t]} title={TOOL_NAMES[t]}
              onClick={() => {
                if (t === tool) setOpen(!open)
                else {
                  p.onTool(t)
                  setOpen(open && t !== 'lazo')
                }
              }}
            >
              <Instrument tool={t} color={(t === tool ? state.color : p.colors[t]) ?? '#1a2238'} />
            </button>
          ))}
        </div>
        {tool !== 'lazo' && (
          <div class="options">
            {hasColor && <div class="dots" role="radiogroup" aria-label="Color">{dots.map((c) => <Swatch c={c} key={c} />)}</div>}
            <div class="widths" role="radiogroup" aria-label="Grosor">
              {sizes.list.map((n, i) => (
                <button type="button" role="radio" key={n} aria-checked={state.size === n} aria-label={['Fino', 'Medio', 'Grueso'][i]} onClick={() => p.onSize(n)}>
                  <i style={{ width: `${[6, 11, 18][i]}px`, height: `${[6, 11, 18][i]}px` }} />
                </button>
              ))}
            </div>
            <button type="button" class="more" aria-expanded={open} aria-label="Ajustes de la herramienta" onClick={() => setOpen(!open)}><Icon n="puntos" /></button>
          </div>
        )}
      </div>
    </div>
  )
}
