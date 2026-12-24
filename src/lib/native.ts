import type { Saved } from './export'

/** Lo que ofrece la app de Android. Ver `android/`. */
interface Android {
  start(name: string): boolean
  chunk(base64: string): boolean
  end(share: boolean): void
  awake(on: boolean): void
  fullscreen(): void
}

const host = globalThis as { TrazoAndroid?: Android; trazoGuardado?(r: Saved | 'error'): void }
export const android = host.TrazoAndroid

const CHUNK = 3 * 128 * 1024

const base64 = (b: Uint8Array) => {
  let s = ''
  for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192))
  return btoa(s)
}

/** Le pasa el archivo a Android por partes y espera a que lo guarde o abra el menú de compartir. */
export async function deliverNative(app: Android, blob: Blob, name: string, share: boolean): Promise<Saved> {
  if (!app.start(name)) throw new Error('archivo')
  for (let i = 0; i < blob.size; i += CHUNK) {
    if (!app.chunk(base64(new Uint8Array(await blob.slice(i, i + CHUNK).arrayBuffer())))) throw new Error('archivo')
  }
  const r = await new Promise<Saved | 'error'>((ok) => {
    host.trazoGuardado = ok
    app.end(share)
  })
  if (r === 'error') throw new Error('archivo')
  return r
}
