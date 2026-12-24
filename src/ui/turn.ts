import type { Shot } from '../lib/engine'

const MS = 900

let stop: (() => void) | null = null

function put(host: HTMLElement, s: Shot) {
  const leaf = document.createElement('div')
  leaf.className = 'leaf'
  leaf.style.cssText = `left:${s.x}px;top:${s.y}px;width:${s.w}px;height:${s.h}px;transform-origin:${s.edge - s.x}px 50%`
  const shade = document.createElement('i')
  leaf.append(s.canvas, shade)
  host.append(leaf)
  return { leaf, shade }
}

/**
 * Pasa la hoja como en un cuaderno. Hacia adelante se levanta la vieja y descubre la nueva;
 * hacia atrás, la nueva cae sobre la vieja. Un toque en la hoja la termina de una vez.
 */
export function turnLeaf(host: HTMLElement, dir: number, before: Shot | null, after: () => Shot | null) {
  stop?.()
  if (!before || matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const top = dir > 0 ? before : after()
  if (!top) return
  const under = dir > 0 ? null : put(host, before)
  // Sombra que la hoja levantada deja sobre la de abajo.
  const cast = document.createElement('div')
  cast.className = 'leaf-cast'
  cast.style.cssText = `left:${top.x}px;top:${top.y}px;width:${top.w}px;height:${top.h}px`
  host.append(cast)
  const { leaf, shade } = put(host, top)
  const o = { duration: MS, easing: dir > 0 ? 'cubic-bezier(.45, .05, .5, .95)' : 'cubic-bezier(.35, .1, .3, 1)', fill: 'both' as const }
  const up = 'perspective(1900px) rotateY(-100deg)'
  const flat = 'perspective(1900px) rotateY(0)'
  leaf.animate(dir > 0 ? [{ transform: flat }, { transform: up }] : [{ transform: up }, { transform: flat }], o)
  shade.animate(dir > 0 ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 1 }, { opacity: 0 }], o)
  cast.animate(dir > 0 ? [{ opacity: 1 }, { opacity: 0 }] : [{ opacity: 0 }, { opacity: 1 }], o)
  const end = () => {
    clearTimeout(t)
    host.removeEventListener('pointerdown', end, true)
    leaf.remove()
    cast.remove()
    under?.leaf.remove()
    stop = null
  }
  const t = setTimeout(end, MS)
  host.addEventListener('pointerdown', end, true)
  stop = end
}
