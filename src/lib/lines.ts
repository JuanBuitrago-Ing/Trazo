import { getAsset, putAsset } from './db'
import { uid } from '../types'

/** Promedio de cada píxel con sus vecinos, en dos pasadas para que quede suave. */
function blur(src: Float32Array, w: number, h: number, r: number) {
  let a = src
  for (let pass = 0; pass < 2; pass++) {
    for (const [n, m, step, jump] of [[w, h, 1, w], [h, w, w, 1]] as const) {
      const out = new Float32Array(a.length)
      for (let j = 0; j < m; j++) {
        const at = j * jump
        let sum = a[at] * r
        for (let i = 0; i < r; i++) sum += a[at + Math.min(n - 1, i) * step]
        for (let i = 0; i < n; i++) {
          sum += a[at + Math.min(n - 1, i + r) * step]
          out[at + i * step] = sum / (2 * r + 1)
          sum -= a[at + Math.max(0, i - r) * step]
        }
      }
      a = out
    }
  }
  return a
}

/** Contorno de una foto, de 0 (nada) a 255 (línea), como si la hubieran calcado a lápiz. */
export function sketch(px: ArrayLike<number>, w: number, h: number): Uint8ClampedArray {
  const out = new Uint8ClampedArray(w * h)
  const one = new Float32Array(w * h)
  const reach = Math.max(3, Math.round(Math.max(w, h) / 160))
  // Rojo, verde y azul por separado: así se ve el borde entre dos colores igual de claros.
  for (let c = 0; c < 3; c++) {
    for (let i = 0; i < one.length; i++) {
      const a = px[i * 4 + 3] / 255
      one[i] = px[i * 4 + c] * a + 255 * (1 - a)
    }
    const fine = blur(one, w, h, 1)
    const wide = blur(fine, w, h, reach)
    // Hay línea donde un punto es más oscuro que lo que lo rodea.
    for (let i = 0; i < out.length; i++) out[i] = Math.max(out[i], (1 - (fine[i] + 12) / (wide[i] + 12) - 0.055) * 2100)
  }
  return out
}

const INK = [26, 34, 56]
const LIGHT = [238, 241, 248]

async function toCanvas(img: HTMLImageElement, w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d', { willReadFrequently: true })!
  ctx.drawImage(img, 0, 0, w, h)
  return { c, ctx, data: ctx.getImageData(0, 0, w, h) }
}

async function store(c: HTMLCanvasElement) {
  const blob = await new Promise<Blob>((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('imagen'))), 'image/png'))
  const id = uid()
  await putAsset(id, blob)
  return id
}

/** Guarda solo las líneas de una foto, con el resto transparente. */
export async function photoLines(photo: string, dark = false) {
  const blob = await getAsset(photo)
  if (!blob) throw new Error('sin foto')
  const url = URL.createObjectURL(blob)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    const k = Math.min(1, 1300 / Math.max(img.naturalWidth, img.naturalHeight))
    const { c, ctx, data } = await toCanvas(img, Math.max(1, Math.round(img.naturalWidth * k)), Math.max(1, Math.round(img.naturalHeight * k)))
    const line = sketch(data.data, c.width, c.height)
    const ink = dark ? LIGHT : INK
    for (let i = 0; i < line.length; i++) data.data.set([ink[0], ink[1], ink[2], line[i]], i * 4)
    ctx.putImageData(data, 0, 0)
    return await store(c)
  } finally {
    URL.revokeObjectURL(url)
  }
}

/** Guarda una lámina con lo blanco vuelto transparente, para pintar por debajo de las líneas. */
export async function sheetLines(url: string, ratio: number) {
  const img = new Image()
  img.src = url
  await img.decode()
  const { c, ctx, data } = await toCanvas(img, 2000, Math.round(2000 / ratio))
  const d = data.data
  for (let i = 0; i < d.length; i += 4) {
    const a = ((255 - d[i]) * 255) / (255 - INK[0])
    d[i] = INK[0]
    d[i + 1] = INK[1]
    d[i + 2] = INK[2]
    d[i + 3] = a
  }
  ctx.putImageData(data, 0, 0)
  return store(c)
}
