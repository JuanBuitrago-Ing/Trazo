import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks'
import type { Card, El, Layer, Notebook, Page, Recording, Stroke, TextEl, TextFont, Tool } from '../types'
import { uid } from '../types'
import { clock, Player, Recorder, type MicFail } from '../lib/audio'
import { deleteAsset, deletePage, getCards, getPages, getNotebook, putCards, putNotebook, putPage } from '../lib/db'
import { hasReel, isReel, NORMAL } from '../lib/clock'
import { FONTS, inkOn, textHeight } from '../lib/draw'
import { addCalco, calcoOf, removeCalco } from '../lib/calco'
import { DEFAULT_COLORS, Engine, newHistory, type History, type ToolState } from '../lib/engine'
import { deliver, notebookPdf, pagePng } from '../lib/export'
import type { Rect } from '../lib/geometry'
import { newPerspective, type Guide } from '../lib/guides'
import { cel, DEFAULT_FPS, Film, FPS, loop } from '../lib/film'
import { getImage, imagesOf } from '../lib/images'
import { blankPage, kindOf, storeImage } from '../lib/library'
import { BASE, layerId, layersOf } from '../lib/layers'
import { android } from '../lib/native'
import { photoLines, sheetLines } from '../lib/lines'
import { animate, MAX_FRAMES, MOTIONS, type Motion } from '../lib/motion'
import { bakeCast, emptyCast, newCast, pieceEl, renewed, squeeze, type Piece } from '../lib/reel'
import { PAPERS } from '../lib/paper'
import { importPdf } from '../lib/pdf'
import { FAIL_TEXT, getKeys, RecognitionError, recognizeText } from '../lib/recognize'
import { filled } from '../lib/study'
import { straighten } from '../lib/straighten'
import { STICKERS, stickerUrl } from '../lib/stickers'
import { ENDLESS } from '../lib/view'
import { hasDrawing } from '../lib/timelapse'
import { typeset } from '../lib/typeset'
import { AnimBar } from './AnimBar'
import { AnimSheet } from './AnimSheet'
import { CalcoBar, GuideBar } from './AssistBar'
import { AudioPanel } from './AudioPanel'
import { CardsPanel, EXAMPLE, type CardDraft } from './CardsPanel'
import { DrawSheet, LaminaSheet, type DrawTool } from './DrawSheet'
import { HandToText } from './HandToText'
import { LAMINAS } from './laminas'
import { LayersPanel } from './LayersPanel'
import { CastSheet, HowSheet, listCast, NameSheet, SqueezeSheet } from './Casting'
import { MotionSheet } from './MotionSheet'
import { PageThumb } from './PageThumb'
import { pdfFail } from './Library'
import { PaperPicker } from './PaperPicker'
import { Icon } from './icons'
import { COVER_COLORS, coverVars, Weave } from './covers'
import { dragLeaf, turnLeaf } from './turn'
import { Btn, load, Menu, pickFile, save, Sheet, toast } from './shared'
import { Study, type StudyMode } from './Study'
import { TimeSheet } from './TimeSheet'
import { PALETTE, SIZES, Tray } from './Tray'
import { VideoSheet } from './VideoSheet'

interface Prefs {
  tool: Tool
  colors: Partial<Record<Tool, string>>
  sizes: Partial<Record<Tool, number>>
  recent: string[]
  shape: ToolState['shape']
  fill: boolean
  eraserWhole: boolean
  finger: ToolState['finger']
  font: TextFont
  /** Convertir la letra a mano al hacer una pausa. */
  toText: boolean
  /** Corregir figuras y líneas al dibujar. */
  tidy: boolean
  /** La hoja se queda quieta aunque se apoye la mano. */
  still: boolean
}
const PREFS: Prefs = { tool: 'pluma', colors: {}, sizes: {}, recent: [], shape: 'rect', fill: false, eraserWhole: false, finger: 'auto', font: 'normal', toText: false, tidy: false, still: false }

const toState = (p: Prefs): ToolState => ({
  tool: p.tool, shape: p.shape, fill: p.fill, eraserWhole: p.eraserWhole, finger: p.finger, tidy: p.tidy,
  color: p.colors[p.tool] ?? DEFAULT_COLORS[p.tool as keyof typeof DEFAULT_COLORS] ?? PALETTE[0],
  size: p.sizes[p.tool] ?? SIZES[p.tool].list[1],
})

/** Alto de la barra de arriba. */
const BAR = 56
/** Alto de la tira de cuadros de una animación. */
const strip = () => (innerHeight <= 500 ? 58 : 76)
/** Pausa que marca el final de lo que se estaba escribiendo. */
const PAUSE_MS = 1400
const MIC_FAIL: Record<MicFail, string> = {
  permiso: 'No hay permiso para usar el micrófono. Actívalo en los ajustes del navegador.',
  sinMicrofono: 'No se encontró un micrófono',
  noDisponible: 'Este navegador no permite grabar audio',
}
const WRITING: Tool[] = ['pluma', 'boligrafo', 'lapiz']

let clipboard: El[] = []

/** Con qué se abre un dibujo nuevo. */
export interface Start { lamina?: string; foto?: File; calcar?: File; simetria?: true; personaje?: string
  /** Personaje guardado que se trae, o que se acaba de corregir. */
  traer?: Notebook; corregido?: Notebook }

type Panel = 'paginas' | 'papel' | 'dibujar' | 'laminas' | 'video' | 'stickers' | 'exportar' | 'letra' | 'movimiento' | 'personajes' | 'tiempo' | 'comprimir' | 'nombre' | null

export function Editor({ notebook, start, onClose, onCast, onHelp }: {
  notebook: Notebook; start?: Start; onClose(n: Notebook): void
  /** Va a otro personaje y al terminar vuelve aquí. Sin `cast`, uno nuevo. */
  onCast(from: Notebook, cast: Notebook, made: boolean): void; onHelp(topic?: string): void }) {
  const kind = kindOf(notebook)
  /** Las herramientas de dibujo y las de notas van aparte. */
  const art = kind !== 'notas'
  const film = kind === 'animacion'
  /** Se está haciendo un personaje para usarlo en otras animaciones. */
  const cast = !!notebook.cast
  const stripH = useRef(film ? strip() : 0).current
  const barH = BAR + stripH
  const host = useRef<HTMLDivElement>(null)
  const engine = useRef<Engine | null>(null)
  const nb = useRef(notebook)
  const pages = useRef<Page[]>([])
  const index = useRef(0)
  const histories = useRef(new Map<string, History>())
  const pending = useRef(new Set<Page>())
  const timer = useRef(0)
  const [, tick] = useState(0)
  const coverColor = COVER_COLORS[notebook.color] ?? COVER_COLORS.tinta
  const [ready, setReady] = useState(false)
  const [prefs, setPrefsRaw] = useState(() => load('herramientas', PREFS))
  const prefsRef = useRef(prefs)
  const [hist, setHist] = useState({ u: false, r: false })
  const [sel, setSel] = useState<{ rect: Rect; n: number } | null>(null)
  const [panel, setPanel] = useState<Panel>(null)
  const [menu, setMenu] = useState(false)
  const [drawing, setDrawing] = useState(false)
  const [text, setText] = useState<TextEl | null>(null)
  const textRef = useRef<TextEl | null>(null)
  const [busy, setBusy] = useState('')
  const written = useRef<Stroke[]>([])
  const pause = useRef(0)
  const queue = useRef(Promise.resolve())
  const lastText = useRef<string | null>(null)
  const [layers, setLayers] = useState<{ list: Layer[]; active: string }>({ list: layersOf({}), active: '' })
  const [side, setSide] = useState<'capas' | 'audio' | 'estudio' | null>(null)
  const cards = useRef<Card[]>([])
  const [draft, setDraft] = useState<CardDraft | null>(null)
  const [study, setStudy] = useState<StudyMode | 'ejemplo' | null>(null)
  const recorder = useRef<Recorder | null>(null)
  const player = useRef<Player>(null as unknown as Player)
  player.current ??= new Player(() => {
    const pl = player.current
    engine.current?.setReplay(pl.playing ? { rec: pl.id, ms: pl.ms } : null)
    rerender()
  })
  const [reading, setReading] = useState(0)
  const [guide, setGuideState] = useState<Guide | null>(null)
  /** Solo la hoja: sin barra de arriba, bandeja ni páginas. */
  const [bare, setBare] = useState(false)
  /** Botones de pasar página a la vista; si no, solo la flechita de la esquina. */
  const [paging, setPaging] = useState(false)
  const [picking, setPickingState] = useState(false)
  /** Animación: si está corriendo, si se ve el cuadro anterior y el camino que falta por dibujar. */
  const [playing, setPlaying] = useState(false)
  const [ghost, setGhost] = useState(true)
  const pathFor = useRef<{ els: El[]; one: boolean; save: string | null } | null>(null)
  const [how, setHow] = useState<{ m: Motion; name: string } | null>(null)
  const [naming, setNaming] = useState('')
  const cels = useRef<{ back?: Page; c?: HTMLCanvasElement }>({})
  /** Herramienta que se usaba antes de mover la foto de calcar. */
  const moving = useRef<Tool | null>(null)
  const [tracing, setTracing] = useState(false)

  const rerender = () => tick((n) => n + 1)
  const page = () => pages.current[index.current]

  const setPrefs = (p: Partial<Prefs>) => {
    const next = { ...prefsRef.current, ...p }
    prefsRef.current = next
    setPrefsRaw(next)
    save('herramientas', next)
    engine.current?.setState(toState(next))
    if (engine.current) engine.current.locked = next.still
  }

  // ---------- guardar ----------

  const flush = async () => {
    clearTimeout(timer.current)
    if (!pending.current.size) return
    const list = [...pending.current]
    pending.current.clear()
    nb.current = { ...nb.current, updated: Date.now() }
    try {
      await Promise.all([...list.map(putPage), putNotebook(nb.current)])
    } catch {
      toast('No hay espacio para guardar. Exporta y borra algún cuaderno.')
    }
  }

  const touch = (p: Page) => {
    for (const old of pending.current) if (old.id === p.id) pending.current.delete(old)
    pending.current.add(p)
    clearTimeout(timer.current)
    timer.current = window.setTimeout(flush, 350)
  }

  const setPage = (p: Page) => {
    pages.current = pages.current.map((x) => (x.id === p.id ? p : x))
    touch(p)
  }

  // ---------- páginas ----------

  /** `turn`: hacia dónde pasa la hoja; 0 cambia sin animación. */
  const goTo = (i: number, turn = 0) => {
    closeText()
    clearTimeout(pause.current)
    written.current = []
    lastText.current = null
    const last = ready ? page() as Page | undefined : undefined
    index.current = Math.max(0, Math.min(pages.current.length - 1, i))
    const p = page()
    let h = histories.current.get(p.id)
    if (!h) histories.current.set(p.id, (h = newHistory()))
    const before = turn ? engine.current!.shot() : null
    // Con la hoja quieta, la siguiente queda igual de grande y en el mismo sitio.
    engine.current!.load(p, h, ready && (film || (prefsRef.current.still && last?.w === p.w && last.h === p.h && !p.inf)))
    if (film) void showUnder()
    // Una lámina o una foto para calcar se abre entera.
    if (!(ready && prefsRef.current.still) && layersOf(p).some((l) => l.role)) seeAll()
    if (turn) turnLeaf(host.current!, turn, before, () => engine.current!.shot())
    nb.current = { ...nb.current, last: index.current }
    void putNotebook(nb.current)
    rerender()
    if (film) return
    // Las imágenes de al lado se cargan ya, para que al deslizar la hoja no salga vacía.
    for (const n of [i - 1, i + 1]) if (pages.current[n]) imagesOf(pages.current[n]).forEach((src) => getImage(src))
  }

  const savePageList = () => {
    nb.current = { ...nb.current, pages: pages.current.map((p) => p.id), updated: Date.now() }
    return putNotebook(nb.current)
  }

  /** Hoja en blanco como la que se está usando. */
  const freshPage = (): Page => {
    const cur = page()
    return { ...blankPage(nb.current), w: cur.w, h: cur.h, template: cur.bg ? nb.current.template : cur.template, paper: cur.paper, ...(cur.inf ? { inf: true } : {}) }
  }

  const addPage = async (at: number, from?: Page, turn = 1) => {
    closeText()
    const p = from ? { ...from, id: uid() } : freshPage()
    pages.current = [...pages.current.slice(0, at), p, ...pages.current.slice(at)]
    await putPage(p)
    await savePageList()
    goTo(at, turn)
  }

  const removePage = async (i: number) => {
    if (pages.current.length === (film ? 2 : 1)) {
      engine.current!.clearPage()
      toast('Página limpia', 'Deshacer', () => engine.current?.undo())
      return
    }
    await flush()
    const gone = pages.current[i]
    pages.current = pages.current.filter((_, k) => k !== i)
    await savePageList()
    goTo(index.current > i || index.current >= pages.current.length ? index.current - 1 : index.current)
    // La página sigue guardada hasta que pasa el tiempo para deshacer.
    const t = setTimeout(() => void deletePage(gone.id), 8000)
    toast(film ? 'Cuadro borrado' : 'Página eliminada', 'Deshacer', async () => {
      clearTimeout(t)
      await putPage(gone)
      pages.current = [...pages.current.slice(0, i), gone, ...pages.current.slice(i)]
      await savePageList()
      if (engine.current) goTo(i)
    })
  }

  const movePage = async (i: number, d: number) => {
    const j = i + d
    if (j < (film ? 1 : 0) || j >= pages.current.length) return
    const current = page().id
    const l = [...pages.current]
    ;[l[i], l[j]] = [l[j], l[i]]
    pages.current = l
    index.current = l.findIndex((p) => p.id === current)
    nb.current = { ...nb.current, last: index.current }
    await savePageList()
    rerender()
  }

  const next = () => {
    if (film) return index.current < pages.current.length - 1 ? goTo(index.current + 1) : void addCel()
    if (index.current < pages.current.length - 1) goTo(index.current + 1, 1)
    else if (page().els.length || page().bg) void addPage(pages.current.length)
    else toast('Esta ya es una página nueva')
  }
  const prev = () => index.current > 0 && goTo(index.current - 1, film ? 0 : -1)

  // ---------- animación ----------

  /** Debajo del cuadro van el fondo y, tenue, el cuadro anterior. */
  const showUnder = async (on = ghost) => {
    const at = index.current
    const [back, ...frames] = pages.current
    if (cels.current.back !== back) cels.current = { back, c: await cel(back, 1.25) }
    const near = at ? frames[at - 2] : frames[0]
    const under = [
      ...(at ? [{ c: cels.current.c!, opacity: 1 }] : []),
      ...(on && near ? [{ c: await cel(near, 1), opacity: 0.25 }] : []),
    ]
    if (index.current === at) engine.current?.setUnder(under)
  }

  const full = () => {
    if (pages.current.length <= MAX_FRAMES) return false
    toast(`Una animación llega hasta ${MAX_FRAMES} cuadros`)
    return true
  }
  const addCel = async (copy = false) => {
    if (full()) return
    if (!index.current) return addPage(pages.current.length, undefined, 0)
    await addPage(index.current + 1, copy ? page() : undefined, 0)
  }

  /** Mira la animación encima de la hoja. Un toque la detiene. */
  const cinema = useRef<HTMLDivElement>(null)
  const togglePlay = () => {
    closeText()
    engine.current?.clearSelection()
    if (!playing && pages.current.length < 3 && !pages.current.some(hasReel)) return toast('Agrega otro cuadro, o toca Dar vida para que se haga solo')
    setPlaying(!playing)
  }
  const fps = nb.current.fps ?? DEFAULT_FPS
  useEffect(() => {
    if (!playing) return
    let stop: (() => void) | undefined
    let alive = true
    void Film.open(pages.current, Math.min(1600, innerWidth * Math.min(devicePixelRatio, 2))).then((f) => {
      if (!alive || !cinema.current) return
      const { clientWidth: w, clientHeight: h } = cinema.current
      const k = Math.min((w - 32) / page().w, (h - 32) / page().h)
      Object.assign(f.canvas.style, { width: `${page().w * k}px`, height: `${page().h * k}px` })
      cinema.current.replaceChildren(f.canvas)
      f.fps = fps
      stop = loop(f, (i) => cinema.current?.style.setProperty('--at', `${(i + 1) / f.count}`))
    })
    return () => {
      alive = false
      stop?.()
    }
  }, [playing, fps])
  /** Los personajes de la hoja descansan mientras se mira la animación o hay una ventana abierta. */
  const resting = playing || !!panel || !!how
  useEffect(() => {
    const e = engine.current
    if (!e) return
    e.rate = fps / NORMAL
    e.setRest(resting)
  }, [resting, fps, ready])
  const setFps = (n: number) => {
    nb.current = { ...nb.current, fps: n, updated: Date.now() }
    void putNotebook(nb.current)
    rerender()
  }

  /** Lo escogido con el lazo o, si no hay nada, todo lo que se ve en el cuadro. */
  const target = () => {
    const some = engine.current!.selection()
    const shown = new Set(layersOf(page()).filter((l) => l.visible && l.role !== 'calco').map((l) => l.id))
    return some.length ? some : page().els.filter((e) => shown.has(layerId(e)))
  }

  /** `null`: vuelve a durar lo que diga la velocidad. */
  const setTime = (ms: number | null, all: boolean) => {
    const only = page().id
    pages.current.forEach((p, i) => i && (all || p.id === only) && setPage({ ...p, ms: ms ?? undefined }))
    rerender()
  }

  const openSqueeze = async () => {
    setNaming(await freeName())
    setPanel('comprimir')
  }

  const magic = () => {
    closeText()
    setPanel(target().length ? 'movimiento' : 'personajes')
  }

  /** Nombre libre para el siguiente personaje. */
  const freeName = async () => {
    const used = new Set((await listCast()).map((n) => n.title))
    let n = 1
    while (used.has(`Personaje ${n}`)) n++
    return `Personaje ${n}`
  }

  const pickMotion = async (m: Motion) => {
    setPanel(null)
    const els = target()
    if (!els.length) return
    // En el fondo solo cabe comprimido: no tiene más cuadros.
    if (!index.current) return giveLife(m, true, null)
    const only = els.length === 1 && els[0].t === 'imagen' ? STICKERS[els[0].src.slice(3)]?.name : undefined
    setHow({ m, name: only ?? await freeName() })
  }

  /** `one`: queda comprimido en un solo cuadro. */
  const giveLife = (m: Motion, one: boolean, save: string | null) => {
    setHow(null)
    const els = target()
    if (!els.length) return
    if (m !== 'camino') return void (one ? pack(els, m, save) : makeCels(els, m))
    pathFor.current = { els, one, save }
    engine.current!.straight = false
    engine.current!.clearSelection()
    setGuide(null)
    setPrefs({ tool: 'boligrafo' })
    toast('Dibuja el camino por donde va a pasar')
  }

  /** Cambia los cuadros de la animación por otros. */
  const swap = async (list: Page[], at: number) => {
    pages.current = list
    for (const p of list) histories.current.delete(p.id)
    pending.current.clear()
    try {
      await Promise.all(list.map(putPage))
      await savePageList()
    } catch {
      toast('No hay espacio para guardar. Exporta y borra algún cuaderno.')
    }
    if (engine.current) goTo(at)
  }

  /** Hace los cuadros del movimiento. Se deshace todo de una vez. */
  const makeCels = async (els: El[], m: Motion, path?: number[]) => {
    const at = index.current
    engine.current!.clearSelection()
    const before = pages.current
    const after = animate(before, at, els, m, uid, path)
    const had = new Set(before.map((p) => p.id))
    const fresh = after.filter((p) => !had.has(p.id))
    await swap(after, at)
    setPlaying(true)
    toast('¡Tiene vida! Toca la hoja para parar.', 'Deshacer', async () => {
      setPlaying(false)
      await swap(before, at)
      await Promise.all(fresh.map((p) => deletePage(p.id)))
    })
  }

  /** Guarda en Mis personajes y devuelve su id. */
  const keepCast = async (name: string, frames: Page[], piece: Piece) => {
    const id = (await newCast(name, nb.current, frames, fps, { src: piece.src, reel: piece.reel })).id
    return id
  }

  /** El movimiento queda dentro de una sola pieza, en este mismo cuadro. */
  const pack = async (els: El[], m: Motion, save: string | null, path?: number[]) => {
    setBusy('Comprimiendo…')
    try {
      const own = { ...page(), els, ms: undefined }
      const frames = animate([{ ...own, id: uid(), els: [] }, own], 1, els, m, uid, path).slice(1)
      const made = await squeeze(frames, fps, MOTIONS[m].once)
      const e = engine.current
      if (!e || !made) throw new Error('vacío')
      const of = save === null ? undefined : await keepCast(save, frames, made)
      const el = pieceEl(made, of)
      e.replace(new Set(els.map((x) => x.id)), el)
      setPrefs({ tool: 'lazo' })
      e.select([el.id])
      toast(save !== null ? 'Se mueve solo y quedó en Mis personajes' : index.current ? 'Quedó en un solo cuadro y se mueve solo' : 'Se va a mover en el fondo toda la animación', 'Deshacer', () => engine.current?.undo())
    } catch {
      toast('No se pudo comprimir ese dibujo')
    }
    setBusy('')
  }

  /** Vuelve uno solo los cuadros `from` a `to`. */
  const squash = async (from: number, to: number, save: string | null, replace: boolean) => {
    setPanel(null)
    setBusy('Comprimiendo…')
    try {
      await flush()
      const before = pages.current
      const frames = before.slice(from, to + 1)
      const made = await squeeze(frames, fps)
      if (!engine.current) return
      if (!made) toast('Esos cuadros están vacíos')
      else {
        const of = save === null ? undefined : await keepCast(save, frames, made)
        if (!replace) toast('Guardado en Mis personajes')
        else {
          const one: Page = { ...frames[0], id: uid(), ms: undefined, layers: undefined, els: [pieceEl(made, of)] }
          await swap([...before.slice(0, from), one, ...before.slice(to + 1)], from)
          toast(frames.length === 1 ? 'Listo, se mueve solo' : `${frames.length} cuadros quedaron en uno`, 'Deshacer', async () => {
            await swap(before, from)
            await deletePage(one.id)
          })
        }
      }
    } catch {
      toast('No se pudieron comprimir los cuadros')
    }
    setBusy('')
  }

  // ---------- mis personajes ----------

  const chosenPiece = () => {
    const some = engine.current?.selection() ?? []
    return some.length === 1 && isReel(some[0]) ? some[0] : null
  }

  /** Trae un personaje guardado. En el fondo se mueve durante toda la animación. */
  const bringCast = (n: Notebook) => {
    setPanel(null)
    if (!n.piece) return
    const { w, h } = n.piece.reel
    // Los que se hicieron en grande entran a una medida cómoda.
    const k = Math.min(1, (page().w * 0.6) / w, (page().h * 0.6) / h)
    const el = pieceEl(n.piece, n.id, k, page().w / 2, page().h / 2)
    engine.current!.add(el)
    setPrefs({ tool: 'lazo' })
    engine.current!.select([el.id])
    toast(index.current ? 'Ya se mueve solo. Ponlo donde quieras.' : 'En el fondo se mueve durante toda la animación')
  }

  /** Guarda un personaje comprimido que aún no estaba en la lista. */
  const saveChosen = async (name: string) => {
    setPanel(null)
    const el = chosenPiece()
    if (!el) return
    try {
      const { x: cx, y: cy, w, h } = el.reel
      const of = await keepCast(name, [{ ...page(), layers: undefined, ms: undefined, els: [{ ...el, id: uid(), l: undefined, bend: undefined, cx, cy, w, h, r: 0 }] }], el)
      const next: El = { ...el, reel: { ...el.reel, of } }
      engine.current?.replace(new Set([el.id]), next)
      engine.current?.select([next.id])
      toast('Guardado en Mis personajes')
    } catch {
      toast('No se pudo guardar el personaje')
    }
  }

  const goCast = async (n?: Notebook) => {
    setPanel(null)
    closeText()
    await stopRecording()
    await flush()
    onCast(nb.current, n ?? await newCast(await freeName(), nb.current), !n)
  }

  const fixChosen = async () => {
    const of = chosenPiece()?.reel.of
    const n = of ? await getNotebook(of) : undefined
    if (n && !n.trashed) void goCast(n)
    else toast('Ese personaje ya no está en Mis personajes')
  }

  /** Cambia el personaje por su versión nueva en todos los cuadros. */
  const renewCast = (n: Notebook) => {
    if (!n.piece) return
    for (const p of pages.current) {
      if (!p.els.some((e) => isReel(e) && e.reel.of === n.id)) continue
      setPage({ ...p, els: p.els.map((e) => (isReel(e) && e.reel.of === n.id ? renewed(e, n.piece!) : e)) })
      histories.current.delete(p.id)
    }
    goTo(index.current)
    toast(`${n.title} quedó actualizado`)
  }

  /** Avisa si algún personaje se corrigió desde otra parte. */
  const checkCast = async () => {
    const used = new Map<string, string>()
    for (const p of pages.current) for (const e of p.els) if (isReel(e) && e.reel.of) used.set(e.reel.of, e.src)
    for (const [id, src] of used) {
      const n = await getNotebook(id)
      if (n?.piece && n.piece.src !== src && engine.current) return toast(`Cambiaste a ${n.title}`, 'Actualizarlo aquí', () => renewCast(n))
    }
  }

  const addCharacter = (key: string) => {
    setPanel(null)
    const s = STICKERS[key]
    if (!s) return
    if (!index.current) goTo(1)
    insert('st:' + key, s.w, s.h, true)
    setPanel('movimiento')
  }

  /** Hoja que se está pasando con el dedo. `fresh`: es nueva y se agrega al soltarla. */
  const swiping = useRef<{ leaf: ReturnType<typeof dragLeaf>; to: number; fresh?: Page } | null>(null)
  const turnStart = (dir: 1 | -1) => {
    if (film) return false
    const to = index.current + dir
    if (to < 0) return false
    closeText()
    const fresh = to < pages.current.length ? undefined : freshPage()
    if (fresh && !page().els.length && !page().bg) {
      toast('Esta ya es una página nueva')
      return false
    }
    const e = engine.current!
    const other = fresh ?? pages.current[to]
    const before = e.shot()
    if (!before || other.inf) return false
    // Hacia adelante se ve la mesa entera debajo, por si la hoja de ahora está corrida.
    const after = e.peek(other, layersOf(other).some((l) => l.role), dir > 0)
    swiping.current = { leaf: dragLeaf(host.current!, dir, before, after), to, fresh }
    return true
  }
  const turnEnd = (done: boolean) => {
    const s = swiping.current
    if (!s) return
    swiping.current = null
    // Se cambia ya, tapado por la hoja que termina de pasar: si alguien escribe antes, cae en la página nueva.
    if (done) s.fresh ? void addPage(s.to, s.fresh, 0) : goTo(s.to)
    void s.leaf.release(done)
  }

  // ---------- texto ----------

  const changeText = (t: TextEl | null) => {
    textRef.current = t
    setText(t)
  }

  const openText = (at: { x: number; y: number } | { el: TextEl }) => {
    closeText()
    if ('el' in at) {
      engine.current!.clearSelection()
      engine.current!.hide(at.el.id)
      changeText(at.el)
      return
    }
    const s = toState(prefsRef.current)
    const edge = page().inf ? Infinity : page().w
    const w = Math.max(160, Math.min(560, edge - at.x - 24))
    const h = s.size * FONTS[prefsRef.current.font].lead
    const x = Math.min(at.x, edge - w - 8)
    changeText({ t: 'texto', id: uid(), text: '', font: prefsRef.current.font, size: s.size, c: s.color, cx: x + w / 2, cy: at.y, w, h, r: 0 })
  }

  const closeText = () => {
    const t = textRef.current
    if (!t) return
    changeText(null)
    engine.current?.putText({ ...t, text: t.text.trimEnd() })
  }

  /** Ajusta el alto dejando fija la esquina superior izquierda. */
  const patchText = (p: Partial<TextEl>) => {
    const t = textRef.current
    if (!t) return
    const n = { ...t, ...p }
    const h = textHeight(n.text || ' ', n.font, n.size, n.w)
    changeText({ ...n, h, cy: t.cy - t.h / 2 + h / 2 })
  }

  // ---------- letra a texto ----------

  /** De a una: la segunda frase necesita saber dónde quedó la primera. */
  const convert = (strokes: Stroke[], join: boolean) => {
    queue.current = queue.current.then(() => convertNow(strokes, join))
  }

  const convertNow = async (strokes: Stroke[], join: boolean) => {
    const keys = getKeys()
    if (!keys) {
      setPanel('letra')
      return
    }
    const pageId = page().id
    setReading((n) => n + 1)
    try {
      const label = await recognizeText(strokes, keys)
      // No se cambia la hoja mientras el lápiz está escribiendo.
      while (engine.current?.busy) await new Promise((r) => setTimeout(r, 120))
      const e = engine.current
      // Si entretanto se borró algo o se cambió de página, se deja como está.
      if (!e || page().id !== pageId || !strokes.every((s) => e.has(s.id))) return
      if (!label) {
        toast('No pude leer esa parte. Tu letra sigue ahí.')
        return
      }
      const prev = join && lastText.current ? e.find(lastText.current) : undefined
      const el = typeset(label, strokes, prefsRef.current.font, page().inf ? Infinity : page().w, prev?.t === 'texto' && prev.l === strokes[0].l ? prev : undefined)
      e.replace(new Set(strokes.map((s) => s.id)), el)
      lastText.current = el.id
    } catch (err) {
      toast(FAIL_TEXT[err instanceof RecognitionError ? err.kind : 'servicio'])
    } finally {
      setReading((n) => n - 1)
    }
  }

  const waitPause = () => {
    clearTimeout(pause.current)
    if (!written.current.length) return
    pause.current = window.setTimeout(() => {
      if (engine.current?.busy) return waitPause()
      const list = written.current.filter((s) => engine.current?.has(s.id))
      written.current = []
      if (list.length) convert(list, true)
    }, PAUSE_MS)
  }

  const onStroke = (s: Stroke, snapped: boolean) => {
    if (pathFor.current) {
      const { els, one, save } = pathFor.current
      if (s.p.length < 12) {
        engine.current!.undo()
        return toast('Dibuja una línea más larga: por ahí va a pasar')
      }
      pathFor.current = null
      engine.current!.straight = true
      engine.current!.undo()
      setPrefs({ tool: 'lazo' })
      return void (one ? pack(els, 'camino', save, s.p) : makeCels(els, 'camino', s.p))
    }
    if (art || snapped) return
    if (!prefsRef.current.toText || !WRITING.includes(s.tool)) return
    written.current.push(s)
    waitPause()
  }

  const toggleToText = () => {
    if (prefsRef.current.toText) {
      setPrefs({ toText: false })
      clearTimeout(pause.current)
      written.current = []
      toast('Tu letra se queda a mano')
    } else if (getKeys()) startToText()
    else setPanel('letra')
  }

  const startToText = () => {
    setPanel(null)
    setPrefs({ toText: true, ...(WRITING.includes(prefsRef.current.tool) ? {} : { tool: 'pluma' as Tool }) })
    toast('Escribe y haz una pausa: tu letra cambia a texto')
  }

  // ---------- dibujo ----------

  const setGuide = (g: Guide | null) => {
    engine.current?.setGuide(g)
    setGuideState(g)
  }

  const setPicking = (on: boolean) => {
    if (on) closeText()
    engine.current?.setPicking(on)
    setPickingState(on)
  }

  const pickColor = (c: string) => {
    const known = PALETTE.includes(c) || prefsRef.current.recent.includes(c)
    const { tool, colors, recent } = prefsRef.current
    setPrefs({ colors: { ...colors, [tool]: c }, recent: known ? recent : [c, ...recent].slice(0, 12) })
    if (textRef.current) patchText({ c })
  }

  /** Para dibujar conviene ver la hoja entera. */
  const seeAll = () => void (page().inf || engine.current?.fit(true))

  const mandala = () => {
    seeAll()
    setGuide({ k: 'simetria', n: 6, ...engine.current!.middle() })
    toast('Dibuja en cualquier lado: lo demás sale solo')
  }

  const ruler = () => {
    const { w, h } = engine.current!.screen
    setGuide({ k: 'regla', x: w / 2, y: h * 0.45, a: 0 })
    toast('Muévela con el dedo y dibuja pegado al borde')
  }

  const perspective = (mode: 'uno' | 'dos' | 'iso', snap = true) => {
    seeAll()
    const p = page()
    const v = p.inf ? engine.current!.visible() : { x0: 0, y0: 0, x1: p.w, y1: p.h }
    setGuide(newPerspective(mode, v.x0, v.y0, v.x1 - v.x0, v.y1 - v.y0, snap))
  }

  const drawWith = (t: DrawTool) => {
    closeText()
    const on = guide?.k === t
    setPanel(t === 'colorear' ? 'laminas' : t === 'video' || t === 'stickers' ? t : null)
    if (on) return setGuide(null)
    if (t === 'calcar') pickFile('image/*', (f) => void trace(f))
    if (t === 'simetria') mandala()
    if (t === 'balde') {
      setPrefs({ tool: 'balde' })
      toast('Elige un color y toca un espacio cerrado')
    }
    if (t === 'regla') ruler()
    if (t === 'perspectiva') {
      perspective('uno')
      toast('Tus líneas siguen la cuadrícula. Mueve el punto azul para cambiarla.')
    }
    if (t === 'video') {
      if (hasDrawing(page())) void flush()
      else {
        setPanel(null)
        toast('Dibuja algo primero y aquí lo verás hacerse solo')
      }
    }
  }

  const content = () => ({ els: page().els, layers: layersOf(page()), active: layers.active || BASE })

  const trace = async (f: Blob) => {
    setBusy('Preparando la foto…')
    try {
      const photo = await storeImage(f)
      const e = engine.current
      if (!e) return
      const v = page().inf ? e.visible() : { x0: 0, y0: 0, x1: page().w, y1: page().h }
      const next = addCalco(content(), photo, { cx: (v.x0 + v.x1) / 2, cy: (v.y0 + v.y1) / 2, w: v.x1 - v.x0, h: v.y1 - v.y0 })
      if (!next) toast('Esta página ya tiene 8 capas. Une dos para poder calcar.')
      else {
        e.setLayers(next.layers, next.els, next.active)
        seeAll()
        if (['lazo', 'texto', 'goma', 'balde'].includes(prefsRef.current.tool)) setPrefs({ tool: 'boligrafo' })
        toast('Dibuja encima de la foto. Al final toca Terminar.')
      }
    } catch {
      toast('No se pudo abrir esa imagen')
    }
    setBusy('')
  }

  const onlyLines = async () => {
    const c = calcoOf(layersOf(page()), page().els)
    if (!c || tracing) return
    const { photo, layer } = c
    const pageId = page().id
    let alt = photo.alt
    if (!alt) {
      setTracing(true)
      try {
        alt = await photoLines(photo.src, PAPERS[page().paper].dark)
      } catch {
        toast('No se pudieron sacar las líneas de esa foto')
      }
      setTracing(false)
    }
    if (!alt || !engine.current || page().id !== pageId || !engine.current.has(photo.id)) return
    const lines = !photo.lines
    engine.current.setLayers(
      layersOf(page()).map((l) => (l.id === layer.id ? { ...l, opacity: lines ? Math.max(0.6, l.opacity) : Math.min(0.4, l.opacity) } : l)),
      page().els.map((e) => (e.id === photo.id ? { ...photo, src: alt, alt: photo.src, lines } : e)), content().active,
    )
  }

  const movePhoto = () => {
    const c = calcoOf(layersOf(page()), page().els)
    if (moving.current) return engine.current!.clearSelection()
    if (!c) return
    if (!c.layer.visible) engine.current!.setLayers(layersOf(page()).map((l) => (l === c.layer ? { ...l, visible: true } : l)))
    const before = prefsRef.current.tool
    setPrefs({ tool: 'lazo' })
    moving.current = before
    engine.current!.select([c.photo.id])
    rerender()
  }

  /** Al soltar la foto se vuelve a la herramienta con la que se calcaba. */
  const settlePhoto = () => {
    const tool = moving.current
    if (!tool) return
    moving.current = null
    setPrefs({ tool })
  }

  const finishTrace = () => {
    const next = removeCalco(content())
    engine.current!.setLayers(next.layers, next.els, next.active)
    toast('Listo, quedó solo tu dibujo', 'Volver a la foto', () => engine.current?.undo())
  }

  /** Hoja nueva con las líneas arriba, bloqueadas, y el color por debajo. */
  const colorPage = async (make: () => Promise<{ src: string; w: number; h: number; full?: boolean }>) => {
    setPanel(null)
    closeText()
    setBusy('Preparando el dibujo…')
    try {
      const { src, w, h, full } = await make()
      if (!engine.current) return
      const wide = w > h * 1.1
      const size = wide ? { w: 1414, h: 1000 } : { w: 1000, h: 1414 }
      const k = full ? Math.max(size.w / w, size.h / h) : Math.min((size.w * 0.94) / w, (size.h * 0.94) / h)
      const lines: Layer = { id: uid(), name: 'Líneas', visible: true, opacity: 1, lock: true, role: 'lineas' }
      const p: Page = {
        id: uid(), ...size, template: 'blanco', paper: 'blanco',
        layers: [{ id: BASE, name: 'Color', visible: true, opacity: 1 }, lines],
        els: [{ t: 'imagen', id: uid(), l: lines.id, src, cx: size.w / 2, cy: size.h / 2, w: w * k, h: h * k, r: 0 }],
      }
      const cur = page()
      const empty = !cur.els.length && !cur.bg
      const at = index.current + (empty ? 0 : 1)
      pages.current = [...pages.current.slice(0, at), p, ...pages.current.slice(index.current + 1)]
      await putPage(p)
      await savePageList()
      if (empty) {
        for (const old of pending.current) if (old.id === cur.id) pending.current.delete(old)
        void deletePage(cur.id)
      }
      setGuide(null)
      setPrefs({ tool: 'balde' })
      goTo(at)
      seeAll()
      toast('Elige un color y toca un espacio para pintarlo')
    } catch {
      toast('No se pudo preparar ese dibujo')
    }
    setBusy('')
  }

  const colorLamina = (id: string) => colorPage(async () => {
    const { art: url, w, h } = LAMINAS.find((l) => l.id === id)!
    return { src: await sheetLines(url, w / h), w, h, full: true }
  })
  const colorPhoto = (f: Blob) => colorPage(async () => {
    const photo = await storeImage(f)
    const src = await photoLines(photo.id)
    void deleteAsset(photo.id)
    return { src, w: photo.w, h: photo.h }
  })

  // ---------- montaje ----------

  const handlers = useRef({ next, prev, turnStart, turnEnd, openText, onStroke, pickColor, settlePhoto })
  handlers.current = { next, prev, turnStart, turnEnd, openText, onStroke, pickColor, settlePhoto }

  useEffect(() => {
    let alive = true
    let e: Engine | undefined
    void Promise.all([getPages(nb.current), getCards(nb.current.id)]).then(async ([list, saved]) => {
      if (!alive) return
      cards.current = saved
      if (!list.length) {
        const p = blankPage(nb.current)
        await putPage(p)
        list = [p]
      }
      pages.current = list
      e = engine.current = new Engine(host.current!, toState(prefsRef.current), {
        change: (els, layers) => setPage({ ...page(), els, layers }),
        layers: (list, active) => setLayers({ list, active }),
        hiddenLayer: (locked) => toast(locked ? 'Esta capa está bloqueada. Elige otra en Capas.' : 'Esta capa está oculta. Muéstrala o elige otra.', 'Ver capas', () => setSide('capas')),
        openArea: () => toast('Ese espacio está abierto. Cierra la línea y vuelve a tocar.'),
        together: () => {
          if (load('juntos', { visto: false }).visto) return
          save('juntos', { visto: true })
          toast('Los espacios chiquitos se pintan juntos. Acércate para pintarlos uno por uno.')
        },
        picked: (c) => {
          setPicking(false)
          handlers.current.pickColor(c)
          toast('Color copiado')
        },
        guide: setGuideState,
        history: (u, r) => setHist({ u, r }),
        selection: (rect, n) => {
          setSel(rect ? { rect, n } : null)
          if (!n) handlers.current.settlePhoto()
        },
        text: (at) => handlers.current.openText(at),
        view: () => textRef.current && rerender(),
        turnStart: (d) => handlers.current.turnStart(d),
        turnMove: (p) => swiping.current?.leaf.move(p),
        turnEnd: (done) => handlers.current.turnEnd(done),
        drawing: setDrawing,
        stroke: (s, snapped) => handlers.current.onStroke(s, snapped),
      })
      e.binding = coverColor
      e.locked = prefsRef.current.still
      e.whole = film && innerHeight > 500
      if (import.meta.env.DEV) (window as unknown as { __trazo: Engine }).__trazo = e
      goTo(nb.current.last)
      setReady(true)
      if (start?.lamina) void colorLamina(start.lamina)
      if (start?.foto) void colorPhoto(start.foto)
      if (start?.calcar) void trace(start.calcar)
      if (start?.simetria) mandala()
      if (start?.personaje) addCharacter(start.personaje)
      if (start?.traer) bringCast(start.traer)
      else if (start?.corregido) renewCast(start.corregido)
      else if (film) void checkCast()
      if (cast && !list.some((p) => p.els.length)) toast('Dibuja tu personaje y toca Dar vida, o hazlo cuadro por cuadro')
    })
    const hide = () => {
      if (document.visibilityState === 'hidden') {
        closeText()
        void flush()
      }
    }
    document.addEventListener('visibilitychange', hide)
    window.addEventListener('pagehide', hide)
    const back = () => void leave()
    window.addEventListener('popstate', back)
    try {
      if (!history.state?.trazo) history.pushState({ trazo: 1 }, '')
    } catch { /* marco aislado: el botón de volver funciona igual */ }
    return () => {
      alive = false
      clearTimeout(pause.current)
      player.current.close()
      document.removeEventListener('visibilitychange', hide)
      window.removeEventListener('pagehide', hide)
      window.removeEventListener('popstate', back)
      void flush()
      e?.destroy()
      engine.current = null
    }
  }, [])

  /** Volver también gasta la entrada del historial. */
  const leaveNow = () => (history.state?.trazo ? history.back() : void leave())

  const leave = async () => {
    closeText()
    await stopRecording()
    await flush()
    if (cast) {
      if (nb.current.piece && nb.current.updated === notebook.updated) return onClose(nb.current)
      setBusy('Guardando el personaje…')
      try {
        if (!(await emptyCast(nb.current))) nb.current = await bakeCast(nb.current)
      } catch {
        toast('No se pudo guardar el personaje')
      }
    }
    onClose(nb.current)
  }

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (t.closest('input,textarea,.study') || !engine.current) return
      const en = engine.current
      const mod = e.ctrlKey || e.metaKey
      const k = e.key.toLowerCase()
      if (mod && k === 'z') e.shiftKey ? en.redo() : en.undo()
      else if (mod && k === 'y') en.redo()
      else if (mod && k === 'c' && en.selection().length) clipboard = en.selection()
      else if (mod && k === 'x' && en.selection().length) {
        clipboard = en.selection()
        en.deleteSelection()
      } else if (mod && k === '0') en.fit(true)
      else if (mod && (k === '+' || k === '=')) en.zoomBy(1.25)
      else if (mod && k === '-') en.zoomBy(0.8)
      else if (k === 'delete' || k === 'backspace') en.deleteSelection()
      else if (k === 'escape') en.clearSelection()
      else if (k === 'pagedown') handlers.current.next()
      else if (k === 'pageup') handlers.current.prev()
      else return
      e.preventDefault()
    }
    // Pegar llega aparte: puede ser una imagen copiada de otra app.
    const paste = (e: ClipboardEvent) => {
      if ((e.target as HTMLElement).closest?.('input,textarea,.study') || !engine.current) return
      const f = [...(e.clipboardData?.files ?? [])].find((x) => x.type.startsWith('image/'))
      if (f) void placePhoto(f)
      else if (clipboard.length) pasteEls()
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', key)
    window.addEventListener('paste', paste)
    return () => {
      window.removeEventListener('keydown', key)
      window.removeEventListener('paste', paste)
    }
  }, [])

  const pasteEls = () => {
    setPrefs({ tool: 'lazo' })
    engine.current!.paste(clipboard)
  }

  // ---------- insertar y exportar ----------

  const insert = (src: string, w: number, h: number, middle = false) => {
    const en = engine.current!
    const [cx, cy] = middle ? [page().w / 2, page().h / 2] : en.center()
    const id = uid()
    en.add({ t: 'imagen', id, src, cx, cy, w, h, r: 0 })
    setPrefs({ tool: 'lazo' })
    en.select([id])
  }

  const placePhoto = async (f: Blob) => {
    try {
      const { id, w, h } = await storeImage(f)
      const k = Math.min(1, (page().w * 0.6) / w, (page().h * 0.5) / h)
      insert(id, w * k, h * k)
      if (film && index.current) toast('Acomódala y toca Dar vida para que se mueva')
    } catch {
      toast('No se pudo abrir esa imagen')
    }
  }
  const addPhoto = () => pickFile('image/*', (f) => void placePhoto(f))
  /** Una imagen copiada en otra app. El navegador puede pedir permiso. */
  const pastePhoto = async () => {
    try {
      for (const item of await navigator.clipboard.read()) {
        const type = item.types.find((t) => t.startsWith('image/'))
        if (type) return void placePhoto(await item.getType(type))
      }
      toast('No hay ninguna imagen copiada')
    } catch {
      toast('No se pudo pegar. Usa el botón de agregar imagen.')
    }
  }

  const addPdf = () => pickFile('application/pdf,.pdf', async (f) => {
    closeText()
    setBusy('Abriendo el PDF…')
    try {
      const added = await importPdf(f, (i, n) => setBusy(`Página ${i} de ${n}`))
      if (!engine.current) return
      const at = index.current + 1
      pages.current = [...pages.current.slice(0, at), ...added, ...pages.current.slice(at)]
      await savePageList()
      goTo(at)
    } catch (e) {
      toast(pdfFail(e))
    }
    setBusy('')
  })

  const changePaper = () => {
    if (page().bg) return toast('Esta página viene de un PDF y su fondo no cambia')
    closeText()
    setPanel('papel')
  }

  // ---------- estudio ----------

  const saveCards = async (f: (l: Card[]) => Card[]) => {
    cards.current = f(cards.current)
    if (engine.current) rerender()
    try {
      await putCards(nb.current.id, cards.current)
    } catch {
      toast('No hay espacio para guardar la tarjeta')
    }
  }

  /** Lo encerrado pasa a ser la pregunta, y si ya hay una, la respuesta. */
  const cardFromSelection = () => {
    const els = engine.current!.selection().map(({ l: _l, rec: _r, at: _a, ...e }) => e as El)
    if (!els.length) return
    setDraft(draft && !filled(draft.q) ? { ...draft, q: { els } } : draft ? { ...draft, a: { els } } : { q: { els }, a: null })
    setSide('estudio')
    engine.current!.clearSelection()
  }

  const saveDraft = () => {
    if (!draft || !filled(draft.q) || !filled(draft.a)) return
    const { q, a, id } = draft
    void saveCards((l) => id
      ? l.map((c) => (c.id === id ? { ...c, q, a } : c))
      : [...l, { id: uid(), q, a, step: 0, due: 0, created: Date.now() }])
    setDraft(null)
  }

  const deleteCard = (c: Card) => {
    setDraft(null)
    const i = cards.current.indexOf(c)
    void saveCards((l) => l.filter((x) => x.id !== c.id))
    toast('Tarjeta eliminada', 'Deshacer', () => void saveCards((l) => [...l.slice(0, i), c, ...l.slice(i)]))
  }

  // ---------- audio ----------

  const saveRecordings = (f: (l: Recording[]) => Recording[]) => {
    nb.current = { ...nb.current, recordings: f(nb.current.recordings ?? []), updated: Date.now() }
    rerender()
    return putNotebook(nb.current)
  }

  const record = async () => {
    player.current.close()
    engine.current?.setReplay(null)
    let id = ''
    const r = await Recorder.open(
      (ms) => void saveRecordings((l) => l.some((x) => x.id === id)
        ? l.map((x) => (x.id === id ? { ...x, ms } : x))
        : [...l, { id, ms, name: `Grabación ${l.length + 1}`, created: Date.now() }]),
      () => void stopRecording(),
    )
    if (typeof r === 'string') return toast(MIC_FAIL[r])
    if (!engine.current) return void r.stop()
    id = r.id
    recorder.current = r
    engine.current.stamp = () => ({ rec: r.id, at: r.ms })
    rerender()
  }

  const stopRecording = async () => {
    const r = recorder.current
    if (!r) return
    recorder.current = null
    if (engine.current) engine.current.stamp = null
    rerender()
    try {
      await r.stop()
    } catch {
      toast('No hay espacio para guardar la grabación')
    }
  }

  const listen = async (id: string, from?: number) => {
    const pl = player.current
    if (from === undefined && pl.id === id && pl.playing) return pl.pause()
    if (!(await pl.open(id))) return toast('No se pudo abrir esa grabación')
    if (from !== undefined) pl.seek(from)
    await pl.play()
    rerender()
  }

  const deleteRecording = async (r: Recording) => {
    player.current.close()
    engine.current?.setReplay(null)
    await saveRecordings((l) => l.filter((x) => x.id !== r.id))
    const t = setTimeout(() => void deleteAsset(r.id), 8000)
    toast('Grabación eliminada', 'Deshacer', () => {
      clearTimeout(t)
      if (engine.current) void saveRecordings((l) => [...l, r].sort((a, b) => a.created - b.created))
      else void putNotebook({ ...nb.current, recordings: [...(nb.current.recordings ?? []), r] })
    })
  }

  const isRecording = !!recorder.current
  useEffect(() => {
    if (!isRecording) return
    const t = setInterval(rerender, 1000)
    return () => clearInterval(t)
  }, [isRecording])

  const exportAs = async (kind: 'png' | 'pdf', share: boolean) => {
    setPanel(null)
    closeText()
    setBusy('Preparando…')
    try {
      const f = kind === 'png'
        ? await pagePng(nb.current, page(), index.current)
        : await notebookPdf(nb.current, pages.current, (i) => setBusy(`Página ${i} de ${pages.current.length}`))
      const r = await deliver(f.blob, f.name, share)
      if (r === 'descargado') toast('Guardado en tus descargas')
    } catch {
      toast('No se pudo exportar. Inténtalo de nuevo.')
    }
    setBusy('')
  }

  const toggleStill = () => {
    const still = !prefsRef.current.still
    setPrefs({ still })
    toast(still ? 'La hoja quedó quieta. Apoya la mano tranquilo.' : 'Ya puedes mover y acercar la hoja')
  }
  const Lock = ({ cls = '' }: { cls?: string }) => (
    <button type="button" class={`btn lock ${prefs.still ? 'shut' : ''} ${cls}`} aria-pressed={prefs.still} aria-label="Dejar la hoja quieta" title={prefs.still ? 'Soltar la hoja' : 'Dejar la hoja quieta'} onClick={toggleStill}><Icon n={prefs.still ? 'candado' : 'candadoNo'} /></button>
  )

  const hideBars = (on: boolean) => {
    closeText()
    setSide(null)
    setPaging(false)
    if (picking) setPicking(false)
    setBare(on)
    if (on) toast('Solo la hoja. La flechita de abajo trae todo de vuelta.')
  }
  useLayoutEffect(() => engine.current?.setBare(bare, bare ? barH : -barH), [bare])
  useEffect(() => {
    if (!paging) return
    const away = (e: PointerEvent) => !(e.target as HTMLElement).closest('.pager, .veil') && setPaging(false)
    window.addEventListener('pointerdown', away, true)
    return () => window.removeEventListener('pointerdown', away, true)
  }, [paging])

  const fullscreen = () => {
    if (android) return android.fullscreen()
    if (document.fullscreenElement) void document.exitFullscreen()
    else document.documentElement.requestFullscreen?.().catch(() => toast('Este navegador no permite pantalla completa'))
  }

  const state = toState(prefs)
  const p = pages.current[index.current]
  const v = engine.current?.view
  const total = pages.current.length
  const en = () => engine.current!
  const picked = sel ? en().selection() : []
  const calco = p ? calcoOf(layersOf(p), p.els) : null
  const piece = film && picked.length === 1 && isReel(picked[0]) ? picked[0] : null
  const known = new Set((nb.current.recordings ?? []).map((r) => r.id))
  const heard = picked.find((e) => e.rec && known.has(e.rec))
  const barW = ((art ? 6 : 7) + (film ? 3 : 0) + (piece ? 1 : 0) + (heard && !isRecording ? 1 : 0) + (!art && picked.some(isWriting) ? 2 : 0)) * 44 + (draft ? 180 : 0)

  return (
    <div class={`editor ${bare ? 'bare' : ''} ${film ? 'filming' : ''}`} style={{ ...coverVars(notebook.color), '--strip': `${stripH}px` }}>
      <header class="bar">
        <div class="group">
          <Btn icon="atras" label="Volver a los cuadernos" onClick={leaveNow} />
          <h1>{nb.current.title}</h1>
        </div>
        <div class="group center">
          <Btn icon="deshacer" label="Deshacer" disabled={!hist.u} onClick={() => en().undo()} />
          <Btn icon="rehacer" label="Rehacer" disabled={!hist.r} onClick={() => en().redo()} />
          {Lock({})}
        </div>
        <div class="group end">
          {cast && <button type="button" class="btn keep" aria-label="Guardar personaje" onClick={() => { closeText(); setNaming(nb.current.title); setPanel('nombre') }}><Icon n="listo" /><span>Guardar personaje</span></button>}
          {!art && <Btn icon="letra" label="Letra a texto" class={reading ? 'reading' : ''} on={prefs.toText} onClick={toggleToText} />}
          {isRecording
            ? <button type="button" class="btn live-pill" aria-label="Grabando. Ver audio" onClick={() => setSide('audio')}><i />{clock(recorder.current!.ms)}</button>
            : !art && <Btn icon="micro" label="Audio" class="wide-only" on={side === 'audio'} onClick={() => setSide(side === 'audio' ? null : 'audio')} />}
          {art && <Btn icon="paleta" label="Ideas para dibujar" class="draw-btn" text on={!!guide || !!calco} onClick={() => { closeText(); setPanel('dibujar') }} />}
          <Btn icon="imagen" label="Agregar imagen" onClick={addPhoto} />
          <Btn icon="capas" label="Capas" class="wide-only" on={side === 'capas'} onClick={() => setSide(side === 'capas' ? null : 'capas')} />
          {!art && <Btn icon="tarjetas" label="Estudio" class="wide-only" on={side === 'estudio'} onClick={() => setSide(side === 'estudio' ? null : 'estudio')} />}
          <Btn icon="compartir" label="Exportar" onClick={() => { closeText(); setPanel('exportar') }} />
          <div class="anchor">
            <Btn icon="puntos" label="Más opciones" onClick={() => setMenu(true)} />
            {menu && (
              <Menu class="right" onClose={() => setMenu(false)} items={[
                ...(film ? [{ icon: 'pelicula', label: 'Cómo se anima', run: () => { closeText(); onHelp('animar') } }] : []),
                { icon: 'ayuda', label: 'Cómo se usa Trazo', run: () => { closeText(); onHelp() } },
                { icon: 'papel', label: 'Cambiar papel', run: changePaper },
                { icon: 'capas', label: 'Capas', run: () => setSide('capas') },
                ...(art ? [] : [
                  { icon: 'tarjetas', label: 'Estudio', run: () => setSide('estudio') },
                  { icon: 'micro', label: 'Audio', run: () => setSide('audio') },
                  { icon: 'derecho', label: guide ? 'Quitar la regla' : 'Regla', run: () => (guide ? setGuide(null) : ruler()) },
                ]),
                ...(film ? [
                  { icon: 'personaje', label: 'Mis personajes', run: () => setPanel('personajes') },
                  { icon: 'comprimir', label: 'Comprimir cuadros', run: () => { closeText(); void openSqueeze() } },
                  { icon: 'ojo', label: ghost ? 'Cuadro anterior: se ve' : 'Cuadro anterior: escondido', run: () => { setGhost(!ghost); void showUnder(!ghost) } },
                  { icon: 'tocar', label: `Velocidad: ${Object.entries(FPS).find(([, n]) => n === fps)?.[0].toLowerCase() ?? fps}`, run: () => { const l = Object.values(FPS) as number[]; setFps(l[(l.indexOf(fps) + 1) % l.length]) } },
                  ...(index.current ? [
                    { icon: 'reloj', label: 'Cuánto dura este cuadro', run: () => setPanel('tiempo') },
                    { icon: 'duplicar', label: 'Repetir este cuadro', run: () => void addCel(true) },
                  ] : []),
                  { icon: 'paginas', label: 'Ordenar los cuadros', run: () => { closeText(); void flush(); setPanel('paginas') } },
                  ...(index.current ? [{ icon: 'basura', label: 'Borrar este cuadro', run: () => void removePage(index.current) }] : []),
                  { icon: 'pelicula', label: 'Hacer video', run: () => { closeText(); setPanel('video') } },
                ] : []),
                ...(!android && 'read' in (navigator.clipboard ?? {}) ? [{ icon: 'imagen', label: 'Pegar una imagen copiada', run: () => void pastePhoto() }] : []),
                { icon: 'sticker', label: 'Stickers', run: () => setPanel('stickers') },
                ...(art ? [] : [
                  { icon: 'pdf', label: 'Agregar un PDF', run: addPdf },
                  { icon: 'letra', label: 'Ajustes de letra a texto', run: () => setPanel('letra') },
                ]),
                { icon: 'pantalla', label: 'Pantalla completa', run: fullscreen },
                { icon: 'elipse', label: p?.inf ? 'Ver todo el dibujo' : 'Ver página completa', run: () => en().fit(true) },
                {
                  icon: 'dedo',
                  label: { auto: 'Dedo: automático', si: 'Dedo: dibuja', no: 'Dedo: mueve la hoja' }[prefs.finger],
                  run: () => {
                    const f = ({ auto: 'si', si: 'no', no: 'auto' } as const)[prefs.finger]
                    setPrefs({ finger: f })
                    toast({ auto: 'El dedo dibuja hasta que uses un lápiz', si: 'El dedo siempre dibuja', no: 'El dedo solo mueve la hoja' }[f])
                  },
                },
                ...(clipboard.length ? [{ icon: 'copiar', label: 'Pegar', run: pasteEls }] : []),
                { icon: 'basura', label: 'Limpiar página', danger: true, run: () => { en().clearPage(); toast('Página limpia', 'Deshacer', () => engine.current?.undo()) } },
              ]} />
            )}
          </div>
        </div>
      </header>

      <Weave c={coverColor} />
      <div class={`stage tool-${prefs.tool}`} ref={host} />
      {film && ready && !bare && (
        <AnimBar
          pages={pages.current} index={index.current} fps={fps} playing={playing} onPlay={togglePlay}
          onGo={(i) => { setPlaying(false); goTo(i) }} onAdd={() => { setPlaying(false); void addCel() }} onCopy={() => { setPlaying(false); void addCel(true) }}
          onRemove={() => { setPlaying(false); void removePage(index.current) }} onMagic={() => { setPlaying(false); magic() }} onVideo={() => { closeText(); setPlaying(false); setPanel('video') }}
          onTime={() => { closeText(); setPlaying(false); setPanel('tiempo') }}
        />
      )}
      {playing && <div class="cinema" ref={cinema} role="button" aria-label="Parar la animación" onPointerDown={() => setPlaying(false)} />}

      {text && v && p && (
        <TextBox key={text.id} t={text} view={v} dark={PAPERS[p.paper].dark} onPatch={patchText} onFont={(font) => { setPrefs({ font }); patchText({ font }) }} onDone={closeText} />
      )}

      {ready && !bare && (guide || calco) && (
        <div class={`assists ${drawing ? 'quiet' : ''}`}>
          {calco && (
            <CalcoBar
              calco={calco} moving={!!moving.current} busy={tracing} onLines={() => void onlyLines()} onMove={movePhoto} onDone={finishTrace}
              onOpacity={(opacity, first) => en().tweakLayers(layersOf(page()).map((l) => (l.role === 'calco' ? { ...l, opacity } : l)), first)}
              onVisible={() => en().setLayers(layersOf(page()).map((l) => (l.role === 'calco' ? { ...l, visible: !l.visible } : l)))}
            />
          )}
          {guide && (
            <GuideBar
              guide={guide} onChange={setGuide} onClose={() => setGuide(null)} onPerspective={(m) => perspective(m, guide.k !== 'perspectiva' || guide.snap)}
              onRuler={(a) => guide.k === 'regla' && setGuide({ ...guide, a })}
            />
          )}
        </div>
      )}

      {sel && !text && !moving.current && (
        <div class="sel-bar" style={{ left: `clamp(8px, ${(sel.rect.x0 + sel.rect.x1) / 2}px - ${barW / 2}px, calc(100% - ${barW + 8}px))`, top: `${Math.max(bare ? 8 : barH + 8, sel.rect.y0 - 58 + (bare ? 0 : barH))}px` }}>
          {film && <button type="button" class="btn magic" onClick={() => setPanel('movimiento')}><Icon n="varita" /><span>Dar vida</span></button>}
          {!art && <Btn icon="tarjetas" label={!draft ? 'Hacer tarjeta' : filled(draft.q) ? 'Usar como respuesta' : 'Usar como pregunta'} class={draft ? 'solid' : ''} text={!!draft} onClick={cardFromSelection} />}
          <Btn icon="duplicar" label="Duplicar" onClick={() => en().duplicateSelection()} />
          {piece && (piece.reel.of
            ? <Btn icon="editar" label="Corregir personaje" onClick={() => void fixChosen()} />
            : <Btn icon="personaje" label="Guardar en Mis personajes" onClick={() => void freeName().then((n) => { setNaming(n); setPanel('nombre') })} />)}
          {heard && !isRecording && (
            <Btn icon="tocar" fill label="Escuchar desde aquí" onClick={() => { setSide('audio'); void listen(heard.rec!, Math.max(0, heard.at! - 3000)) }} />
          )}
          {!art && picked.some(isWriting) && <Btn icon="derecho" label="Enderezar letra" onClick={() => en().updateSelection(straighten(en().selection().filter(isWriting)))} />}
          {!art && picked.some(isWriting) && (
            <Btn icon="letra" label="Convertir en texto" class={reading ? 'reading' : ''} onClick={() => convert(en().selection().filter(isWriting), false)} />
          )}
          <label class="btn" title="Cambiar color"><i class="rainbow" /><input id="sel-color" type="color" aria-label="Cambiar color" onChange={(e) => en().recolorSelection(e.currentTarget.value)} /></label>
          <Btn icon="frente" label="Traer al frente" onClick={() => en().orderSelection(true)} />
          <Btn icon="fondo" label="Enviar al fondo" onClick={() => en().orderSelection(false)} />
          <Btn icon="copiar" label="Copiar" onClick={() => { clipboard = en().selection(); toast('Copiado. Pégalo desde el menú de otra página.') }} />
          <Btn icon="basura" label="Eliminar" onClick={() => en().deleteSelection()} />
        </div>
      )}

      {side && ready && layers.active && (
        <div class={drawing ? 'quiet' : ''}>{side === 'capas'
          ? <LayersPanel engine={en()} layers={layers.list} active={layers.active} onClose={() => setSide(null)} />
          : side === 'estudio' ? <CardsPanel
              cards={cards.current} draft={draft} onDraft={setDraft} onSave={saveDraft} onDelete={deleteCard}
              onStudy={(m) => { closeText(); setStudy(m) }} onExample={() => { closeText(); setStudy('ejemplo') }}
              onLasso={() => { closeText(); setPrefs({ tool: 'lazo' }); toast('Encierra una pregunta en tu hoja') }} onClose={() => setSide(null)}
            />
          : <AudioPanel
              list={(nb.current.recordings ?? []).filter((r) => r.id !== recorder.current?.id)} player={player.current} recording={recorder.current?.ms ?? null}
              onRecord={() => void record()} onStop={() => void stopRecording()} onPlay={(r) => void listen(r.id)} onDelete={(r) => void deleteRecording(r)}
              onRename={(r, name) => void saveRecordings((l) => l.map((x) => (x.id === r.id ? { ...x, name } : x)))} onClose={() => setSide(null)}
            />}</div>
      )}

      {ready && !bare && !film && (paging
        ? (
          <div class={`pager ${drawing ? 'quiet' : ''}`}>
            <Btn icon="atras" label="Página anterior" disabled={index.current === 0} onClick={prev} />
            <button type="button" class="count" onClick={() => { closeText(); void flush(); setPanel('paginas') }} aria-label={`Página ${index.current + 1} de ${total}. Ver todas`}>{index.current + 1} / {total}</button>
            <Btn icon={index.current === total - 1 ? 'mas' : 'adelante'} label={index.current === total - 1 ? 'Agregar página' : 'Página siguiente'} onClick={() => index.current === total - 1 ? void addPage(total) : next()} />
          </div>
        )
        : <button type="button" class={`pager-tab ${drawing ? 'quiet' : ''}`} aria-label={`Páginas. Estás en la ${index.current + 1} de ${total}`} title="Páginas" onClick={() => setPaging(true)}><Icon n="atras" /></button>
      )}

      {ready && bare && Lock({ cls: `loose ${drawing ? 'quiet' : ''}` })}
      {ready && bare && (
        <button type="button" class={`bare-tab ${drawing ? 'quiet' : ''}`} aria-label="Mostrar las barras" title="Mostrar las barras" onClick={() => hideBars(false)}>
          {isRecording && <i />}<Icon n="arriba" />
        </button>
      )}

      {!bare && <Tray
        state={state} colors={{ ...DEFAULT_COLORS, ...prefs.colors }} recent={prefs.recent} quiet={drawing}
        onTool={(tool) => { closeText(); moving.current = null; if (picking) setPicking(false); setPrefs({ tool }) }}
        onColor={pickColor} picking={picking} onPicking={setPicking}
        onSize={(n) => {
          setPrefs({ sizes: { ...prefs.sizes, [prefs.tool]: n } })
          if (textRef.current) patchText({ size: n })
        }}
        onTidy={() => { setPrefs({ tidy: !prefs.tidy }); toast(prefs.tidy ? 'Corrección apagada: queda tal como lo dibujas' : 'Corrección prendida. Si no te gusta un arreglo, deshaz una vez.') }}
        onPatch={setPrefs} onHide={() => hideBars(true)}
      />}

      {panel === 'dibujar' && (
        <DrawSheet
          title="Dibujar" tools={film ? ['calcar', 'simetria', 'balde', 'regla', 'perspectiva', 'stickers'] : ['colorear', 'calcar', 'simetria', 'balde', 'regla', 'perspectiva', 'video', 'stickers']}
          on={guide?.k} onPick={drawWith} onClose={() => setPanel(null)}
        />
      )}
      {panel === 'laminas' && <LaminaSheet onPick={(id) => void colorLamina(id)} onPhoto={(f) => void colorPhoto(f)} onClose={() => setPanel(null)} />}
      {panel === 'movimiento' && <MotionSheet whole={!sel} onLasso={() => { setPanel(null); setPrefs({ tool: 'lazo' }); toast('Encierra lo que quieres mover y toca Dar vida') }} back={!index.current} onCast={() => setPanel('personajes')} onSqueeze={total > 2 ? () => void openSqueeze() : undefined} onPick={(m) => void pickMotion(m)} onClose={() => setPanel(null)} />}
      {panel === 'personajes' && <CastSheet title="Escoge un personaje" not={notebook.id} onPick={(k) => k && addCharacter(k)} onMine={bringCast} onNew={cast ? undefined : () => void goCast()} onEdit={cast ? undefined : (n) => void goCast(n)} onClose={() => setPanel(null)} />}
      {how && <HowSheet motion={how.m} name={how.name} onPick={(one, save) => giveLife(how.m, one, save)} onClose={() => setHow(null)} />}
      {panel === 'comprimir' && <SqueezeSheet pages={pages.current} fps={fps} name={naming} onDone={(a, b, save, replace) => void squash(a, b, save, replace)} onClose={() => setPanel(null)} />}
      {panel === 'nombre' && <NameSheet
        title={cast ? 'Guardar personaje' : 'Guardar en Mis personajes'} name={naming} piece={piece ? { src: piece.src, reel: piece.reel } : undefined} button="Guardar" onClose={() => setPanel(null)}
        onSave={(name) => {
          if (!cast) return void saveChosen(name)
          setPanel(null)
          nb.current = { ...nb.current, title: name, updated: Date.now() }
          void putNotebook(nb.current).then(leaveNow)
        }}
      />}
      {panel === 'tiempo' && film && index.current > 0 && <TimeSheet pages={pages.current} index={index.current} fps={fps} onSet={setTime} onClose={() => setPanel(null)} />}
      {panel === 'video' && film && <AnimSheet notebook={nb.current} pages={pages.current} fps={fps} onFps={setFps} onClose={() => setPanel(null)} />}
      {panel === 'video' && p && !film && <VideoSheet notebook={nb.current} page={p} onClose={() => setPanel(null)} />}
      {panel === 'stickers' && (
        <Sheet title="Stickers" onClose={() => setPanel(null)}>
          <div class="stickers">
            {Object.entries(STICKERS).filter(([, s]) => !s.second).map(([k, s]) => (
              <button type="button" key={k} aria-label={s.name} title={s.name} onClick={() => { setPanel(null); insert('st:' + k, s.w, s.h) }}><img src={stickerUrl(k)} alt="" /></button>
            ))}
          </div>
        </Sheet>
      )}
      {panel === 'letra' && <HandToText onClose={() => { setPanel(null); if (!getKeys()) setPrefs({ toText: false }) }} onReady={startToText} />}
      {panel === 'papel' && p && (
        <Sheet title="Papel de esta página" onClose={() => setPanel(null)} wide>
          <PaperPicker only={p.inf ? ENDLESS : undefined} template={p.template} paper={p.paper} w={p.w} h={p.h} onChange={(template, paper) => {
            // Todos los cuadros de una animación van en el mismo papel.
            for (const x of film ? pages.current : [page()]) setPage({ ...x, template, paper })
            en().setPaper(page())
            rerender()
          }} />
          <footer><button type="button" class="primary" onClick={() => setPanel(null)}>Listo</button></footer>
        </Sheet>
      )}
      {panel === 'exportar' && (
        <Sheet title="Exportar" onClose={() => setPanel(null)}>
          <div class="export">
            <section>
              <h3>{film ? 'Este cuadro' : 'Esta página'}</h3><p>Imagen PNG en alta calidad.</p>
              <div class="two"><button type="button" class="secondary" onClick={() => exportAs('png', true)}>Compartir</button><button type="button" class="primary" onClick={() => exportAs('png', false)}>Descargar</button></div>
            </section>
            {film ? (
              <section>
                <h3>La animación</h3><p>Video para compartir por WhatsApp o donde quieras.</p>
                <button type="button" class="primary" onClick={() => setPanel('video')}>Hacer video</button>
              </section>
            ) : (
              <section>
                <h3>{art ? 'Todo el dibujo' : 'Todo el cuaderno'}</h3><p>PDF con {total} {total === 1 ? 'página' : 'páginas'}.</p>
                <div class="two"><button type="button" class="secondary" onClick={() => exportAs('pdf', true)}>Compartir</button><button type="button" class="primary" onClick={() => exportAs('pdf', false)}>Descargar</button></div>
              </section>
            )}
          </div>
        </Sheet>
      )}
      {panel === 'paginas' && (
        <Sheet title={film ? 'Cuadros' : 'Páginas'} onClose={() => setPanel(null)} wide>
          <ol class="pages">
            {pages.current.map((pg, i) => (
              <li key={pg.id} class={i === index.current ? 'on' : ''}>
                <button type="button" class="thumb" aria-label={`Ir a la página ${i + 1}`} onClick={() => { setPanel(null); goTo(i, film ? 0 : i - index.current) }}><PageThumb page={pg} /></button>
                <div>
                  <Btn icon="atras" label="Mover antes" disabled={i <= (film ? 1 : 0)} onClick={() => movePage(i, -1)} />
                  <span>{film ? i || 'Fondo' : i + 1}</span>
                  <Btn icon="adelante" label="Mover después" disabled={i === total - 1 || (film && !i)} onClick={() => movePage(i, 1)} />
                  <Btn icon="duplicar" label="Duplicar página" disabled={film && !i} onClick={() => addPage(i + 1, pg)} />
                  <Btn icon="basura" label="Eliminar página" disabled={film && !i} onClick={() => removePage(i)} />
                </div>
              </li>
            ))}
            <li><button type="button" class="thumb new" onClick={() => { setPanel(null); void addPage(total, undefined, film ? 0 : 1) }}>{film ? 'Agregar cuadro' : 'Agregar página'}</button></li>
          </ol>
        </Sheet>
      )}
      {study === 'ejemplo' && <Study title="Ejemplo" cards={EXAMPLE} mode="repaso" onClose={() => setStudy(null)} onGrade={() => undefined} />}
      {study && study !== 'ejemplo' && <Study title={notebook.title} cards={cards.current} mode={study} onClose={() => setStudy(null)} onGrade={(c) => void saveCards((l) => l.map((x) => (x.id === c.id ? c : x)))} />}
      {busy && <div class="busy" role="status">{busy}</div>}
    </div>
  )
}

const isWriting = (e: El): e is Stroke => e.t === 'trazo' && WRITING.includes(e.tool)

function TextBox(p: { t: TextEl; view: Engine['view']; dark: boolean; onPatch(t: Partial<TextEl>): void; onFont(f: TextFont): void; onDone(): void }) {
  const { t, view } = p
  const area = useRef<HTMLTextAreaElement>(null)
  useEffect(() => {
    const a = area.current!
    a.focus()
    a.setSelectionRange(a.value.length, a.value.length)
  }, [])
  const left = (t.cx - t.w / 2) * view.s + view.x
  const top = (t.cy - t.h / 2) * view.s + view.y
  return (
    <div class="text-layer">
      <textarea
        id="texto-pagina" aria-label="Texto" ref={area} value={t.text} spellcheck={false} placeholder="Escribe aquí"
        style={{
          left: `${left}px`, top: `${top}px`, width: `${t.w * view.s + 2}px`, height: `${t.h * view.s + 4}px`, color: inkOn(t.c, p.dark),
          fontSize: `${t.size * view.s}px`, lineHeight: FONTS[t.font].lead, fontFamily: FONTS[t.font].css,
        }}
        onInput={(e) => p.onPatch({ text: e.currentTarget.value })}
        onKeyDown={(e) => e.key === 'Escape' && p.onDone()}
      />
      <div class="text-bar" style={{ left: `clamp(8px, ${left}px, calc(100% - 200px))`, top: `${Math.max(4, top - 58)}px` }}>
        {(Object.keys(FONTS) as TextFont[]).map((f) => (
          <button type="button" key={f} aria-pressed={t.font === f} title={FONTS[f].name} aria-label={FONTS[f].name} style={{ fontFamily: FONTS[f].css }} onClick={() => p.onFont(f)}>Aa</button>
        ))}
        <Btn icon="listo" label="Terminar texto" class="solid" onClick={p.onDone} />
      </div>
    </div>
  )
}
