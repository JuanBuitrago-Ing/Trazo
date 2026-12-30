import type { El, InkTool, Layer, Page, ShapeEl, ShapeKind, Stroke, TextEl, Tool } from '../types'
import { isInk, uid } from '../types'
import { hasReel, isReel, untilNext } from './clock'
import { drawEl, drawPage } from './draw'
import { clear, inFill, outline, region, toPage as ringsToPage } from './fill'
import { erase, hitTest, inLasso, recognize, round, transform, unionBounds, type Move, type Pt, type Rect } from './geometry'
import { tidy } from './tidy'
import { copies, copyEl, copyPoint, copyTransform, drawGuide, onRail, onRuler, railFor, RULER, rulerLength, settleAngle, type Copy, type Guide, type Rail } from './guides'
import { getImage, imagesOf, onImage } from './images'
import { frontLayer, layerId, layersOf } from './layers'
import { drawPaper, PAPERS } from './paper'

export interface ToolState {
  tool: Tool
  color: string
  size: number
  shape: ShapeKind
  fill: boolean
  eraserWhole: boolean
  /** `auto`: el dedo dibuja hasta que aparece un lápiz. */
  finger: 'auto' | 'si' | 'no'
  /** Corrige lo que se dibuja: figuras perfectas y líneas sin temblor. */
  tidy: boolean
}

interface Snap { els: El[]; layers: Layer[] }
/** `view` recuerda dónde se estaba en una hoja infinita. */
export interface History { undo: Snap[]; redo: Snap[]; view?: View }
export const newHistory = (): History => ({ undo: [], redo: [] })

export interface EngineEvents {
  change(els: El[], layers: Layer[]): void
  layers(layers: Layer[], active: string): void
  /** Se intentó escribir en una capa oculta. */
  hiddenLayer(locked: boolean): void
  /** El balde no encontró un espacio cerrado. */
  openArea(): void
  /** Color escogido con el gotero. */
  /** El balde pintó juntos varios espacios pequeños. */
  together(): void
  picked(color: string): void
  /** Se movió una ayuda en la hoja. */
  guide(g: Guide): void
  history(canUndo: boolean, canRedo: boolean): void
  selection(rect: Rect | null, count: number): void
  text(at: { x: number; y: number } | { el: TextEl }): void
  view(): void
  /** Un deslizamiento empieza a pasar la hoja. Devuelve si hay hoja para allá. */
  turnStart(dir: 1 | -1): boolean
  /** Avance de la hoja, de 0 a 1. */
  turnMove(p: number): void
  turnEnd(done: boolean): void
  drawing(active: boolean): void
  /** Se terminó un trazo a mano. */
  /** `snapped`: se volvió una figura perfecta. */
  stroke(s: Stroke, snapped: boolean): void
}

interface View { s: number; x: number; y: number }
interface Touch { x: number; y: number; x0: number; y0: number }
type Drag =
  | { k: 'ink'; stroke: Stroke; snapped: El | null; vx: number; vy: number; vt: number; pr: number; ax: number; ay: number; rail: Rail | null; seek: boolean }
  | { k: 'erase'; x: number; y: number; before: El[] }
  | { k: 'shape'; x: number; y: number; el: ShapeEl | null }
  | { k: 'lasso'; pts: Pt[] }
  | { k: 'move' | 'scale' | 'rotate'; x: number; y: number; m: Move }
  | { k: 'fill'; x: number; y: number; moved: boolean }
  | { k: 'pick'; x: number; y: number }
  | { k: 'ruler'; x: number; y: number; spin: boolean; g: Extract<Guide, { k: 'regla' }> }
  | { k: 'vanish'; i: number }
  | { k: 'text'; x: number; y: number; moved: boolean }
  | { k: 'pan'; x: number; y: number; x0: number; y0: number; t0: number }

/** Radio en pantalla de un espacio que ya es incómodo de tocar. */
const FINGER = 7
const HOLD_MS = 520
const HISTORY_MAX = 120
const PAD = 14

/** Lienzo del editor: dibuja la página, recibe lápiz, dedo y ratón, y guarda la historia. */
/** Lo que sobresale la sombra, en medidas de la hoja. */
const SHADE_PAD = 56
const shades = new Map<string, HTMLCanvasElement>()

/** Sombra de la hoja. Difuminarla cuesta más que todo el papel, así que se hace una vez, en pequeño, y se estira. */
function shade(w: number, h: number) {
  const key = `${w}x${h}`
  let c = shades.get(key)
  if (c) return c
  const k = 0.25
  c = document.createElement('canvas')
  c.width = Math.ceil((w + SHADE_PAD * 2) * k)
  c.height = Math.ceil((h + SHADE_PAD * 2) * k)
  const ctx = c.getContext('2d', { willReadFrequently: true })!
  ctx.shadowColor = 'rgba(12,22,52,.28)'
  ctx.shadowBlur = 30 * k
  ctx.shadowOffsetY = 9 * k
  ctx.fillRect(SHADE_PAD * k, SHADE_PAD * k, w * k, h * k)
  // Queda solo la sombra: el relleno negro asomaría por las esquinas redondas de la tapa.
  ctx.clearRect(SHADE_PAD * k, SHADE_PAD * k, w * k, h * k)
  shades.set(key, c)
  return c
}

/** Hoja copiada: dónde está en pantalla y dónde queda su lomo. */
export interface Shot { canvas: HTMLCanvasElement; x: number; y: number; w: number; h: number; edge: number }

let warm: HTMLCanvasElement | undefined

/**
 * La primera vez que se dibuja en un lienzo, la tarjeta gráfica se prepara y la app se queda quieta un momento.
 * Se hace con la biblioteca en reposo, para que no pase justo al abrir un cuaderno.
 */
export function warmUp() {
  if (warm) return
  warm = document.createElement('canvas')
  warm.width = warm.height = 512
  const ctx = warm.getContext('2d')!
  ctx.scale(0.4, 0.4)
  const page = { w: 1200, h: 1200, paper: 'blanco' } as const
  ctx.drawImage(shade(1200, 1200), 0, 0)
  drawPaper(ctx, { ...page, template: 'puntos' })
  drawPaper(ctx, { ...page, template: 'cuadros' })
  ctx.beginPath()
  ctx.arcTo(500, 40, 500, 500, 12)
  ctx.quadraticCurveTo(300, 700, 90, 300)
  ctx.fill()
  ctx.stroke()
  ctx.getImageData(0, 0, 1, 1)
}

/** Colores de la tapa que asoma alrededor de la hoja. */
export interface Binding { base: string; a: string; b: string; c: string }

/** Cuánto asoma la tapa y cuánto el lomo, en medidas de la hoja. */
const EDGE = 11
const SPINE = 17
/** Aire de más arriba, para que la tapa no toque la barra. */
const TOP = 10

/** Tejido del lomo, igual al de la portada: una sola figura por color. */
function weave(h: number) {
  const a = new Path2D()
  const b = new Path2D()
  const c = new Path2D()
  const x = -SPINE
  const m = x + SPINE / 2
  const step = 18
  for (let i = 0, y = 0; y + step <= h + 1; i++, y += step) {
    const p = i % 2 ? b : a
    p.moveTo(x, y)
    p.lineTo(m, y + 9)
    p.lineTo(0, y)
    p.lineTo(0, y + 5)
    p.lineTo(m, y + 14)
    p.lineTo(x, y + 5)
    p.closePath()
    c.moveTo(m, y + 1)
    c.lineTo(m + 3, y + 4)
    c.lineTo(m, y + 7)
    c.lineTo(m - 3, y + 4)
    c.closePath()
  }
  return { a, b, c }
}

/** Ancho de un contacto, en píxeles, desde el que se toma por la mano y no por un dedo. */
const PALM = 58
const CALM = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches

export class Engine {
  readonly base = document.createElement('canvas')
  readonly live = document.createElement('canvas')
  /** Capas que van encima de la activa, para dibujar debajo de ellas en vivo. */
  readonly top = document.createElement('canvas')
  private bctx = this.base.getContext('2d')!
  private lctx = this.live.getContext('2d')!
  private tctx = this.top.getContext('2d')!
  private layers: Layer[] = []
  private active = ''
  private page!: Page
  private els: El[] = []
  private hist: History = newHistory()
  private vw = 0
  private vh = 0
  private dpr = 1
  view: View = { s: 1, x: 0, y: 0 }
  private touches = new Map<number, Touch>()
  private drag: Drag | null = null
  private dragId = -1
  private dragType = ''
  private dragStart = 0
  private penAt = -1e9
  private penSeen = false
  /** `zoom`: los dedos ya se separaron o la hoja ya se movió, así que no se pasa. */
  private pinch: { d: number; mx: number; my: number; v: View; zoom?: boolean } | null = null
  private turning: { dir: 1 | -1; x0: number; x: number; t: number; v: number; p: number } | null = null
  /** Sentido sin hoja que ya se intentó en este gesto. */
  private noTurn = 0
  private pinchRaf = 0
  private tap = { n: 0, t: 0, moved: false }
  private hold = 0
  private selected = new Set<string>()
  private move: Move | null = null
  private hidden = new Set<string>()
  private raf = 0
  private dirtyBase = false
  private dirtyLive = false
  private cost = 0
  private lastFull = 0
  private drawn: View = { s: 1, x: 0, y: 0 }
  private settle = 0
  private space = false
  private ro: ResizeObserver
  private stop: (() => void)[] = []
  /** Momento de la grabación en curso, para unirlo a lo que se escribe. */
  stamp: (() => { rec: string; at: number }) | null = null
  private replay: { rec: string; ms: number; done: number } | null = null
  private guide: Guide | null = null
  /** Tapa del cuaderno abierto. */
  binding: Binding | null = null
  /** Ajusta siempre a la página completa, como pide una animación. */
  whole = false
  /** Dibujos fijos debajo de la hoja: el fondo de una animación y el cuadro anterior, tenue. */
  private under: { c: HTMLCanvasElement; opacity: number }[] = []
  private stitch: { h: number; a: Path2D; b: Path2D; c: Path2D } | null = null
  private twist: { a: number; mx: number; my: number; g: Extract<Guide, { k: 'regla' }> } | null = null
  private picking = false
  private pickedColor = ''
  /** Franja inferior que tapa la bandeja de herramientas. */
  inset = 96
  /** La hoja no se mueve, no cambia de tamaño ni se pasa con los dedos. */
  locked = false
  /** Solo la hoja: sin barra de arriba ni bandeja. */
  private bare = false
  /** Los personajes se mueven en la hoja mientras nadie dibuja. `rate` es la velocidad de la animación. */
  rate = 1
  private rest = false
  private beat = 0
  private time = 0
  private born = performance.now()

  constructor(private host: HTMLElement, public state: ToolState, private on: EngineEvents) {
    host.append(this.base, this.live, this.top)
    this.ro = new ResizeObserver(() => this.resize())
    this.ro.observe(host)
    const add = (t: EventTarget, n: string, f: (e: any) => void, o?: AddEventListenerOptions) => {
      t.addEventListener(n, f, o)
      this.stop.push(() => t.removeEventListener(n, f, o))
    }
    add(host, 'pointerdown', this.down)
    add(host, 'pointermove', this.moveEv)
    add(host, 'pointerup', this.up)
    add(host, 'pointercancel', this.cancel)
    add(host, 'wheel', this.wheel, { passive: false })
    add(host, 'contextmenu', (e: Event) => e.preventDefault())
    // Evita el desplazamiento y el zoom propios del navegador.
    add(host, 'touchstart', (e: Event) => e.preventDefault(), { passive: false })
    add(window, 'keydown', (e: KeyboardEvent) => {
      if (e.code === 'Space' && !(e.target as HTMLElement).closest?.('textarea,input,button')) this.space = true
    })
    add(window, 'keyup', (e: KeyboardEvent) => {
      if (e.code === 'Space') this.space = false
    })
    this.stop.push(onImage((src) => {
      if (this.page && imagesOf(this.page).includes(src)) this.redraw()
    }))
  }

  destroy() {
    this.ro.disconnect()
    cancelAnimationFrame(this.raf)
    clearTimeout(this.hold)
    clearTimeout(this.settle)
    clearTimeout(this.beat)
    this.stop.forEach((f) => f())
    this.base.remove()
    this.live.remove()
    this.top.remove()
  }

  /** `keep`: conserva el acercamiento, para pasar de un cuadro a otro. */
  load(page: Page, hist: History, keep = false) {
    this.abort()
    if (this.page?.inf) this.hist.view = this.view
    this.page = page
    this.els = page.els
    this.layers = layersOf(page)
    this.active = frontLayer(this.layers)
    if (this.guide?.k === 'simetria') this.guide = { ...this.guide, ...this.middle() }
    this.on.layers(this.layers, this.active)
    this.hist = hist
    this.selected.clear()
    this.hidden.clear()
    this.emitSelection()
    this.emitHistory()
    if (page.inf && hist.view) {
      this.view = { ...hist.view }
      this.redraw()
    } else if (keep) this.redraw()
    else this.fit()
  }

  setUnder(under: { c: HTMLCanvasElement; opacity: number }[]) {
    this.under = under
    this.redraw()
  }

  private paintUnder = () => {
    for (const { c, opacity } of this.under) {
      this.bctx.globalAlpha = opacity
      this.bctx.drawImage(c, 0, 0, this.page.w, this.page.h)
    }
    this.bctx.globalAlpha = 1
  }

  /** Cambia el papel sin perder la vista ni la selección. */
  setPaper(page: Page) {
    this.page = page
    this.redraw()
  }

  /** Muestra la hoja como estaba en ese momento de la grabación. */
  setReplay(at: { rec: string; ms: number } | null) {
    const done = at ? this.els.filter((e) => e.rec === at.rec && e.at! <= at.ms).length : 0
    const same = at?.rec === this.replay?.rec && done === this.replay?.done
    this.replay = at && { ...at, done }
    if (!same) this.redraw()
  }

  setState(s: ToolState) {
    if (s.tool !== this.state.tool && s.tool !== 'lazo') this.clearSelection()
    this.state = s
  }

  // ---------- ayudas ----------

  /** Centro de la hoja, o de lo que se ve en una infinita. */
  middle() {
    if (!this.page.inf) return { cx: this.page.w / 2, cy: this.page.h / 2 }
    const [cx, cy] = this.center()
    return { cx, cy }
  }

  /** Zona visible, en medidas de la hoja. */
  visible(): Rect {
    const [x0, y0] = this.toPage(0, 0)
    const [x1, y1] = this.toPage(this.vw, this.vh - this.inset)
    return { x0, y0, x1, y1 }
  }

  get screen() {
    return { w: this.vw, h: this.vh - this.inset }
  }

  setGuide(g: Guide | null) {
    this.guide = g
    this.dirtyLive = true
    this.schedule()
  }

  setPicking(on: boolean) {
    this.picking = on
    if (on) this.clearSelection()
  }

  private moveGuide(g: Guide) {
    this.guide = g
    this.on.guide(g)
  }

  /** Se apaga mientras se dibuja el camino de una animación. */
  straight = true

  private mirrors(): Copy[] {
    return this.guide?.k === 'simetria' ? copies(this.guide.n) : []
  }

  /** El elemento y sus copias. El id dice que se dibujaron juntos. */
  private withCopies(el: El): El[] {
    const g = this.guide
    if (g?.k !== 'simetria') return [el]
    return [el, ...this.mirrors().map((c, i) => copyEl(el, c, g.cx, g.cy, `${el.id}~${i}`))]
  }

  // ---------- balde y gotero ----------

  /** Pinta el espacio que se tocó, o cambia el color del trazo que se tocó. */
  pour(x: number, y: number) {
    const { page } = this
    if (!page.inf && (x < 0 || y < 0 || x >= page.w || y >= page.h)) return
    const c = this.state.color
    const top = this.mine().reverse().find((e) => e.t !== 'imagen' && !(e.t === 'trazo' && (e.tool === 'acuarela' || e.tool === 'resaltador')) && hitTest(e, x, y, 0))
    if (top && top.t !== 'relleno') {
      const group = top.id.split('~')[0]
      const same = this.guide?.k === 'simetria' ? (e: El) => e.id.split('~')[0] === group : (e: El) => e === top
      if (top.t !== 'imagen' && top.c !== c) this.commit(this.els.map((e) => (same(e) && e.t !== 'imagen' ? { ...e, c } : e)))
      return
    }
    const v = this.visible()
    const area = page.inf ? v : { x0: 0, y0: 0, x1: page.w, y1: page.h }
    const w = area.x1 - area.x0
    const h = area.y1 - area.y0
    const k = Math.min(1.5, Math.sqrt(2.6e6 / (w * h)))
    const cv = document.createElement('canvas')
    cv.width = Math.ceil(w * k)
    cv.height = Math.ceil(h * k)
    const ctx = cv.getContext('2d', { willReadFrequently: true })!
    ctx.fillStyle = PAPERS[page.paper].bg
    ctx.fillRect(0, 0, cv.width, cv.height)
    ctx.setTransform(k, 0, 0, k, -area.x0 * k, -area.y0 * k)
    const bg = page.bg && getImage(page.bg)
    if (bg) ctx.drawImage(bg, 0, 0, page.w, page.h)
    // La foto que se está calcando no pone bordes.
    drawPage(ctx, page, this.els, { view: area, scale: k, paper: false, layers: this.layers.filter((l) => l.role !== 'calco') })
    const px = ctx.getImageData(0, 0, cv.width, cv.height).data
    // Un hueco que casi no se ve en pantalla cuenta como cerrado, sin importar el zoom.
    const gap = Math.max(4, Math.min(14, 7 / this.view.s))
    // En una lámina, lo que no alcanza a verse bien se pinta junto. Al acercarse, uno por uno.
    const sheet = this.layers.some((l) => l.role === 'lineas')
    let [sx, sy] = [(x - area.x0) * k, (y - area.y0) * k]
    if (sheet) {
      // Si el toque cae sobre una línea, se pinta el espacio más cercano.
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, cv.width, cv.height)
      ctx.setTransform(k, 0, 0, k, -area.x0 * k, -area.y0 * k)
      drawPage(ctx, page, this.els, { view: area, scale: k, paper: false, layers: this.layers.filter((l) => l.role === 'lineas') })
      const spot = clear(ctx.getImageData(0, 0, cv.width, cv.height).data, cv.width, cv.height, sx, sy, Math.max(6, (12 / this.view.s) * k))
      if (!spot) return
      ;[sx, sy] = spot
    }
    const r = region(px, cv.width, cv.height, sx, sy, gap * k, 2, sheet ? { r: (FINGER / this.view.s) * k, line: Math.ceil(5 * k) } : undefined)
    if (!r) return
    if (page.inf && r.edge) return this.on.openArea()
    const p = ringsToPage(outline(r.mask, cv.width, cv.height), k, area.x0, area.y0)
    if (!p.length) return
    const el: El = { t: 'relleno', id: uid(), l: this.active, c, p, ...this.stamp?.() }
    const g = this.guide
    // Una mancha que ya cubre el centro no necesita copias.
    const all = g?.k === 'simetria'
      ? [el, ...this.mirrors().flatMap((m, i) => {
        const [mx, my] = copyPoint(m, g.cx, g.cy, x, y)
        return inFill(el, mx, my) ? [] : [copyEl(el, m, g.cx, g.cy, `${el.id}~${i}`)]
      })]
      : [el]
    // Pintar de nuevo el mismo espacio reemplaza la mancha en vez de acumularla.
    const old = new Set<string>()
    if (top) {
      const group = top.id.split('~')[0]
      const a = unionBounds([top])!
      const b = unionBounds([el])!
      const close = Math.abs(a.x0 - b.x0) + Math.abs(a.y0 - b.y0) + Math.abs(a.x1 - b.x1) + Math.abs(a.y1 - b.y1) < 8
      if (close) for (const e of this.els) if (all.length > 1 ? e.id.split('~')[0] === group : e === top) old.add(e.id)
    }
    const rest = this.els.filter((e) => !old.has(e.id))
    // Debajo de los trazos de la capa, para que las líneas queden nítidas.
    let at = rest.findIndex((e) => layerId(e) === this.active && e.t !== 'relleno' && e.t !== 'imagen')
    const last = rest.reduce((n, e, i) => (layerId(e) === this.active && e.t === 'relleno' ? i : n), -1)
    if (last >= 0) at = last + 1
    if (at < 0) at = rest.length
    this.commit([...rest.slice(0, at), ...all, ...rest.slice(at)])
    if (r.count > 1) this.on.together()
  }

  /** Vuelve parte del contorno lo que la goma le quitó a cada mancha. */
  private bake(els: El[]): El[] {
    return els.flatMap((e) => {
      if (e.t !== 'relleno' || !e.cuts) return [e]
      const b = unionBounds([e])!
      const w = b.x1 - b.x0 + 4
      const h = b.y1 - b.y0 + 4
      const k = Math.min(2, Math.sqrt(2e6 / (w * h)))
      const cv = document.createElement('canvas')
      cv.width = Math.ceil(w * k)
      cv.height = Math.ceil(h * k)
      const ctx = cv.getContext('2d', { willReadFrequently: true })!
      ctx.setTransform(k, 0, 0, k, (2 - b.x0) * k, (2 - b.y0) * k)
      drawEl(ctx, e, false)
      const px = ctx.getImageData(0, 0, cv.width, cv.height).data
      const m = new Uint8Array(cv.width * cv.height)
      for (let i = 0; i < m.length; i++) m[i] = px[i * 4 + 3] > 127 ? 1 : 0
      const p = ringsToPage(outline(m, cv.width, cv.height), k, b.x0 - 2, b.y0 - 2)
      const { cuts: _, ...rest } = e
      return p.length ? [{ ...rest, p }] : []
    })
  }

  private sampler = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!

  /** Color que se ve en un punto de la pantalla. */
  private colorAt(x: number, y: number) {
    const c = this.sampler
    c.canvas.width = c.canvas.height = 1
    const [px, py] = [Math.round(x * this.dpr), Math.round(y * this.dpr)]
    c.drawImage(this.base, -px, -py)
    if (this.split) c.drawImage(this.top, -px, -py)
    const d = c.getImageData(0, 0, 1, 1).data
    return d[3] < 250 ? '' : '#' + [d[0], d[1], d[2]].map((n) => n.toString(16).padStart(2, '0')).join('')
  }

  /** Lupa del gotero, arriba del dedo para que no la tape. */
  private paintLoupe(x: number, y: number) {
    const ctx = this.lctx
    const R = 46
    const up = y > R * 2 + 30
    const cy = up ? y - R - 26 : y + R + 34
    const cx = Math.max(R + 6, Math.min(this.vw - R - 6, x))
    const d = this.dpr
    ctx.save()
    ctx.setTransform(d, 0, 0, d, 0, 0)
    ctx.beginPath()
    ctx.arc(cx, cy, R, 0, 7)
    ctx.fillStyle = '#cfd6e4'
    ctx.fill()
    ctx.clip()
    ctx.imageSmoothingEnabled = false
    const n = 11
    for (const c of this.split ? [this.base, this.top] : [this.base]) {
      ctx.drawImage(c, (x - n / 2) * d, (y - n / 2) * d, n * d, n * d, cx - R, cy - R, R * 2, R * 2)
    }
    ctx.restore()
    ctx.save()
    ctx.setTransform(d, 0, 0, d, 0, 0)
    ctx.lineWidth = 12
    ctx.strokeStyle = this.pickedColor || '#cfd6e4'
    ctx.beginPath()
    ctx.arc(cx, cy, R, 0, 7)
    ctx.stroke()
    ctx.lineWidth = 2.5
    ctx.strokeStyle = '#fff'
    for (const r of [R + 7, R - 7]) {
      ctx.beginPath()
      ctx.arc(cx, cy, r, 0, 7)
      ctx.stroke()
    }
    ctx.strokeStyle = '#1a2238'
    ctx.lineWidth = 1.5
    ctx.strokeRect(cx - 4, cy - 4, 8, 8)
    ctx.restore()
  }

  // ---------- vista ----------

  private resize() {
    const r = this.host.getBoundingClientRect()
    if (!r.width || !r.height) return
    const first = !this.vw
    const old = { w: this.vw, h: this.vh }
    this.vw = r.width
    this.vh = r.height
    this.inset = this.bare ? 24 : this.vw <= 1060 && r.height > 445 ? 142 : 92
    this.dpr = Math.min(window.devicePixelRatio || 1, 2.5)
    for (const c of [this.base, this.live, this.top]) {
      c.width = Math.round(this.vw * this.dpr)
      c.height = Math.round(this.vh * this.dpr)
    }
    if (!this.page) return
    // Cambiar el tamaño de un lienzo lo borra: hay que pintar todo de nuevo.
    this.dirtyBase = this.dirtyLive = true
    if (first || Math.abs(old.w - this.vw) > 60) this.fit()
    else this.clampView()
    this.paint()
  }

  /** Copia de la hoja tal como se ve, para animarla. */
  shot(): Shot | null {
    if (!this.page || this.page.inf || !this.vw) return null
    // Solo se repinta si hace falta, y la copia va a menos resolución: nadie ve el detalle en movimiento.
    if (this.base.style.transform) this.dirtyBase = true
    this.paint()
    const k = Math.min(this.dpr, 1.5)
    const v = this.view
    const x = Math.max(0, v.x)
    const y = Math.max(0, v.y)
    const w = Math.min(this.vw, v.x + this.page.w * v.s) - x
    const h = Math.min(this.vh, v.y + this.page.h * v.s) - y
    if (w < 1 || h < 1) return null
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(w * k)
    canvas.height = Math.round(h * k)
    canvas.getContext('2d')!.drawImage(this.base, x * this.dpr, y * this.dpr, w * this.dpr, h * this.dpr, 0, 0, canvas.width, canvas.height)
    return { canvas, x, y, w, h, edge: v.x }
  }

  /** Esconde o devuelve las barras. `lift`: cuánto subió el borde de arriba. La hoja crece si estaba ajustada; si no, queda donde estaba. */
  setBare(on: boolean, lift: number) {
    if (on === this.bare || !this.page) return
    const v = this.view
    this.fit()
    const fitted = !this.page.inf && Math.abs(v.s - this.view.s) < 0.001
    this.view = { ...v, y: v.y + lift }
    this.bare = on
    this.resize()
    if (fitted) this.fit()
    this.viewChanged()
  }

  /** Página completa si cabe bien; si no, a todo el ancho y desde arriba. */
  fit(whole = this.whole) {
    if (!this.vw || !this.page) return
    const m = this.vw < 600 ? 10 : 24
    if (this.page.inf) {
      const b = unionBounds(this.els)
      const h = this.vh - this.inset
      const s = b ? Math.max(0.04, Math.min(1.2, (this.vw - m * 4) / (b.x1 - b.x0), (h - m * 4) / (b.y1 - b.y0))) : 1
      this.view = b
        ? { s, x: this.vw / 2 - ((b.x0 + b.x1) / 2) * s, y: h / 2 - ((b.y0 + b.y1) / 2) * s }
        : { s, x: 0, y: 0 }
      this.redraw()
      this.on.view()
      return
    }
    this.view = this.fitted(this.page, whole)
    this.redraw()
  }

  private fitted({ w, h }: Page, whole: boolean): View {
    const m = this.vw < 600 ? 10 : 24
    const sw = (this.vw - m * 2) / w
    const sh = (this.vh - m - TOP - this.inset) / h
    const s = whole || sh > sw * 0.82 ? Math.min(sw, sh) : Math.min(sw, 1.5)
    return this.clamped({ s, x: 0, y: m + TOP }, w, h)
  }

  /** Cómo se verá otra página al llegar a ella: solo la hoja, o la mesa entera con su tapa. */
  peek(page: Page, whole: boolean, desk: boolean): Shot {
    const v = this.fitted(page, whole)
    const k = Math.min(this.dpr, 1.5)
    const x = desk ? 0 : Math.max(0, v.x)
    const y = desk ? 0 : Math.max(0, v.y)
    const w = desk ? this.vw : Math.min(this.vw, v.x + page.w * v.s) - x
    const h = desk ? this.vh : Math.min(this.vh, v.y + page.h * v.s) - y
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(w * k)
    canvas.height = Math.round(h * k)
    const ctx = canvas.getContext('2d')!
    ctx.setTransform(k * v.s, 0, 0, k * v.s, k * (v.x - x), k * (v.y - y))
    this.paintSheet(ctx, page)
    const view = { x0: (x - v.x) / v.s, y0: (y - v.y) / v.s, x1: (x + w - v.x) / v.s, y1: (y + h - v.y) / v.s }
    drawPage(ctx, page, page.els, { view, scale: v.s * k, layers: layersOf(page) })
    return { canvas, x, y, w, h, edge: v.x }
  }

  zoomBy(f: number) {
    this.zoomAt(this.vw / 2, (this.vh - this.inset) / 2, f)
  }

  private zoomAt(x: number, y: number, f: number) {
    const v = this.view
    const s = this.limit(v.s * f)
    const k = s / v.s
    this.view = { s, x: x - (x - v.x) * k, y: y - (y - v.y) * k }
    this.clampView()
    this.viewChanged()
  }

  private limit(s: number) {
    if (this.page.inf) return Math.max(0.04, Math.min(8, s))
    const min = Math.min((this.vw - 20) / this.page.w, (this.vh - this.inset - 20) / this.page.h) * 0.7
    return Math.max(min, Math.min(8, s))
  }

  private clampView() {
    if (!this.page.inf) this.view = this.clamped(this.view, this.page.w, this.page.h)
  }

  /** Deja la hoja centrada si cabe, o sin despegarse de los bordes si no. */
  private clamped({ s, x, y }: View, w: number, h: number): View {
    const pw = w * s
    const ph = h * s
    const m = 24
    const vh = this.vh - this.inset
    return {
      s,
      x: pw + m * 2 <= this.vw ? (this.vw - pw) / 2 : Math.min(m, Math.max(this.vw - pw - m, x)),
      y: ph + m * 2 <= vh ? (vh - ph) / 2 + 4 : Math.min(m + TOP, Math.max(vh - ph, y)),
    }
  }

  private viewChanged() {
    // Si redibujar es barato se hace en cada cuadro; si no, se mueve la imagen
    // ya dibujada y se redibuja nítida al soltar.
    if (this.cost < 11 || performance.now() - this.lastFull > 140 + this.cost * 2) this.dirtyBase = true
    else {
      const k = this.view.s / this.drawn.s
      const t = `translate(${this.view.x - this.drawn.x * k}px,${this.view.y - this.drawn.y * k}px) scale(${k})`
      this.base.style.transform = this.top.style.transform = t
      clearTimeout(this.settle)
      this.settle = window.setTimeout(() => this.redraw(), 90)
    }
    this.dirtyLive = true
    this.schedule()
    this.on.view()
    this.emitSelection()
  }

  toPage(x: number, y: number): Pt {
    return [(x - this.view.x) / this.view.s, (y - this.view.y) / this.view.s]
  }

  // ---------- dibujo ----------

  redraw() {
    this.dirtyBase = this.dirtyLive = true
    this.schedule()
  }

  private schedule() {
    if (!this.raf) this.raf = requestAnimationFrame(() => this.paint())
  }

  private paint() {
    cancelAnimationFrame(this.raf)
    this.raf = 0
    if (!this.page || !this.vw) return
    if (this.dirtyBase) this.paintBase()
    if (this.dirtyLive || this.dirtyBase) this.paintLive()
    this.dirtyBase = this.dirtyLive = false
    this.wake()
  }

  private clock = (e: El) => (isReel(e) && !CALM ? this.time : undefined)

  /** Vuelve a pintar cuando algún personaje cambia de dibujo. Si alguien dibuja, espera. */
  private wake() {
    clearTimeout(this.beat)
    if (CALM || this.rest || !hasReel({ els: this.els })) return
    const wait = Math.min(...this.els.filter(isReel).map((e) => untilNext(e.reel, this.time))) / this.rate
    // En una hoja muy cargada se mueve más despacio, para que el lápiz no se sienta pesado.
    this.beat = window.setTimeout(() => {
      if (this.busy || this.touches.size || document.hidden) return this.wake()
      this.redraw()
    }, Math.max(Math.min(wait, 1000), this.cost * 4))
  }

  setRest(on: boolean) {
    this.rest = on
    if (!on) this.redraw()
  }

  private toView(ctx: CanvasRenderingContext2D) {
    const k = this.dpr * this.view.s
    ctx.setTransform(k, 0, 0, k, this.dpr * this.view.x, this.dpr * this.view.y)
  }

  private split = false

  /**
   * Capas con contenido por encima de la activa. Si alguna usa tintas que se
   * mezclan con lo de abajo, se deja todo junto para que el color no cambie.
   */
  private above(): Layer[] {
    const list = this.layers.slice(this.layers.findIndex((l) => l.id === this.active) + 1)
    const ids = new Set(list.filter((l) => l.visible).map((l) => l.id))
    let any = false
    for (const e of this.els) {
      if (!ids.has(layerId(e))) continue
      if (e.t === 'trazo' && (e.tool === 'resaltador' || e.tool === 'acuarela')) return []
      any = true
    }
    return any ? list : []
  }

  private covered() {
    const list = this.layers.slice(this.layers.findIndex((l) => l.id === this.active) + 1)
    return list.some((l) => l.visible && this.els.some((e) => layerId(e) === l.id))
  }

  private current = () => this.layers.find((l) => l.id === this.active)!

  private paintBase() {
    const t = performance.now()
    const ctx = this.bctx
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, this.base.width, this.base.height)
    this.toView(ctx)
    if (!this.page.inf) {
      this.paintSheet(ctx, this.page)
    }
    const [x0, y0] = this.toPage(0, 0)
    const [x1, y1] = this.toPage(this.vw, this.vh)
    const skip = this.move ? new Set([...this.hidden, ...this.selected]) : this.hidden
    const view = { x0, y0, x1, y1 }
    const scale = this.view.s * this.dpr
    const { replay } = this
    const later = replay ? (e: El) => e.rec === replay.rec && e.at! > replay.ms : undefined
    this.time = (t - this.born) * this.rate
    const above = this.above()
    this.split = above.length > 0
    drawPage(ctx, this.page, this.els, { view, scale, skip, later, time: this.clock, under: this.paintUnder, layers: this.layers.slice(0, this.layers.length - above.length) })
    this.top.style.display = this.split ? '' : 'none'
    if (this.split) {
      this.tctx.setTransform(1, 0, 0, 1, 0, 0)
      this.tctx.clearRect(0, 0, this.top.width, this.top.height)
      this.toView(this.tctx)
      drawPage(this.tctx, this.page, this.els, { view, scale, skip, later, time: this.clock, layers: above, paper: false })
    }
    this.base.style.transform = this.top.style.transform = ''
    this.drawn = { ...this.view }
    this.cost = performance.now() - t
    this.lastFull = performance.now()
  }

  /** Sombra, tapa y papel, sin lo escrito. */
  private paintSheet(ctx: CanvasRenderingContext2D, { w, h, paper }: Page) {
    const m = SHADE_PAD + (this.binding ? EDGE : 0)
    ctx.drawImage(shade(w, h), -m, -m, w + m * 2, h + m * 2)
    this.paintBinding(ctx, w, h)
    ctx.fillStyle = PAPERS[paper].bg
    ctx.fillRect(0, 0, w, h)
  }

  /** La tapa abierta debajo de la hoja, con el tejido en el lomo. */
  private paintBinding(ctx: CanvasRenderingContext2D, w: number, h: number) {
    const b = this.binding
    if (!b) return
    const k = Math.round(h)
    if (this.stitch?.h !== k) this.stitch = { h: k, ...weave(k) }
    ctx.fillStyle = b.base
    ctx.beginPath()
    const r = 12
    const [x0, y0, x1, y1] = [-SPINE, -EDGE, w + EDGE, h + EDGE]
    ctx.moveTo(x0 + 4, y0)
    ctx.arcTo(x1, y0, x1, y1, r)
    ctx.arcTo(x1, y1, x0, y1, r)
    ctx.arcTo(x0, y1, x0, y0, 4)
    ctx.arcTo(x0, y0, x1, y0, 4)
    ctx.fill()
    for (const q of ['a', 'b', 'c'] as const) {
      ctx.fillStyle = b[q]
      ctx.fill(this.stitch[q])
    }
    // Pespunte claro por los otros tres lados.
    ctx.strokeStyle = b.a
    ctx.lineWidth = 1.6
    ctx.beginPath()
    ctx.moveTo(0, -EDGE / 2)
    ctx.arcTo(w + EDGE / 2, -EDGE / 2, w + EDGE / 2, h, 7)
    ctx.arcTo(w + EDGE / 2, h + EDGE / 2, 0, h + EDGE / 2, 7)
    ctx.lineTo(0, h + EDGE / 2)
    ctx.stroke()
  }

  private clip(ctx: CanvasRenderingContext2D) {
    if (this.page.inf) return
    ctx.beginPath()
    ctx.rect(0, 0, this.page.w, this.page.h)
    ctx.clip()
  }

  private paintLive() {
    const ctx = this.lctx
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, this.live.width, this.live.height)
    const d = this.drag
    const dark = PAPERS[this.page.paper].dark
    // Resaltador y acuarela se mezclan con lo que hay debajo también mientras se dibujan.
    const blend = d?.k === 'ink' && (d.stroke.tool === 'resaltador' || d.stroke.tool === 'acuarela')
    this.live.style.mixBlendMode = blend ? (dark ? 'screen' : 'multiply') : ''
    this.live.style.opacity = d && (d.k === 'ink' || d.k === 'shape') ? String(this.current().opacity) : ''
    this.toView(ctx)
    ctx.save()
    this.clip(ctx)
    const now = d?.k === 'ink' ? d.snapped ?? d.stroke : d?.k === 'shape' ? d.el : null
    if (now) {
      drawEl(ctx, now, dark)
      const g = this.guide
      if (g?.k === 'simetria') {
        for (const c of this.mirrors()) {
          ctx.save()
          copyTransform(ctx, c, g.cx, g.cy)
          drawEl(ctx, now, dark)
          ctx.restore()
        }
      }
    }
    if (this.move) for (const el of this.els) if (this.selected.has(el.id)) drawEl(ctx, transform(el, this.move), dark, getImage, this.clock(el))
    ctx.restore()
    const px = 1 / this.view.s
    // Con una acuarela en curso el lienzo se mezcla; la guía vuelve al soltar.
    if (this.guide) {
      drawGuide(ctx, this.guide, { dpr: this.dpr, view: this.view, vw: this.vw, vh: this.vh, page: this.page.inf ? null : this.page, dark })
      this.toView(ctx)
    }
    if (d?.k === 'pick') this.paintLoupe(d.x, d.y)
    this.toView(ctx)
    if (d?.k === 'erase') {
      ctx.beginPath()
      ctx.arc(d.x, d.y, this.eraserRadius(), 0, 7)
      ctx.fillStyle = 'rgba(140,155,190,.28)'
      ctx.strokeStyle = 'rgba(70,86,125,.75)'
      ctx.lineWidth = 1.5 * px
      ctx.fill()
      ctx.stroke()
    }
    if (d?.k === 'lasso' && d.pts.length > 1) {
      ctx.beginPath()
      d.pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
      ctx.fillStyle = 'rgba(47,85,212,.09)'
      ctx.fill()
      ctx.setLineDash([7 * px, 6 * px])
      ctx.lineWidth = 2 * px
      ctx.strokeStyle = '#2f55d4'
      ctx.stroke()
      ctx.setLineDash([])
    }
    const box = this.selBox()
    if (box) {
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0)
      ctx.strokeStyle = '#2f55d4'
      ctx.lineWidth = 1.5
      ctx.setLineDash([6, 5])
      ctx.strokeRect(box.x0, box.y0, box.x1 - box.x0, box.y1 - box.y0)
      ctx.setLineDash([])
      const dot = (x: number, y: number) => {
        ctx.beginPath()
        ctx.arc(x, y, 8, 0, 7)
        ctx.fillStyle = '#fff'
        ctx.fill()
        ctx.lineWidth = 2.5
        ctx.stroke()
      }
      const h = this.handles(box)
      ctx.beginPath()
      ctx.moveTo(h.rot[0], box.y1)
      ctx.lineTo(...h.rot)
      ctx.stroke()
      dot(...h.scale)
      dot(...h.rot)
    }
  }

  // ---------- selección ----------

  /** Caja de selección en píxeles de pantalla. */
  private selBox(): Rect | null {
    if (!this.selected.size) return null
    let els = this.els.filter((e) => this.selected.has(e.id))
    if (this.move) els = els.map((e) => transform(e, this.move!))
    const b = unionBounds(els)
    if (!b) return null
    const { s, x, y } = this.view
    return { x0: b.x0 * s + x - PAD, y0: b.y0 * s + y - PAD, x1: b.x1 * s + x + PAD, y1: b.y1 * s + y + PAD }
  }

  private handles(b: Rect): { scale: Pt; rot: Pt } {
    return { scale: [b.x1, b.y1], rot: [(b.x0 + b.x1) / 2, b.y1 + 30] }
  }

  private emitSelection() {
    this.on.selection(this.drag && this.drag.k !== 'pan' ? null : this.selBox(), this.selected.size)
  }

  clearSelection() {
    if (!this.selected.size) return
    this.selected.clear()
    this.dirtyLive = true
    this.schedule()
    this.emitSelection()
  }

  select(ids: string[]) {
    this.selected = new Set(ids)
    this.redraw()
    this.emitSelection()
  }

  selection = () => this.els.filter((e) => this.selected.has(e.id))

  deleteSelection() {
    const ids = this.selected
    this.commit(this.els.filter((e) => !ids.has(e.id)))
    this.clearSelection()
  }

  duplicateSelection() {
    this.paste(this.selection(), 28)
  }

  /** Agrega copias. Sin `offset` las centra en lo que se ve. */
  paste(els: El[], offset?: number) {
    const b = unionBounds(els)
    if (!b) return
    let dx = offset ?? 0
    let dy = offset ?? 0
    if (offset === undefined) {
      const [x, y] = this.center()
      dx = x - (b.x0 + b.x1) / 2
      dy = y - (b.y0 + b.y1) / 2
    }
    const copies = els.map((e) => ({ ...transform(e, { ox: 0, oy: 0, s: 1, r: 0, dx, dy }), id: uid(), l: this.active }))
    this.commit([...this.els, ...copies])
    this.select(copies.map((e) => e.id))
  }

  /** Cambia los elementos elegidos por otros con el mismo id. */
  updateSelection(next: El[]) {
    const by = new Map(next.map((e) => [e.id, e]))
    this.commit(this.els.map((e) => by.get(e.id) ?? e))
    this.emitSelection()
  }

  recolorSelection(c: string) {
    this.commit(this.els.map((e) => (this.selected.has(e.id) && e.t !== 'imagen' ? { ...e, c } : e)))
  }

  orderSelection(front: boolean) {
    const sel = this.selection()
    const rest = this.els.filter((e) => !this.selected.has(e.id))
    this.commit(front ? [...rest, ...sel] : [...sel, ...rest])
  }

  center(): Pt {
    const [x, y] = this.toPage(this.vw / 2, (this.vh - this.inset) / 2)
    if (this.page.inf) return [x, y]
    return [Math.max(80, Math.min(this.page.w - 80, x)), Math.max(80, Math.min(this.page.h - 80, y))]
  }

  // ---------- historia ----------

  private commit(els: El[], from = this.els, layers = this.layers) {
    if (els === from && layers === this.layers) return
    this.hist.undo.push({ els: from, layers: this.layers })
    if (this.hist.undo.length > HISTORY_MAX) this.hist.undo.shift()
    this.hist.redo = []
    this.els = els
    this.layers = layers
    this.redraw()
    this.changed()
  }

  private changed() {
    this.page = { ...this.page, els: this.els, layers: this.layers }
    if (!this.layers.some((l) => l.id === this.active)) this.active = frontLayer(this.layers)
    this.on.change(this.els, this.layers)
    this.on.layers(this.layers, this.active)
    this.emitHistory()
  }

  private emitHistory() {
    this.on.history(this.hist.undo.length > 0, this.hist.redo.length > 0)
  }

  private travel(from: Snap[], to: Snap[]) {
    if (this.drag) return
    const snap = from.pop()
    if (!snap) return
    to.push({ els: this.els, layers: this.layers })
    this.els = snap.els
    this.layers = snap.layers
    this.selected.clear()
    this.emitSelection()
    this.redraw()
    this.changed()
  }

  undo = () => this.travel(this.hist.undo, this.hist.redo)
  redo = () => this.travel(this.hist.redo, this.hist.undo)

  /** Quita lo dibujado. Las líneas de una lámina y la foto de calcar se quedan. */
  clearPage() {
    const kept = new Set(this.layers.filter((l) => l.lock).map((l) => l.id))
    const rest = this.els.filter((e) => kept.has(layerId(e)))
    if (rest.length < this.els.length) this.commit(rest)
    this.clearSelection()
  }

  // ---------- capas ----------

  setActive(id: string) {
    if (id === this.active) return
    this.active = id
    this.clearSelection()
    this.on.layers(this.layers, id)
    this.redraw()
  }

  /** Cambia las capas y, si hace falta, el contenido, en un solo paso de deshacer. */
  setLayers(layers: Layer[], els = this.els, active = this.active) {
    this.clearSelection()
    this.active = active
    this.commit(els, this.els, layers)
  }

  /** Para la barra de opacidad: solo el primer cambio del gesto entra en la historia. */
  tweakLayers(layers: Layer[], first: boolean) {
    if (first) return this.setLayers(layers)
    this.layers = layers
    this.redraw()
    this.changed()
  }

  content = () => this.els

  private mine = () => this.els.filter((e) => layerId(e) === this.active)

  // ---------- texto ----------

  hide(id: string | null) {
    this.hidden = new Set(id ? [id] : [])
    this.redraw()
  }

  /** Guarda un texto nuevo o editado. Si quedó vacío, lo quita. */
  putText(el: TextEl) {
    const has = this.els.some((e) => e.id === el.id)
    this.hidden.clear()
    if (!el.text.trim()) {
      if (has) this.commit(this.els.filter((e) => e.id !== el.id))
      else this.redraw()
    } else this.commit(has ? this.els.map((e) => (e.id === el.id ? el : e)) : [...this.els, { ...el, l: this.active, ...this.stamp?.() }])
  }

  /** Hay un trazo o arrastre en curso. */
  get busy() {
    return !!this.drag || !!this.pinch
  }

  has = (id: string) => this.els.some((e) => e.id === id)
  find = (id: string) => this.els.find((e) => e.id === id)

  /** Cambia la letra a mano por texto en un solo paso de deshacer. */
  replace(ids: Set<string>, el: El) {
    const at = this.els.reduce((last, e, i) => (ids.has(e.id) ? i : last), -1)
    this.commit(this.els.flatMap((e, i) => (i === at ? [{ ...el, l: e.l, rec: el.rec ?? e.rec, at: el.at ?? e.at }] : ids.has(e.id) || e.id === el.id ? [] : [e])))
    for (const id of ids) this.selected.delete(id)
    this.emitSelection()
  }

  add(el: El) {
    this.commit([...this.els, { ...el, l: this.active, ...this.stamp?.() }])
  }

  // ---------- entrada ----------

  private local(e: PointerEvent): Pt {
    const r = this.host.getBoundingClientRect()
    return [e.clientX - r.left, e.clientY - r.top]
  }

  private eraserRadius = () => this.state.size / 2 / Math.max(0.6, Math.min(this.view.s, 2))

  private fingerDraws() {
    const { finger, tool } = this.state
    if (tool === 'lazo' || tool === 'texto' || tool === 'balde' || this.picking) return true
    return finger === 'si' || (finger === 'auto' && !this.penSeen)
  }

  private down = (e: PointerEvent) => {
    const [x, y] = this.local(e)
    try {
      this.host.setPointerCapture(e.pointerId)
    } catch { /* el puntero ya se soltó */ }
    if (e.pointerType === 'touch') {
      // Con el lápiz apoyado o recién levantado, lo que toca es la palma.
      if ((this.drag && this.dragType === 'pen') || e.timeStamp - this.penAt < 350) return
      if (this.drag && this.dragType === 'touch' && this.drag.k !== 'pan' && e.timeStamp - this.dragStart > 260) return
      if (this.locked && this.drag?.k !== 'ruler') {
        // Con la hoja quieta solo cuenta un dedo a la vez, y nada tan ancho como una mano.
        if (this.drag || Math.max(e.width, e.height) > PALM) return
        if (this.fingerDraws() || this.onGuide(x, y)) {
          this.touches.clear()
          this.touches.set(e.pointerId, { x, y, x0: x, y0: y })
          this.tap = { n: 1, t: e.timeStamp, moved: false }
          this.begin(e, x, y)
        }
        return
      }
      // Mientras una hoja pasa, los demás dedos no cuentan.
      if (this.turning) return
      if (!this.touches.size) this.noTurn = 0
      if (!this.touches.size) this.tap = { n: 0, t: e.timeStamp, moved: false }
      this.touches.set(e.pointerId, { x, y, x0: x, y0: y })
      this.tap.n = Math.max(this.tap.n, this.touches.size)
      if (this.touches.size === 1) {
        if (this.fingerDraws() || this.onGuide(x, y)) this.begin(e, x, y)
        else this.start({ k: 'pan', x, y, x0: x, y0: y, t0: e.timeStamp }, e)
      } else if (this.drag?.k === 'ruler' && this.touches.size === 2) {
        const [a, b] = [...this.touches.values()]
        this.end()
        this.twist = { a: Math.atan2(b.y - a.y, b.x - a.x), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, g: this.guide as Extract<Guide, { k: 'regla' }> }
      } else {
        this.twist = null
        this.abort()
        this.startPinch()
      }
      return
    }
    if (e.pointerType === 'pen') {
      this.penSeen = true
      this.penAt = e.timeStamp
      this.touches.clear()
      if (this.turning) this.endTurn(e.timeStamp, true)
      this.pinch = null
      this.abort()
    }
    if (this.drag) return
    if (e.pointerType === 'mouse' && (e.button === 1 || this.space)) {
      this.start({ k: 'pan', x, y, x0: x, y0: y, t0: Infinity }, e)
      return
    }
    if (e.pointerType === 'mouse' && e.button !== 0) return
    this.begin(e, x, y)
  }

  private start(d: Drag, e: PointerEvent) {
    this.drag = d
    this.dragId = e.pointerId
    this.dragType = e.pointerType
    this.dragStart = e.timeStamp
    if (d.k !== 'pan') this.on.drawing(true)
    this.dirtyLive = true
    this.schedule()
  }

  /** Se tocó la regla o un punto de fuga. */
  private onGuide(x: number, y: number): 'ruler' | 'spin' | number | null {
    const g = this.guide
    if (g?.k === 'regla') {
      const { u, v } = onRuler(g, x, y)
      const half = rulerLength(this.vw) / 2
      if (Math.abs(u) > half || Math.abs(v) > RULER.half) return null
      return Math.abs(Math.abs(u) - (half - 34)) < 24 ? 'spin' : 'ruler'
    }
    if (g?.k === 'perspectiva') {
      const i = g.pts.findIndex((p) => Math.hypot(p[0] * this.view.s + this.view.x - x, p[1] * this.view.s + this.view.y - y) < 24)
      return i < 0 ? null : i
    }
    return null
  }

  /** Borde de la regla en el que se apoya un trazo que empieza ahí. */
  private edgeRail(e: PointerEvent, x: number, y: number): Rail | null {
    const g = this.guide
    if (g?.k !== 'regla') return null
    const { u, v } = onRuler(g, x, y)
    if (Math.abs(u) > rulerLength(this.vw) / 2) return null
    const out = Math.abs(v) - RULER.half
    // Con el lápiz también vale caer un poco adentro; el dedo ahí mueve la regla.
    if (out > RULER.near || out < (e.pointerType === 'touch' ? 0 : -12)) return null
    const side = Math.sign(v) * (RULER.half + (this.state.size * this.view.s) / 2)
    const [rx, ry] = this.toPage(g.x - Math.sin(g.a) * side, g.y + Math.cos(g.a) * side)
    return { x: rx, y: ry, dx: Math.cos(g.a), dy: Math.sin(g.a) }
  }

  private begin(e: PointerEvent, x: number, y: number) {
    const [px, py] = this.toPage(x, y)
    if (this.picking) {
      this.pickedColor = this.colorAt(x, y)
      this.start({ k: 'pick', x, y }, e)
      return
    }
    const rail = isInk(this.state.tool) ? this.edgeRail(e, x, y) : null
    const grab = rail ? null : this.onGuide(x, y)
    if (typeof grab === 'number') return this.start({ k: 'vanish', i: grab }, e)
    if (grab) return this.start({ k: 'ruler', x, y, spin: grab === 'spin', g: this.guide as Extract<Guide, { k: 'regla' }> }, e)
    // El botón lateral o la goma del lápiz borran sin cambiar de herramienta.
    const { tool } = e.pointerType === 'pen' && e.buttons & 34 ? { tool: 'goma' as Tool } : this.state
    if (this.selected.size) {
      const box = this.selBox()!
      const h = this.handles(box)
      const near = (p: Pt) => Math.hypot(p[0] - x, p[1] - y) < 26
      const k = near(h.scale) ? 'scale' : near(h.rot) ? 'rotate'
        : x > box.x0 && x < box.x1 && y > box.y0 && y < box.y1 ? 'move' : null
      if (k) {
        const [cx, cy] = this.toPage((box.x0 + box.x1) / 2, (box.y0 + box.y1) / 2)
        const [ox, oy] = this.toPage(box.x0 + PAD, box.y0 + PAD)
        const m = { ox: k === 'scale' ? ox : cx, oy: k === 'scale' ? oy : cy, s: 1, r: 0, dx: 0, dy: 0 }
        this.start({ k, x: px, y: py, m }, e)
        this.move = m
        this.redraw()
        this.emitSelection()
        return
      }
      this.clearSelection()
      if (tool !== 'lazo') return
    }
    if (!this.current().visible || this.current().lock) {
      this.on.hiddenLayer(!!this.current().lock)
      return
    }
    if (isInk(tool)) {
      const pr = e.pointerType === 'pen' ? this.pressure(e) : 0.45
      const stroke: Stroke = { t: 'trazo', id: uid(), l: this.active, tool, c: this.state.color, w: this.state.size, p: [...(rail ? onRail(rail, px, py) : [px, py]).map(round), round(pr)] }
      const seek = this.guide?.k === 'perspectiva' && this.guide.snap
      this.start({ k: 'ink', stroke, snapped: null, vx: x, vy: y, vt: e.timeStamp, pr, ax: x, ay: y, rail, seek }, e)
    } else if (tool === 'balde') this.start({ k: 'fill', x, y, moved: false }, e)
    else if (tool === 'goma') {
      this.start({ k: 'erase', x: px, y: py, before: this.els }, e)
      this.eraseTo(px, py)
    } else if (tool === 'formas') this.start({ k: 'shape', x: px, y: py, el: null }, e)
    else if (tool === 'lazo') this.start({ k: 'lasso', pts: [[px, py]] }, e)
    else this.start({ k: 'text', x, y, moved: false }, e)
  }

  private pressure = (e: PointerEvent) => Math.pow(Math.max(0.04, e.pressure || 0.5), 0.8)

  private pinchStep() {
    cancelAnimationFrame(this.pinchRaf)
    this.pinchRaf = 0
    if (!this.pinch || this.touches.size < 2) return
    const [a, b] = [...this.touches.values()]
    const { d, mx, my, v } = this.pinch
    const [cx, cy, gap] = [(a.x + b.x) / 2, (a.y + b.y) / 2, Math.hypot(a.x - b.x, a.y - b.y)]
    if (!this.pinch.zoom) {
      if (Math.abs(gap - d) > Math.max(26, d * 0.12)) this.pinch.zoom = true
      else if (this.tryTurn(cx, cx - mx, cy - my, performance.now())) {
        this.view = { ...v }
        this.redraw()
        return
      }
    }
    const s = this.limit((v.s * gap) / d)
    const k = s / v.s
    this.view = { s, x: cx - (mx - v.x) * k, y: cy - (my - v.y) * k }
    this.clampView()
    this.viewChanged()
  }

  private startPinch() {
    const [a, b] = [...this.touches.values()]
    this.pinch = {
      d: Math.max(10, Math.hypot(a.x - b.x, a.y - b.y)),
      mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, v: { ...this.view },
    }
  }

  private moveEv = (e: PointerEvent) => {
    const [x, y] = this.local(e)
    if (e.pointerType === 'pen') this.penAt = e.timeStamp
    const t = this.touches.get(e.pointerId)
    if (t) {
      t.x = x
      t.y = y
      if (Math.hypot(x - t.x0, y - t.y0) > 14) this.tap.moved = true
    }
    if (this.twist) {
      if (!t || this.touches.size < 2) return
      const [a, b] = [...this.touches.values()]
      const { g, mx, my } = this.twist
      const spin = Math.atan2(b.y - a.y, b.x - a.x) - this.twist.a
      const [cx, cy] = [(a.x + b.x) / 2, (a.y + b.y) / 2]
      const [ox, oy] = [g.x - mx, g.y - my]
      this.moveGuide({ ...g, a: settleAngle(g.a + spin), x: cx + ox * Math.cos(spin) - oy * Math.sin(spin), y: cy + ox * Math.sin(spin) + oy * Math.cos(spin) })
      this.dirtyLive = true
      this.schedule()
      return
    }
    if (this.turning) {
      if (t) this.turnTo([...this.touches.values()].reduce((n, q) => n + q.x, 0) / this.touches.size, e.timeStamp)
      return
    }
    if (this.pinch) {
      // Los dos dedos llegan en avisos separados: se miran juntos, una vez por cuadro.
      if (t && this.touches.size > 1 && !this.pinchRaf) this.pinchRaf = requestAnimationFrame(() => this.pinchStep())
      return
    }
    const drag = this.drag
    if (!drag || e.pointerId !== this.dragId) return
    const [px, py] = this.toPage(x, y)
    switch (drag.k) {
      case 'pan':
        if (drag.t0 !== Infinity && this.tryTurn(x, x - drag.x0, y - drag.y0, e.timeStamp)) return
        this.view.x += x - drag.x
        this.view.y += y - drag.y
        drag.x = x
        drag.y = y
        this.clampView()
        this.viewChanged()
        return
      case 'ink': {
        const list = e.getCoalescedEvents?.() ?? []
        for (const c of list.length ? list : [e]) this.inkPoint(drag, c)
        if (Math.hypot(x - drag.ax, y - drag.ay) > 5) {
          drag.ax = x
          drag.ay = y
          clearTimeout(this.hold)
          if (!drag.snapped && !drag.rail && !drag.seek) this.hold = window.setTimeout(() => this.snap(drag), HOLD_MS)
        }
        break
      }
      case 'erase':
        this.eraseTo(px, py)
        break
      case 'shape': {
        let w = px - drag.x
        let h = py - drag.y
        const { shape, fill, color, size } = this.state
        if (e.shiftKey && shape !== 'linea' && shape !== 'flecha') {
          const m = Math.max(Math.abs(w), Math.abs(h))
          w = Math.sign(w || 1) * m
          h = Math.sign(h || 1) * m
        } else if (shape === 'linea' || shape === 'flecha') {
          // Se endereza sola cuando va casi horizontal o vertical.
          if (Math.abs(h) < Math.abs(w) * 0.035) h = 0
          if (Math.abs(w) < Math.abs(h) * 0.035) w = 0
        }
        if (Math.hypot(w, h) * this.view.s > 6) {
          drag.el = {
            t: 'forma', id: drag.el?.id ?? uid(), l: this.active, kind: shape, c: color, sw: size, fill,
            cx: drag.x + w / 2, cy: drag.y + h / 2, w, h, r: 0,
          }
        }
        break
      }
      case 'lasso':
        drag.pts.push([px, py])
        break
      case 'move':
        drag.m = this.move = { ...drag.m, dx: px - drag.x, dy: py - drag.y }
        break
      case 'scale': {
        const from = Math.hypot(drag.x - drag.m.ox, drag.y - drag.m.oy)
        const to = Math.hypot(px - drag.m.ox, py - drag.m.oy)
        drag.m = this.move = { ...drag.m, s: Math.max(0.08, Math.min(20, to / Math.max(1, from))) }
        break
      }
      case 'rotate': {
        let r = Math.atan2(py - drag.m.oy, px - drag.m.ox) - Math.atan2(drag.y - drag.m.oy, drag.x - drag.m.ox)
        const q = Math.round(r / (Math.PI / 4)) * (Math.PI / 4)
        if (Math.abs(r - q) < 0.06) r = q
        drag.m = this.move = { ...drag.m, r }
        break
      }
      case 'pick':
        drag.x = x
        drag.y = y
        this.pickedColor = this.colorAt(x, y) || this.pickedColor
        break
      case 'ruler': {
        const { g } = drag
        if (drag.spin) {
          // Gira alrededor del centro, siguiendo la mano.
          const d = Math.atan2(y - g.y, x - g.x) - Math.atan2(drag.y - g.y, drag.x - g.x)
          this.moveGuide({ ...g, a: settleAngle(g.a + d) })
        } else this.moveGuide({ ...g, x: Math.max(20, Math.min(this.vw - 20, g.x + x - drag.x)), y: Math.max(20, Math.min(this.vh - this.inset, g.y + y - drag.y)) })
        break
      }
      case 'vanish': {
        const g = this.guide as Extract<Guide, { k: 'perspectiva' }>
        // Las dos fugas comparten el horizonte.
        this.moveGuide({ ...g, pts: g.pts.map((p, i) => [i === drag.i ? px : p[0], py]) })
        break
      }
      case 'fill':
      case 'text':
        if (Math.hypot(x - drag.x, y - drag.y) > 12) drag.moved = true
    }
    this.dirtyLive = true
    this.schedule()
  }

  private inkPoint(d: Extract<Drag, { k: 'ink' }>, e: PointerEvent) {
    if (d.snapped) return
    const [x, y] = this.local(e)
    const dist = Math.hypot(x - d.vx, y - d.vy)
    if (dist < 0.6) return
    if (e.pointerType === 'pen') d.pr = this.pressure(e)
    else {
      // Sin lápiz no hay presión: rápido es fino, despacio es grueso.
      const v = dist / Math.max(1, e.timeStamp - d.vt)
      d.pr += (0.85 - Math.min(0.62, v * 0.28) - d.pr) * 0.18
    }
    d.vx = x
    d.vy = y
    d.vt = e.timeStamp
    let [px, py] = this.toPage(x, y)
    if (d.seek && this.guide?.k === 'perspectiva') {
      const [sx, sy] = d.stroke.p
      if (Math.hypot(px - sx, py - sy) * this.view.s < 12) return
      d.rail = railFor(this.guide, sx, sy, px, py)
      d.seek = false
    }
    if (d.rail) [px, py] = onRail(d.rail, px, py)
    d.stroke.p.push(round(px), round(py), round(d.pr))
    // Objeto nuevo en cada paso: el contorno se guarda en caché por objeto.
    d.stroke = { ...d.stroke }
  }

  /** Al dejar la punta quieta, la línea o figura se endereza. */
  private snap(d: Extract<Drag, { k: 'ink' }>) {
    if (this.drag !== d) return
    const f = recognize(d.stroke.p)
    if (!f) return
    if (f.kind === 'linea') {
      const p: number[] = []
      const n = 16
      for (let i = 0; i <= n; i++) {
        const k = i / n - 0.5
        p.push(round(f.cx + f.w * k), round(f.cy + f.h * k), 0.5)
      }
      d.snapped = { ...d.stroke, p }
    } else if (d.stroke.tool !== 'resaltador' && d.stroke.tool !== 'acuarela') {
      d.snapped = { ...f, t: 'forma', id: d.stroke.id, l: d.stroke.l, c: d.stroke.c, sw: d.stroke.w, fill: false }
    }
    this.dirtyLive = true
    this.schedule()
  }

  private eraseTo(x: number, y: number) {
    const d = this.drag as Extract<Drag, { k: 'erase' }>
    const mine = this.mine()
    let next = erase(mine, d.x, d.y, x, y, this.eraserRadius(), this.state.eraserWhole)
    const g = this.guide
    if (g?.k === 'simetria') {
      for (const c of this.mirrors()) next = erase(next, ...copyPoint(c, g.cx, g.cy, d.x, d.y), ...copyPoint(c, g.cx, g.cy, x, y), this.eraserRadius(), this.state.eraserWhole)
    }
    if (next !== mine) {
      this.els = mine.length === this.els.length ? next : [...this.els.filter((e) => layerId(e) !== this.active), ...next]
      this.dirtyBase = true
    }
    d.x = x
    d.y = y
  }

  private up = (e: PointerEvent) => {
    if (e.pointerType === 'pen') this.penAt = e.timeStamp
    if (this.pinchRaf) this.pinchStep()
    const wasTouch = this.touches.delete(e.pointerId)
    if (this.twist) {
      if (!this.touches.size) this.twist = null
      return
    }
    if (this.turning) {
      // Con dos dedos basta soltar uno para decidir; el otro ya no hace nada.
      this.endTurn(e.timeStamp)
      return
    }
    if (this.pinch) {
      if (this.touches.size < 2) this.pinch = null
      if (!this.touches.size) this.multiTap(e.timeStamp)
      return
    }
    if (!this.drag || e.pointerId !== this.dragId) {
      if (wasTouch && !this.touches.size) this.multiTap(e.timeStamp)
      return
    }
    this.finish(e)
  }

  /** ¿Este movimiento es para pasar la hoja? Solo si va de lado y la hoja cabe a lo ancho. */
  private tryTurn(x: number, dx: number, dy: number, t: number) {
    const fits = !this.page.inf && this.page.w * this.view.s <= this.vw + 2
    if (!fits || Math.abs(dx) < 16 || Math.abs(dx) < Math.abs(dy) * 1.7) return false
    const dir = dx < 0 ? 1 : -1
    if (this.noTurn === dir) return false
    if (!this.on.turnStart(dir)) {
      this.noTurn = dir
      return false
    }
    this.turning = { dir, x0: x, x, t, v: 0, p: 0 }
    return true
  }

  private turnTo(x: number, t: number) {
    const g = this.turning!
    const dt = t - g.t
    if (dt > 0) {
      g.v = g.v * 0.6 + ((((g.x - x) * g.dir) / dt) * 0.4)
      g.x = x
      g.t = t
    }
    g.p = Math.max(0, Math.min(1, ((g.x0 - x) * g.dir) / (Math.min(this.vw, 900) * 0.62)))
    this.on.turnMove(g.p)
  }

  /** Pasa si va por la mitad o si se soltó con impulso; si no, la hoja vuelve. */
  private endTurn(t: number, cancel = false) {
    const g = this.turning!
    const v = t - g.t > 90 ? 0 : g.v
    this.turning = this.pinch = this.drag = null
    this.on.turnEnd(!cancel && (v > 0.35 ? g.p > 0.03 : v > -0.25 && g.p > 0.42))
  }

  private multiTap(t: number) {
    if (this.tap.moved || t - this.tap.t > 320) return
    if (this.tap.n === 2) this.undo()
    if (this.tap.n === 3) this.redo()
  }

  private end() {
    const d = this.drag
    clearTimeout(this.hold)
    this.drag = null
    this.move = null
    if (d && d.k !== 'pan') this.on.drawing(false)
    this.dirtyLive = true
    this.schedule()
    return d
  }

  private finish(e: PointerEvent) {
    const d = this.end()
    if (!d) return
    const [x, y] = this.local(e)
    switch (d.k) {
      case 'ink':
        this.append(this.withCopies(d.snapped ?? d.stroke))
        if (this.state.tidy && this.straight && !d.snapped && !d.rail && !d.seek) this.tidyUp(d.stroke)
        if (this.guide?.k !== 'simetria') this.on.stroke(d.stroke, !!d.snapped)
        break
      case 'erase':
        if (this.els !== d.before) {
          const after = this.bake(this.els)
          this.els = d.before
          this.commit(after)
        }
        break
      case 'shape':
        if (d.el) this.append(this.withCopies(d.el))
        break
      case 'fill':
        if (!d.moved) this.pour(...this.toPage(d.x, d.y))
        break
      case 'pick':
        if (this.pickedColor) this.on.picked(this.pickedColor)
        break
      case 'lasso': {
        const len = d.pts.length
        const [px, py] = d.pts[0]
        const span = Math.max(...d.pts.map((p) => Math.hypot(p[0] - px, p[1] - py))) * this.view.s
        if (len < 3 || span < 12) {
          const hit = this.mine().reverse().find((el) => hitTest(el, px, py, 12 / this.view.s))
          this.select(hit ? [hit.id] : [])
        } else this.select(this.mine().filter((el) => inLasso(el, d.pts)).map((el) => el.id))
        break
      }
      case 'move':
      case 'scale':
      case 'rotate': {
        const { m } = d
        if (m.dx || m.dy || m.r || m.s !== 1) {
          this.commit(this.els.map((el) => (this.selected.has(el.id) ? transform(el, m) : el)))
        } else {
          this.redraw()
          const only = this.selection()
          if (d.k === 'move' && only.length === 1 && only[0].t === 'texto') this.on.text({ el: only[0] })
        }
        this.emitSelection()
        break
      }
      case 'text': {
        if (d.moved) break
        const [px, py] = this.toPage(x, y)
        const hit = this.mine().reverse().find((el) => el.t === 'texto' && hitTest(el, px, py, 8))
        if (hit) this.on.text({ el: hit as TextEl })
        else if (this.page.inf || (px >= 0 && py >= 0 && px <= this.page.w && py <= this.page.h)) this.on.text({ x: px, y: py })
      }
    }
  }

  /** Agrega elementos pintándolos encima, sin redibujar toda la página. */
  private append(list: El[]) {
    if (this.stamp) list = list.map((el) => ({ ...el, ...this.stamp!() }))
    const clean = !this.dirtyBase && !this.base.style.transform && this.current().opacity === 1 && (this.split || !this.covered())
    this.commit([...this.els, ...list])
    if (!clean) return
    this.dirtyBase = false
    const ctx = this.bctx
    this.toView(ctx)
    ctx.save()
    this.clip(ctx)
    for (const el of list) drawEl(ctx, el, PAPERS[this.page.paper].dark, getImage, this.clock(el))
    ctx.restore()
    this.paintLive()
    this.dirtyLive = false
  }

  /** Corrige lo que se acaba de dibujar. Va en un paso aparte: al deshacer vuelve el trazo como era. */
  private tidyUp(s: Stroke) {
    const mine = this.els.find((e) => e.id === s.id)
    const better = mine?.t === 'trazo' && tidy(mine)
    if (!better) return
    const ids = new Map(this.withCopies(better).map((e) => [e.id, e]))
    this.commit(this.els.map((e) => ids.get(e.id) ?? e))
  }

  private cancel = (e: PointerEvent) => {
    this.touches.delete(e.pointerId)
    if (this.turning) return this.endTurn(e.timeStamp, true)
    if (this.touches.size < 2) this.pinch = this.twist = null
    if (e.pointerId !== this.dragId || !this.drag) return
    // Si el sistema interrumpe un trazo ya avanzado, se conserva.
    if (this.drag.k === 'ink' && this.drag.stroke.p.length > 24) this.finish(e)
    else this.abort()
  }

  private abort() {
    const d = this.end()
    if (d?.k === 'erase') this.els = d.before
    if (d && d.k !== 'pan') {
      this.redraw()
      this.emitSelection()
    }
  }

  private wheel = (e: WheelEvent) => {
    e.preventDefault()
    if (this.locked) return
    if (e.ctrlKey || e.metaKey) {
      const r = this.host.getBoundingClientRect()
      this.zoomAt(e.clientX - r.left, e.clientY - r.top, Math.exp(-e.deltaY * 0.006))
      return
    }
    this.view.x -= e.shiftKey ? e.deltaY : e.deltaX
    this.view.y -= e.shiftKey ? 0 : e.deltaY
    this.clampView()
    this.viewChanged()
  }
}

export const DEFAULT_COLORS: Record<InkTool | 'balde' | 'formas' | 'texto', string> = {
  pluma: '#1a2238', boligrafo: '#2f55d4', lapiz: '#4a4f5c', pincel: '#e0483e',
  acuarela: '#2a9d9a', resaltador: '#ffe14d', balde: '#ffc531', formas: '#1a2238', texto: '#1a2238',
}
