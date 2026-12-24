import type { El, ImageEl, Layer, Page } from '../types'
import { uid } from '../types'
import { frontLayer, inLayer, layerId, layersOf, MAX_LAYERS } from './layers'

/** La foto que se está calcando, si hay una. */
export function calcoOf(layers: Layer[], els: El[]) {
  const layer = layers.find((l) => l.role === 'calco')
  const photo = layer && inLayer(els, layer.id).find((e): e is ImageEl => e.t === 'imagen')
  return layer && photo ? { layer, photo } : null
}

interface Content { els: El[]; layers: Layer[]; active: string }

export function removeCalco({ els, layers, active }: Content): Content {
  const gone = new Set(layers.filter((l) => l.role === 'calco').map((l) => l.id))
  const rest = layers.filter((l) => !gone.has(l.id))
  return { els: els.filter((e) => !gone.has(layerId(e))), layers: rest, active: gone.has(active) ? frontLayer(rest) : active }
}

/** Pone la foto tenue debajo de todo. Devuelve `null` si no caben más capas. */
export function addCalco(content: Content, photo: { id: string; w: number; h: number }, area: { cx: number; cy: number; w: number; h: number }): Content | null {
  const { els, layers, active } = removeCalco(content)
  if (layers.length >= MAX_LAYERS) return null
  const k = Math.min((area.w * 0.92) / photo.w, (area.h * 0.92) / photo.h)
  const layer: Layer = { id: uid(), name: 'Foto para calcar', visible: true, opacity: 0.4, lock: true, role: 'calco' }
  const el: ImageEl = { t: 'imagen', id: uid(), l: layer.id, src: photo.id, cx: area.cx, cy: area.cy, w: photo.w * k, h: photo.h * k, r: 0 }
  return { els: [el, ...els], layers: [layer, ...layers], active }
}

/** La página sin la foto de calcar: solo queda lo que dibujó la persona. */
export function finished(page: Page): Page {
  const layers = layersOf(page)
  if (!layers.some((l) => l.role === 'calco')) return page
  const { els, layers: rest } = removeCalco({ els: page.els, layers, active: '' })
  return { ...page, els, layers: rest }
}
