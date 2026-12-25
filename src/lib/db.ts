import { openDB, type IDBPDatabase } from 'idb'
import type { Card, El, Notebook, Page } from '../types'

type Store = 'notebooks' | 'pages' | 'assets' | 'cards'

/** Si el navegador no deja guardar, todo vive en memoria y la interfaz lo avisa. */
const memory: Record<Store, Map<string, unknown>> = { notebooks: new Map(), pages: new Map(), assets: new Map(), cards: new Map() }
export let persistent = true
let db: Promise<IDBPDatabase | null> | undefined

function open() {
  // Dentro de `then`: sin permiso, algunos navegadores fallan al llamarlo y no en la promesa.
  return (db ??= Promise.resolve().then(() => openDB('trazo', 2, {
    upgrade(d, old) {
      if (old < 1) {
        d.createObjectStore('notebooks')
        d.createObjectStore('pages')
        d.createObjectStore('assets')
      }
      d.createObjectStore('cards')
    },
  })).catch(() => {
    persistent = false
    return null
  }))
}

async function get<T>(s: Store, k: string): Promise<T | undefined> {
  const d = await open()
  return d ? d.get(s, k) : (memory[s].get(k) as T)
}
async function put(s: Store, k: string, v: unknown) {
  const d = await open()
  if (d) await d.put(s, v, k)
  else memory[s].set(k, v)
}
async function del(s: Store, k: string) {
  const d = await open()
  if (d) await d.delete(s, k)
  else memory[s].delete(k)
}

export async function listNotebooks(): Promise<Notebook[]> {
  const d = await open()
  return d ? d.getAll('notebooks') : ([...memory.notebooks.values()] as Notebook[])
}
export const getNotebook = (id: string) => get<Notebook>('notebooks', id)
export const putNotebook = (n: Notebook) => put('notebooks', n.id, n)
export const getPage = (id: string) => get<Page>('pages', id)
export const putPage = (p: Page) => put('pages', p.id, p)
/** Tarjetas de estudio de un cuaderno. */
export const getCards = async (notebook: string) => (await get<Card[]>('cards', notebook)) ?? []
export const putCards = (notebook: string, list: Card[]) => (list.length ? put('cards', notebook, list) : del('cards', notebook))
export const deletePage = (id: string) => del('pages', id)

// Se guardan bytes y no Blob: algunos navegadores de tablet pierden los Blob al reiniciar.
interface Asset { type: string; data: ArrayBuffer }
export async function getAsset(id: string) {
  const a = await get<Asset>('assets', id)
  return a && new Blob([a.data], { type: a.type })
}
export const deleteAsset = (id: string) => del('assets', id)
export const putAsset = async (id: string, blob: Blob) =>
  put('assets', id, { type: blob.type, data: await blob.arrayBuffer() } satisfies Asset)

export async function getPages(n: Notebook) {
  return (await Promise.all(n.pages.map(getPage))).filter((p): p is Page => !!p)
}

/** Archivos propios que usa una página: imágenes y fondo de PDF. */
export function assetsOf(p: Page): string[] {
  const own = ownImages(p.els)
  return p.bg ? [p.bg, ...own] : own
}
const ownImages = (els: El[]) => els.flatMap((e) => (e.t === 'imagen' && !e.src.startsWith('st:') ? [e.src, ...(e.alt ? [e.alt] : [])] : []))
export const cardAssets = (l: Card[]) => l.flatMap((c) => [c.q, c.a].flatMap((s) => ownImages(s.els ?? [])))

/** Borra el cuaderno, sus páginas, sus tarjetas y las imágenes que nadie más usa. */
export async function destroyNotebook(n: Notebook) {
  const used = new Set<string>((n.recordings ?? []).map((r) => r.id))
  for (const p of await getPages(n)) for (const id of assetsOf(p)) used.add(id)
  for (const id of cardAssets(await getCards(n.id))) used.add(id)
  if (n.piece) used.add(n.piece.src)
  await del('cards', n.id)
  await del('notebooks', n.id)
  await Promise.all(n.pages.map(deletePage))
  await release([...used])
}

/** Borra los archivos que ya nadie usa. */
export async function release(ids: string[]) {
  const used = new Set(ids)
  if (!used.size) return
  for (const other of await listNotebooks()) {
    for (const r of other.recordings ?? []) used.delete(r.id)
    if (other.piece) used.delete(other.piece.src)
    for (const p of await getPages(other)) for (const id of assetsOf(p)) used.delete(id)
    for (const id of cardAssets(await getCards(other.id))) used.delete(id)
  }
  await Promise.all([...used].map((id) => del('assets', id)))
}
