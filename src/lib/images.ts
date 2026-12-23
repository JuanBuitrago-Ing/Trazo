import { getAsset } from './db'
import { stickerUrl, STICKERS } from './stickers'
import type { El } from '../types'

const ready = new Map<string, HTMLImageElement>()
const loading = new Map<string, Promise<void>>()
const listeners = new Set<() => void>()

export const onImage = (fn: () => void) => {
  listeners.add(fn)
  return () => void listeners.delete(fn)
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
      if (!url) return
      const img = new Image()
      img.src = url
      await img.decode()
      ready.set(src, img)
      listeners.forEach((f) => f())
    })().catch(() => undefined)
    loading.set(src, p)
  }
  return p
}

/** Devuelve la imagen si ya está lista; si no, la carga y avisa por `onImage`. */
export function getImage(src: string) {
  const img = ready.get(src)
  if (!img) void load(src)
  return img
}

export const loadImages = (els: El[]) =>
  Promise.all(els.map((e) => (e.t === 'imagen' ? load(e.src) : undefined)))
