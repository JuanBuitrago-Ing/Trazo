import { render } from 'preact'
import type { Notebook } from '../types'
import { COVER_COLORS } from './covers'
import { NotebookCover } from './NotebookCover'

const OPEN_MS = 2000
const CLOSE_MS = 1600
/** Momento en que la hoja ya tapa casi toda la pantalla: ahí se cambia lo que hay debajo. */
const SWAP = 0.86
const SOFT = 'cubic-bezier(.45, .05, .25, 1)'
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches
const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()))

const bookEl = (id: string) => document.querySelector<HTMLElement>(`[data-book="${CSS.escape(id)}"]`)

let flying = false

/**
 * Un cuaderno sobre toda la pantalla: sale de `from`, llega al centro, se abre, pasa dos hojas
 * y se entra en él. Al revés es cerrarlo. Todo es transform y opacity, para que lo mueva la
 * tarjeta gráfica aunque la app esté ocupada. Un toque lo acelera.
 */
async function fly(n: Notebook, from: DOMRect | null, back: boolean, swap: () => void) {
  const vw = innerWidth
  const vh = innerHeight
  const w = Math.round(Math.min(vw * 0.44, vh * 0.54))
  const h = Math.round((w * 4) / 3)
  const small = from?.width ?? 168
  const root = document.createElement('div')
  root.className = 'flight'
  root.setAttribute('aria-hidden', 'true')
  // La portada se dibuja en su tamaño grande (zoom), para que no se vea borrosa al crecer.
  render(
    <>
      <div class="flight-dim" />
      <div class="flight-book" style={{ width: `${w}px`, height: `${h}px` }}>
        <div class="flight-3d">
          <div class="flight-page" /><div class="flight-page leaf-b" /><div class="flight-page leaf-a" />
          <div class="flight-cover">
            <div style={{ width: `${small}px`, height: `${(small * 4) / 3}px`, zoom: w / small }}><NotebookCover n={n} big="grande" /></div>
            <i style={{ boxShadow: `inset 0 0 0 ${Math.round(w * 0.03)}px ${(COVER_COLORS[n.color] ?? COVER_COLORS.tinta).base}` }} />
          </div>
        </div>
      </div>
      <div class="flight-in" />
    </>, root)
  document.body.append(root)
  const at = (x: number, y: number, s = 1) => `translate(${x}px, ${y}px) scale(${s})`
  const top = (vh - h) / 2
  // Se entra en la hoja con un acercamiento corto y un blanco que cubre la pantalla. Crecer hasta taparla
  // obligaba a la tablet a pintar cuatro capas del triple de la pantalla, y se trababa.
  const s = 1.3
  const o: KeyframeAnimationOptions = { duration: back ? CLOSE_MS : OPEN_MS, fill: 'both', direction: back ? 'reverse' : 'normal' }
  const $ = (q: string) => root.querySelector(q) as HTMLElement
  const turn = (q: string, z: number, a: number, b: number) => $(q).animate([
    { transform: `rotateY(0deg) translateZ(${z}px)`, offset: 0 },
    { transform: `rotateY(0deg) translateZ(${z}px)`, offset: a, easing: SOFT },
    { transform: `rotateY(-180deg) translateZ(${z}px)`, offset: b },
    { transform: `rotateY(-180deg) translateZ(${z}px)`, offset: 1 },
  ], o)
  // La portada ya decodificada y pintada antes de moverla: así el primer cuadro no salta.
  await Promise.race([$('img')?.matches('.cover img') ? ($('img') as HTMLImageElement).decode().catch(() => undefined) : null, new Promise((r) => setTimeout(r, 200))])
  const all = [
    $('.flight-dim').animate([{ opacity: 0 }, { opacity: 1, offset: 0.25 }, { opacity: 1 }], o),
    $('.flight-book').animate([
      { transform: from ? at(from.left, from.top, from.width / w) : at(vw / 2 - w * 0.2, vh / 2 - h * 0.2, 0.4), opacity: from ? 1 : 0, offset: 0, easing: SOFT },
      { transform: at((vw - w) / 2, top), opacity: 1, offset: 0.28, easing: SOFT },
      { transform: at(vw / 2, top), offset: 0.58 },
      { transform: at(vw / 2, top), offset: 0.74, easing: 'cubic-bezier(.6, 0, .5, 1)' },
      { transform: at((vw - w * s) / 2, (vh - h * s) / 2, s), opacity: 1, offset: 1 },
    ], o),
    $('.flight-in').animate([{ opacity: 0 }, { opacity: 0, offset: 0.7, easing: 'ease-in' }, { opacity: 1, offset: 0.85 }, { opacity: 1 }], o),
    turn('.flight-cover', 3, 0.26, 0.6),
    turn('.leaf-a', 2, 0.4, 0.7),
    turn('.leaf-b', 1, 0.48, 0.77),
  ]
  const clock = root.animate([], { duration: (o.duration as number) * (back ? 0.02 : SWAP) })
  root.addEventListener('pointerdown', () => [...all, clock].forEach((a) => a.updatePlaybackRate(5)))
  await clock.finished
  swap()
  await all[1].finished
  return root
}

const fade = async (el: HTMLElement, from: number, to: number, ms: number) => {
  await el.animate([{ opacity: from }, { opacity: to }], { duration: ms, fill: 'both' }).finished
}

/** El cuaderno sale de la estantería, se abre y uno entra en su hoja. `show` pone el editor debajo. */
export async function openBook(n: Notebook, show: () => void) {
  if (flying) return
  if (calm()) return show()
  flying = true
  try {
    const src = bookEl(n.id)
    const flight = fly(n, src?.getBoundingClientRect() ?? null, false, show)
    if (src) void frame().then(() => (src.style.visibility = 'hidden'))
    const root = await flight
    // El editor alcanza a pintar su hoja antes de descubrirla.
    await frame()
    await frame()
    await fade(root, 1, 0, 320)
    render(null, root)
    root.remove()
  } finally {
    flying = false
  }
}

/** Lo contrario: la hoja se encoge, el cuaderno se cierra y vuelve a su puesto. `show` pone la biblioteca. */
export async function closeBook(n: Notebook, show: () => void) {
  if (flying || calm()) return show()
  flying = true
  try {
    const veil = document.createElement('div')
    veil.className = 'flight flight-page'
    document.body.append(veil)
    await fade(veil, 0, 1, 180)
    show()
    let dst: HTMLElement | null = null
    for (const t = performance.now(); !(dst = bookEl(n.id)) && performance.now() - t < 700;) await frame()
    if (!dst) {
      await fade(veil, 1, 0, 250)
      return veil.remove()
    }
    dst.scrollIntoView({ block: 'nearest' })
    dst.style.visibility = 'hidden'
    const root = await fly(n, dst.getBoundingClientRect(), true, () => veil.remove())
    // La biblioteca pudo volver a dibujarse: se busca otra vez.
    for (const el of [dst, bookEl(n.id)]) if (el) el.style.visibility = ''
    render(null, root)
    root.remove()
  } finally {
    flying = false
  }
}
