import { render } from 'preact'
import type { Notebook } from '../types'
import { Cover } from './covers'

const OPEN_MS = 520
const CLOSE_MS = 480
const EASE = 'cubic-bezier(.45, .05, .25, 1)'
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))
const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()))

const bookEl = (id: string) => document.querySelector<HTMLElement>(`[data-book="${CSS.escape(id)}"]`)
/** Un cuaderno que no está a la vista sale del centro. */
const centre = () => new DOMRect(innerWidth / 2 - 84, innerHeight / 2 - 112, 168, 224)

let flying = false

/** Un cuaderno sobre toda la pantalla, con su tapa y su primera hoja. */
function build(n: Notebook, from: DOMRect) {
  const root = document.createElement('div')
  root.className = 'flight'
  root.setAttribute('aria-hidden', 'true')
  render(
    <div class="flight-book" style={{ left: `${from.left}px`, top: `${from.top}px`, width: `${from.width}px`, height: `${from.height}px` }}>
      <div class="flight-page" />
      <div class="flight-cover"><Cover pattern={n.pattern} color={n.color} title={n.title} /><i /></div>
    </div>, root)
  document.body.append(root)
  const book = root.firstElementChild as HTMLElement
  // Crece hasta que la hoja llena la pantalla.
  const s = Math.max(innerWidth / from.width, innerHeight / from.height) * 1.04
  const big = `translate(${innerWidth / 2 - from.left - (from.width * s) / 2}px, ${innerHeight / 2 - from.top - (from.height * s) / 2}px) scale(${s})`
  return { root, book, cover: root.querySelector('.flight-cover') as HTMLElement, big, end: () => { render(null, root); root.remove() } }
}

/** El cuaderno sale de la estantería, se abre y uno entra en su hoja. `show` pone el editor debajo. */
export async function openBook(n: Notebook, show: () => void) {
  if (flying) return
  if (calm()) return show()
  flying = true
  try {
    const src = bookEl(n.id)
    const f = build(n, src?.getBoundingClientRect() ?? centre())
    if (src) src.style.visibility = 'hidden'
    const o = { duration: OPEN_MS, easing: EASE, fill: 'both' as const }
    f.cover.animate([{ transform: 'rotateY(0)' }, { transform: 'rotateY(-150deg)', offset: 0.75 }, { transform: 'rotateY(-165deg)' }], o)
    f.book.animate([{ transform: src ? 'none' : 'scale(.6)', opacity: src ? 1 : 0 }, { opacity: 1, offset: 0.2 }, { transform: f.big, opacity: 1 }], o)
    await wait(OPEN_MS * 0.7)
    show()
    await wait(OPEN_MS * 0.3)
    // El editor alcanza a pintar su hoja antes de descubrirla.
    await frame()
    await frame()
    f.root.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: 'both' })
    await wait(160)
    f.end()
  } finally {
    flying = false
  }
}

/** Lo contrario: la hoja se encoge, la tapa se cierra y el cuaderno vuelve a su puesto. `show` pone la biblioteca. */
export async function closeBook(n: Notebook, show: () => void) {
  if (flying || calm()) return show()
  flying = true
  try {
    const veil = document.createElement('div')
    veil.className = 'flight flight-page'
    document.body.append(veil)
    veil.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 110, fill: 'both' })
    await wait(110)
    show()
    let dst: HTMLElement | null = null
    for (const t = performance.now(); !(dst = bookEl(n.id)) && performance.now() - t < 700;) await frame()
    if (!dst) {
      veil.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: 'both' })
      await wait(160)
      return veil.remove()
    }
    dst.scrollIntoView({ block: 'nearest' })
    const f = build(n, dst.getBoundingClientRect())
    dst.style.visibility = 'hidden'
    const o = { duration: CLOSE_MS, easing: EASE, fill: 'both' as const }
    f.cover.animate([{ transform: 'rotateY(-165deg)' }, { transform: 'rotateY(-150deg)', offset: 0.2 }, { transform: 'rotateY(0)' }], o)
    f.book.animate([{ transform: f.big }, { transform: 'none' }], o)
    veil.remove()
    await wait(CLOSE_MS)
    // La biblioteca pudo volver a dibujarse: se busca otra vez.
    dst.style.visibility = ''
    const now = bookEl(n.id)
    if (now) now.style.visibility = ''
    f.end()
  } finally {
    flying = false
  }
}
