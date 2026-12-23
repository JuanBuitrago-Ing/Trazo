import { getAsset } from './db'
import { stickerUrl, STICKERS } from './stickers'
import type { Page } from '../types'

/** Imágenes abiertas, de la menos a la más usada. Un PDF largo no cabe entero en memoria. */
const ready = new Map<string, HTMLImageElement>()
const loading = new Map<string, Promise<void>>()
const listeners = new Set<(src: string) => void>()
const MAX_PIXELS = 48e6

export const onImage = (fn: (src: string) => void) => {
  listeners.add(fn)
  return () => void listeners.delete(fn)
}

const pixels = (i: HTMLImageElement) => i.naturalWidth * i.naturalHeight

function trim() {
  let total = 0
  for (const i of ready.values()) total += pixels(i)
  for (const [src, i] of ready) {
    if (total <= MAX_PIXELS || ready.size <= 2) break
    total -= pixels(i)
    ready.delete(src)
    if (i.src.startsWith('blob:')) URL.revokeObjectURL(i.src)
  }
}

function load(src: string) {
  let p = loading.get(src)
  if (!p) {
    p = (async () => {
      let url: string | undefined
      if (src.startsWith('st:')) {
        const key = src.slice(3)
        if (STICKERS[key]) url = stickerUrl(key)
      } else {
        const blob = await getAsset(src)
        if (blob) url = URL.createObjectURL(blob)
      }
      // Lo que no existe queda en `loading` para no buscarlo una y otra vez.
      if (!url) return
      const img = new Image()
      img.src = url
      await img.decode()
      ready.set(src, img)
      loading.delete(src)
      trim()
      listeners.forEach((f) => f(src))
    })().catch(() => undefined)
    loading.set(src, p)
  }
  return p
}

/** Devuelve la imagen si ya está lista; si no, la carga y avisa por `onImage`. */
export function getImage(src: string) {
  const img = ready.get(src)
  if (img) {
    ready.delete(src)
    ready.set(src, img)
  } else void load(src)
  return img
}

export const imagesOf = (p: Page) => [...new Set([...(p.bg ? [p.bg] : []), ...p.els.flatMap((e) => (e.t === 'imagen' ? [e.src] : []))])]

/** Carga lo que falte y devuelve las imágenes, para que no se descarten antes de dibujar. */
export async function holdImages(p: Page): Promise<Map<string, HTMLImageElement>> {
  const held = new Map<string, HTMLImageElement>()
  for (const src of imagesOf(p)) {
    if (!ready.has(src)) await load(src)
    const img = getImage(src)
    if (img) held.set(src, img)
  }
  return held
}
