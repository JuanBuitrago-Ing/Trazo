import type { Shot } from '../lib/engine'

const MS = 430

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
  const { leaf, shade } = put(host, top)
  const o = { duration: MS, easing: dir > 0 ? 'cubic-bezier(.45, .05, .6, .9)' : 'cubic-bezier(.2, .5, .3, 1)', fill: 'both' as const }
  const up = 'perspective(1900px) rotateY(-100deg)'
  const flat = 'perspective(1900px) rotateY(0)'
  leaf.animate(dir > 0 ? [{ transform: flat }, { transform: up }] : [{ transform: up }, { transform: flat }], o)
  shade.animate(dir > 0 ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 1 }, { opacity: 0 }], o)
  const end = () => {
    clearTimeout(t)
    host.removeEventListener('pointerdown', end, true)
    leaf.remove()
    under?.leaf.remove()
    stop = null
  }
  const t = setTimeout(end, MS)
  host.addEventListener('pointerdown', end, true)
  stop = end
}
