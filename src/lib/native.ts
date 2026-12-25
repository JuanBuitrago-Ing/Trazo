import type { Saved } from './export'

/** Lo que ofrece la app de Android. Ver `android/`. */
interface Android {
  start(name: string): boolean
  chunk(base64: string): boolean
  end(share: boolean): void
  awake(on: boolean): void
  fullscreen(): void
  /** Desde la 2.1 la app se actualiza sola. */
  version?(): string
  ready?(): void
  look?(): void
  /** Se instaló desde una tienda, que es la que trae las versiones nuevas. */
  store?(): boolean
  renew?(): void
}

export type News = 'lista' | 'al dia' | 'instalar' | 'sin internet'

const host = globalThis as { TrazoAndroid?: Android; trazoGuardado?(r: Saved | 'error'): void; trazoNovedad?(what: News, name: string): void }
export const android = host.TrazoAndroid

/** Versión ya bajada que espera, o la que pide instalar otro APK. */
export let waiting: { what: News; name: string } | null = null
const hear = new Set<(what: News, name: string) => void>()
if (android) {
  host.trazoNovedad = (what, name) => {
    if (what === 'lista' || what === 'instalar') waiting = { what, name }
    hear.forEach((f) => f(what, name))
  }
}
export const onNews = (f: (what: News, name: string) => void) => {
  hear.add(f)
  return () => void hear.delete(f)
}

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
