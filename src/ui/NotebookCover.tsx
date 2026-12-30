import { useEffect, useRef } from 'preact/hooks'
import type { Notebook, Page } from '../types'
import { finished } from '../lib/calco'
import { getPage } from '../lib/db'
import { pageToCanvas } from '../lib/draw'
import { holdImages } from '../lib/images'
import { kindOf } from '../lib/library'
import { pageArea } from '../lib/view'
import { Cover, COVER_COLORS, Spine } from './covers'
import { Icon } from './icons'
import type { Big } from './lugares'

/** Miniaturas ya hechas, para que el dibujo no parpadee al abrir y cerrar. */
const made = new Map<string, { at: number; c: HTMLCanvasElement }>()
const SIDE = 420

async function artOf(n: Notebook) {
  const known = made.get(n.id)
  if (known?.at === n.updated) return known.c
  const film = n.kind === 'animacion'
  const pages = (await Promise.all((film ? n.pages.slice(0, 2) : [n.pages[0]]).map(getPage))).filter((p): p is Page => !!p)
  if (!pages.length) return null
  // El fondo de una animación lleva encima su primer cuadro.
  const [first, cel] = pages.map(finished)
  const page = cel ? { ...first, layers: [...(first.layers ?? [{ id: 'base', name: '', visible: true, opacity: 1 }]), { id: 'cuadro', name: '', visible: true, opacity: 1 }], els: [...first.els, ...cel.els.map((e) => ({ ...e, l: 'cuadro' }))] } : first
  const area = pageArea(page)
  const c = pageToCanvas(page, SIDE / Math.max(area.x1 - area.x0, area.y1 - area.y0), await holdImages(page))
  made.set(n.id, { at: n.updated, c })
  return c
}

/** La tapa de un cuaderno. En Dibujo, la portada es el propio dibujo, pegado sobre la tapa. */
export function NotebookCover({ n, big }: { n: Notebook; big?: Big }) {
  const box = useRef<HTMLDivElement>(null)
  const kind = kindOf(n)
  const known = made.get(n.id)?.c
  useEffect(() => {
    if (kind === 'notas') return
    let alive = true
    const show = (c: HTMLCanvasElement | null) => {
      if (!alive || !c || !box.current) return
      // Una copia: la misma tapa puede estar en la estantería y en el cuaderno que se abre.
      const copy = document.createElement('canvas')
      copy.width = c.width
      copy.height = c.height
      copy.getContext('2d')!.drawImage(c, 0, 0)
      box.current.replaceChildren(copy)
    }
    if (known) show(known)
    void artOf(n).then(show, () => undefined)
    return () => { alive = false }
  }, [n])
  if (kind === 'notas') return <Cover pattern={n.pattern} color={n.color} title={n.title} big={big} />
  const c = COVER_COLORS[n.color] ?? COVER_COLORS.tinta
  return (
    <div class="cover place drawn" style={{ background: c.base }}>
      <div class="art" ref={box} />
      <Spine c={c} />
      {kind === 'animacion' && <span class="reel"><Icon n="tocar" fill /></span>}
      <div class="label"><span>{n.title || 'Sin título'}</span></div>
    </div>
  )
}
