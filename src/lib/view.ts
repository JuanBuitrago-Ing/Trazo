import type { Page, Template } from '../types'
import { unionBounds, type Rect } from './geometry'

/** Plantillas que se pueden repetir sin fin. */
export const ENDLESS: Template[] = ['puntos', 'cuadros', 'rayado', 'isometrico', 'blanco']

const MARGIN = 60

/** Zona de la hoja que se exporta. En una hoja infinita, lo dibujado con un margen. */
export function pageArea(page: Page): Rect {
  if (!page.inf) return { x0: 0, y0: 0, x1: page.w, y1: page.h }
  const b = unionBounds(page.els)
  if (!b) return { x0: 0, y0: 0, x1: page.w, y1: page.h }
  return { x0: b.x0 - MARGIN, y0: b.y0 - MARGIN, x1: b.x1 + MARGIN, y1: b.y1 + MARGIN }
}

/** Escala que no supera lo que un lienzo de tablet puede guardar. */
export function safeScale(area: Rect, wanted: number, maxSide = 4096, maxPixels = 14e6) {
  const w = area.x1 - area.x0
  const h = area.y1 - area.y0
  return Math.min(wanted, maxSide / Math.max(w, h), Math.sqrt(maxPixels / (w * h)))
}
