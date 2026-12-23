import type { El, InkTool, Layer, Page, ShapeEl, ShapeKind, Stroke, TextEl, Tool } from '../types'
import { isInk, uid } from '../types'
import { drawEl, drawPage } from './draw'
import { erase, hitTest, inLasso, recognize, round, transform, unionBounds, type Move, type Pt, type Rect } from './geometry'
import { imagesOf, onImage } from './images'
import { layerId, layersOf } from './layers'
import { PAPERS } from './paper'

export interface ToolState {
  tool: Tool
  color: string
  size: number
  shape: ShapeKind
  fill: boolean
  eraserWhole: boolean
  /** `auto`: el dedo dibuja hasta que aparece un lápiz. */
  finger: 'auto' | 'si' | 'no'
}

interface Snap { els: El[]; layers: Layer[] }
/** `view` recuerda dónde se estaba en una hoja infinita. */
export interface History { undo: Snap[]; redo: Snap[]; view?: View }
export const newHistory = (): History => ({ undo: [], redo: [] })

export interface EngineEvents {
  change(els: El[], layers: Layer[]): void
  layers(layers: Layer[], active: string): void
  /** Se intentó escribir en una capa oculta. */
  hiddenLayer(): void
  history(canUndo: boolean, canRedo: boolean): void
  selection(rect: Rect | null, count: number): void
  text(at: { x: number; y: number } | { el: TextEl }): void
  view(): void
  swipe(dir: 1 | -1): void
  drawing(active: boolean): void
  /** Se terminó un trazo a mano. */
  stroke(s: Stroke): void
}

interface View { s: number; x: number; y: number }
interface Touch { x: number; y: number; x0: number; y0: number }
type Drag =
  | { k: 'ink'; stroke: Stroke; snapped: El | null; vx: number; vy: number; vt: number; pr: number; ax: number; ay: number }
  | { k: 'erase'; x: number; y: number; before: El[] }
  | { k: 'shape'; x: number; y: number; el: ShapeEl | null }
  | { k: 'lasso'; pts: Pt[] }
  | { k: 'move' | 'scale' | 'rotate'; x: number; y: number; m: Move }
  | { k: 'text'; x: number; y: number; moved: boolean }
  | { k: 'pan'; x: number; y: number; x0: number; y0: number; t0: number }

const HOLD_MS = 520
const HISTORY_MAX = 120
const PAD = 14

/** Lienzo del editor: dibuja la página, recibe lápiz, dedo y ratón, y guarda la historia. */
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
  private pinch: { d: number; mx: number; my: number; v: View } | null = null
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
  /** Franja inferior que tapa la bandeja de herramientas. */
  inset = 96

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
    this.stop.forEach((f) => f())
    this.base.remove()
    this.live.remove()
    this.top.remove()
  }

  load(page: Page, hist: History) {
    this.abort()
    if (this.page?.inf) this.hist.view = this.view
    this.page = page
    this.els = page.els
    this.layers = layersOf(page)
    this.active = this.layers[this.layers.length - 1].id
    this.on.layers(this.layers, this.active)
    this.hist = hist
    this.selected.clear()
    this.hidden.clear()
    this.emitSelection()
    this.emitHistory()
    if (page.inf && hist.view) {
      this.view = { ...hist.view }
      this.redraw()
    } else this.fit()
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

  // ---------- vista ----------

  private resize() {
    const r = this.host.getBoundingClientRect()
    if (!r.width || !r.height) return
    const first = !this.vw
    const old = { w: this.vw, h: this.vh }
    this.vw = r.width
    this.vh = r.height
    this.inset = this.vw <= 860 && r.height > 445 ? 136 : 92
    this.dpr = Math.min(window.devicePixelRatio || 1, 2.5)
    for (const c of [this.base, this.live, this.top]) {
      c.width = Math.round(this.vw * this.dpr)
      c.height = Math.round(this.vh * this.dpr)
    }
    if (!this.page) return
    if (first || Math.abs(old.w - this.vw) > 60) this.fit()
    else this.clampView()
    this.paint()
  }

  /** Página completa si cabe bien; si no, a todo el ancho y desde arriba. */
  fit(whole = false) {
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
    const sw = (this.vw - m * 2) / this.page.w
    const sh = (this.vh - m - this.inset) / this.page.h
    const s = whole || sh > sw * 0.82 ? Math.min(sw, sh) : Math.min(sw, 1.5)
    this.view = { s, x: (this.vw - this.page.w * s) / 2, y: m }
    this.clampView()
    this.redraw()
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
    if (this.page.inf) return
    const { w, h } = this.page
    const v = this.view
    const pw = w * v.s
    const ph = h * v.s
    const m = 24
    const vh = this.vh - this.inset
    v.x = pw + m * 2 <= this.vw ? (this.vw - pw) / 2 : Math.min(m, Math.max(this.vw - pw - m, v.x))
    v.y = ph + m * 2 <= vh ? (vh - ph) / 2 + 4 : Math.min(m, Math.max(vh - ph, v.y))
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
      ctx.save()
      ctx.shadowColor = 'rgba(12,22,52,.28)'
      ctx.shadowBlur = 26 * this.dpr
      ctx.shadowOffsetY = 8 * this.dpr
      ctx.fillStyle = PAPERS[this.page.paper].bg
      ctx.fillRect(0, 0, this.page.w, this.page.h)
      ctx.restore()
    }
    const [x0, y0] = this.toPage(0, 0)
    const [x1, y1] = this.toPage(this.vw, this.vh)
    const skip = this.move ? new Set([...this.hidden, ...this.selected]) : this.hidden
    const view = { x0, y0, x1, y1 }
    const scale = this.view.s * this.dpr
    const { replay } = this
    const later = replay ? (e: El) => e.rec === replay.rec && e.at! > replay.ms : undefined
    const above = this.above()
    this.split = above.length > 0
    drawPage(ctx, this.page, this.els, { view, scale, skip, later, layers: this.layers.slice(0, this.layers.length - above.length) })
    this.top.style.display = this.split ? '' : 'none'
    if (this.split) {
      this.tctx.setTransform(1, 0, 0, 1, 0, 0)
      this.tctx.clearRect(0, 0, this.top.width, this.top.height)
      this.toView(this.tctx)
      drawPage(this.tctx, this.page, this.els, { view, scale, skip, later, layers: above, paper: false })
    }
    this.base.style.transform = this.top.style.transform = ''
    this.drawn = { ...this.view }
    this.cost = performance.now() - t
    this.lastFull = performance.now()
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
    if (d?.k === 'ink') drawEl(ctx, d.snapped ?? d.stroke, dark)
    if (d?.k === 'shape' && d.el) drawEl(ctx, d.el, dark)
    if (this.move) for (const el of this.els) if (this.selected.has(el.id)) drawEl(ctx, transform(el, this.move), dark)
    ctx.restore()
    const px = 1 / this.view.s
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
    if (!this.layers.some((l) => l.id === this.active)) this.active = this.layers[this.layers.length - 1].id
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

  clearPage() {
    if (this.els.length) this.commit([])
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
    if (tool === 'lazo' || tool === 'texto') return true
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
      if (!this.touches.size) this.tap = { n: 0, t: e.timeStamp, moved: false }
      this.touches.set(e.pointerId, { x, y, x0: x, y0: y })
      this.tap.n = Math.max(this.tap.n, this.touches.size)
      if (this.touches.size === 1) {
        if (this.fingerDraws()) this.begin(e, x, y)
        else this.start({ k: 'pan', x, y, x0: x, y0: y, t0: e.timeStamp }, e)
      } else {
        this.abort()
        this.startPinch()
      }
      return
    }
    if (e.pointerType === 'pen') {
      this.penSeen = true
      this.penAt = e.timeStamp
      this.touches.clear()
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

  private begin(e: PointerEvent, x: number, y: number) {
    const [px, py] = this.toPage(x, y)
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
    if (!this.current().visible) {
      this.on.hiddenLayer()
      return
    }
    if (isInk(tool)) {
      const pr = e.pointerType === 'pen' ? this.pressure(e) : 0.45
      const stroke: Stroke = { t: 'trazo', id: uid(), l: this.active, tool, c: this.state.color, w: this.state.size, p: [round(px), round(py), round(pr)] }
      this.start({ k: 'ink', stroke, snapped: null, vx: x, vy: y, vt: e.timeStamp, pr, ax: x, ay: y }, e)
    } else if (tool === 'goma') {
      this.start({ k: 'erase', x: px, y: py, before: this.els }, e)
      this.eraseTo(px, py)
    } else if (tool === 'formas') this.start({ k: 'shape', x: px, y: py, el: null }, e)
    else if (tool === 'lazo') this.start({ k: 'lasso', pts: [[px, py]] }, e)
    else this.start({ k: 'text', x, y, moved: false }, e)
  }

  private pressure = (e: PointerEvent) => Math.pow(Math.max(0.04, e.pressure || 0.5), 0.8)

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
    if (this.pinch) {
      if (!t || this.touches.size < 2) return
      const [a, b] = [...this.touches.values()]
      const { d, mx, my, v } = this.pinch
      const s = this.limit((v.s * Math.hypot(a.x - b.x, a.y - b.y)) / d)
      const k = s / v.s
      this.view = { s, x: (a.x + b.x) / 2 - (mx - v.x) * k, y: (a.y + b.y) / 2 - (my - v.y) * k }
      this.clampView()
      this.viewChanged()
      return
    }
    const drag = this.drag
    if (!drag || e.pointerId !== this.dragId) return
    const [px, py] = this.toPage(x, y)
    switch (drag.k) {
      case 'pan':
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
          if (!drag.snapped) this.hold = window.setTimeout(() => this.snap(drag), HOLD_MS)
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
    const [px, py] = this.toPage(x, y)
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
    const next = erase(mine, d.x, d.y, x, y, this.eraserRadius(), this.state.eraserWhole)
    if (next !== mine) {
      this.els = mine.length === this.els.length ? next : [...this.els.filter((e) => layerId(e) !== this.active), ...next]
      this.dirtyBase = true
    }
    d.x = x
    d.y = y
  }

  private up = (e: PointerEvent) => {
    if (e.pointerType === 'pen') this.penAt = e.timeStamp
    const wasTouch = this.touches.delete(e.pointerId)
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
      case 'pan': {
        const dx = x - d.x0
        const fits = !this.page.inf && this.page.w * this.view.s <= this.vw + 2
        if (fits && Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(y - d.y0) * 1.8 && e.timeStamp - d.t0 < 600) this.on.swipe(dx < 0 ? 1 : -1)
        break
      }
      case 'ink':
        this.append(d.snapped ?? d.stroke)
        if (!d.snapped) this.on.stroke(d.stroke)
        break
      case 'erase':
        if (this.els !== d.before) {
          const after = this.els
          this.els = d.before
          this.commit(after)
        }
        break
      case 'shape':
        if (d.el) this.append(d.el)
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

  /** Agrega un elemento pintándolo encima, sin redibujar toda la página. */
  private append(el: El) {
    if (this.stamp) el = { ...el, ...this.stamp() }
    const clean = !this.dirtyBase && !this.base.style.transform && this.current().opacity === 1 && (this.split || !this.covered())
    this.commit([...this.els, el])
    if (!clean) return
    this.dirtyBase = false
    const ctx = this.bctx
    this.toView(ctx)
    ctx.save()
    this.clip(ctx)
    drawEl(ctx, el, PAPERS[this.page.paper].dark)
    ctx.restore()
    this.paintLive()
    this.dirtyLive = false
  }

  private cancel = (e: PointerEvent) => {
    this.touches.delete(e.pointerId)
    if (this.touches.size < 2) this.pinch = null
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

export const DEFAULT_COLORS: Record<InkTool | 'formas' | 'texto', string> = {
  pluma: '#1a2238', boligrafo: '#2f55d4', lapiz: '#4a4f5c', pincel: '#e0483e',
  acuarela: '#2a9d9a', resaltador: '#ffe14d', formas: '#1a2238', texto: '#1a2238',
}
