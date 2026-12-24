import type { Shot } from '../lib/engine'

const MS = 900
/** Lo que falta de una hoja soltada a medio camino. */
const REST_MS = 520

let stop: (() => void) | null = null

function put(host: HTMLElement, s: Shot, cls: string, inner?: HTMLElement) {
  const el = document.createElement('div')
  el.className = cls
  el.style.cssText = `left:${s.x}px;top:${s.y}px;width:${s.w}px;height:${s.h}px;transform-origin:${s.edge - s.x}px 50%`
  if (inner) el.append(inner)
  host.append(el)
  return el
}

/**
 * Una hoja lista para girar por el lomo. Hacia adelante se levanta `top` y descubre lo de abajo;
 * hacia atrás, `top` cae encima. `under` es lo que se ve debajo, si no es el propio lienzo.
 */
function leaf(host: HTMLElement, dir: number, top: Shot, under: Shot | null, easing: string) {
  stop?.()
  const els = under ? [put(host, under, dir > 0 ? 'leaf leaf-desk' : 'leaf leaf-under', under.canvas)] : []
  // Sombra que la hoja levantada deja sobre la de abajo.
  const cast = put(host, top, 'leaf-cast')
  const page = put(host, top, 'leaf', top.canvas)
  const shade = page.appendChild(document.createElement('i'))
  els.push(cast, page)
  const o: KeyframeAnimationOptions = { duration: MS, easing, fill: 'both', direction: dir > 0 ? 'normal' : 'reverse' }
  const anims = [
    page.animate([{ transform: 'perspective(1900px) rotateY(0)' }, { transform: 'perspective(1900px) rotateY(-100deg)' }], o),
    shade.animate([{ opacity: 0 }, { opacity: 1 }], o),
    cast.animate([{ opacity: 1 }, { opacity: 0 }], o),
  ]
  const end = () => {
    if (stop !== end) return
    stop = null
    host.removeEventListener('pointerdown', end, true)
    els.forEach((e) => e.remove())
  }
  stop = end
  return { anims, end }
}

/** Pasa la hoja sola, al tocar un botón. Un toque en la hoja la termina de una vez. */
export function turnLeaf(host: HTMLElement, dir: number, before: Shot | null, after: () => Shot | null) {
  stop?.()
  if (!before || matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const top = dir > 0 ? before : after()
  if (!top) return
  // Hacia atrás la curva también corre al revés: por eso son distintas.
  const l = leaf(host, dir, top, dir > 0 ? null : before, dir > 0 ? 'cubic-bezier(.45, .05, .5, .95)' : 'cubic-bezier(.7, 0, .65, .9)')
  host.addEventListener('pointerdown', l.end, true)
  void l.anims[0].finished.then(l.end, () => undefined)
}

/** Hoja que sigue al dedo: `move` va de 0 a 1, y al soltar termina de pasar o vuelve a su sitio. */
export function dragLeaf(host: HTMLElement, dir: number, before: Shot, after: Shot) {
  const l = leaf(host, dir, dir > 0 ? before : after, dir > 0 ? after : before, 'linear')
  let at = 0
  l.anims.forEach((a) => a.pause())
  return {
    move(p: number) {
      at = p
      l.anims.forEach((a) => (a.currentTime = p * MS))
    },
    /** Al quitarla, el lienzo de abajo ya tiene que mostrar la hoja que quedó. */
    async release(done: boolean) {
      // Ya está donde tiene que quedar: play() la devolvería al otro extremo.
      if (at === (done ? 1 : 0)) return l.end()
      host.addEventListener('pointerdown', l.end, true)
      l.anims.forEach((a) => {
        a.updatePlaybackRate(((done ? 1 : -1) * MS) / REST_MS)
        a.play()
      })
      await l.anims[0].finished.catch(() => undefined)
      l.end()
    },
  }
}
