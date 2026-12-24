import type { El, Layer, Page } from '../types'

/** Id de la primera capa. Los elementos sin capa pertenecen a ella. */
export const BASE = 'base'
export const MAX_LAYERS = 8
const DEFAULT: Layer[] = [{ id: BASE, name: 'Capa 1', visible: true, opacity: 1 }]

/** Capas de abajo hacia arriba. */
export const layersOf = (p: Pick<Page, 'layers'>): Layer[] => (p.layers?.length ? p.layers : DEFAULT)
/** La de más arriba en la que se puede dibujar. */
export const frontLayer = (l: Layer[]) => (l.filter((x) => !x.lock).pop() ?? l[l.length - 1]).id
export const layerId = (e: El) => e.l ?? BASE
export const inLayer = (els: El[], id: string) => els.filter((e) => layerId(e) === id)

/** El primer nombre "Capa N" que no esté en uso. */
export function nextName(layers: Layer[]) {
  let n = layers.length + 1
  while (layers.some((l) => l.name === `Capa ${n}`)) n++
  return `Capa ${n}`
}

/** Pasa el contenido de una capa a la de abajo, respetando qué queda encima. */
export function mergeDown(els: El[], layers: Layer[], id: string) {
  const i = layers.findIndex((l) => l.id === id)
  if (i < 1) return null
  const below = layers[i - 1].id
  const moved = inLayer(els, id).map((e) => ({ ...e, l: below }))
  return { els: [...els.filter((e) => layerId(e) !== id), ...moved], layers: layers.filter((l) => l.id !== id), active: below }
}
