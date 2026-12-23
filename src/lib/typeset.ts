import type { Stroke, TextEl, TextFont } from '../types'
import { uid } from '../types'
import { FONTS, textHeight, wrapText } from './draw'

/** Ancho del texto sin partir líneas, por cada unidad de tamaño de letra. */
export type Measure = (line: string, font: TextFont) => number

let ctx: CanvasRenderingContext2D | null = null
const measure: Measure = (line, font) => {
  ctx ??= document.createElement('canvas').getContext('2d')!
  ctx.font = `100px ${FONTS[font].css}`
  return ctx.measureText(line).width / 100
}

export interface InkBox { x0: number; y0: number; x1: number; y1: number }

export function inkBox(strokes: Stroke[]): InkBox {
  const b = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity }
  for (const s of strokes) {
    for (let i = 0; i < s.p.length; i += 3) {
      b.x0 = Math.min(b.x0, s.p[i])
      b.x1 = Math.max(b.x1, s.p[i])
      b.y0 = Math.min(b.y0, s.p[i + 1])
      b.y1 = Math.max(b.y1, s.p[i + 1])
    }
  }
  return b
}

/** Tamaño para que el texto ocupe más o menos lo mismo que la letra a mano. */
export function fitSize(text: string, box: InkBox, font: TextFont, near?: number, m: Measure = measure) {
  const lines = text.split('\n')
  const row = (box.y1 - box.y0) / lines.length
  const wide = (box.x1 - box.x0) / Math.max(0.3, ...lines.map((l) => m(l, font)))
  let size = Math.max(row * 0.45, Math.min(row * 1.25, wide))
  // Frases seguidas quedan del mismo tamaño aunque la letra varíe un poco.
  if (near && Math.abs(size - near) / near < 0.4) size = near
  return Math.round(Math.max(14, Math.min(160, size)))
}

/** ¿Lo nuevo sigue en la misma línea que el último texto convertido? */
export function follows(prev: TextEl, box: InkBox, m: Measure = measure) {
  if (prev.r) return false
  const lead = prev.size * FONTS[prev.font].lead
  const last = prev.text.split('\n').pop()!
  const right = prev.cx - prev.w / 2 + m(last, prev.font) * prev.size
  const bottom = prev.cy + prev.h / 2
  const mid = (box.y0 + box.y1) / 2
  const gap = box.x0 - right
  return mid > bottom - lead * 1.15 && mid < bottom + lead * 0.15 && gap > -prev.size && gap < prev.size * 4
}

export function typeset(text: string, strokes: Stroke[], font: TextFont, pageW: number, prev?: TextEl): TextEl {
  const box = inkBox(strokes)
  // Solo se une a una línea que no se haya partido: así la última línea se mide bien.
  const intact = prev && wrapText(prev.text, prev.font, prev.size, prev.w + 0.5).length === prev.text.split('\n').length
  if (prev && intact && follows(prev, box)) {
    const joined = `${prev.text} ${text}`
    const h = textHeight(joined, prev.font, prev.size, prev.w)
    return { ...prev, text: joined, h, cy: prev.cy - prev.h / 2 + h / 2 }
  }
  const size = fitSize(text, box, font, prev?.font === font ? prev.size : undefined)
  const x = pageW === Infinity ? box.x0 : Math.max(0, Math.min(box.x0, pageW - 160))
  const w = Math.max(140, Math.min(pageW - x - 24, 1400))
  const h = textHeight(text, font, size, w)
  const lines = text.split('\n').length
  const lead = size * FONTS[font].lead
  // La primera línea queda centrada sobre la primera línea escrita a mano.
  const top = box.y0 + (box.y1 - box.y0) / lines / 2 - lead / 2
  return { t: 'texto', id: uid(), text, font, size, c: strokes[0].c, cx: x + w / 2, cy: top + h / 2, w, h, r: 0 }
}
