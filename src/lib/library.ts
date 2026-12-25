import type { Card, El, Kind, Notebook, Page, Side } from '../types'
import { PAGE_SIZES, uid } from '../types'
import { assetsOf, cardAssets, getAsset, getCards, getPages, putAsset, putCards, putNotebook, putPage } from './db'

type Draft = Pick<Notebook, 'title' | 'pattern' | 'color' | 'template' | 'paper' | 'size'> & { kind?: Kind }

/** Los dibujos de antes de separar las secciones se reconocen por el título que ponía la app. */
export const kindOf = (n: Pick<Notebook, 'kind' | 'title'>): Kind => n.kind ?? (/^Dibujo del \d/.test(n.title) ? 'dibujo' : 'notas')
/** Páginas que se cuentan: el fondo de una animación no es un cuadro. */
export const pageCount = (n: Notebook) => n.pages.length - (n.kind === 'animacion' ? 1 : 0)

export const blankPage = (n: Pick<Notebook, 'template' | 'paper' | 'size'>): Page => ({
  id: uid(), w: PAGE_SIZES[n.size].w, h: PAGE_SIZES[n.size].h, template: n.template, paper: n.paper, els: [],
  ...(n.size === 'infinita' ? { inf: true } : {}),
})

export async function createNotebook(d: Draft): Promise<Notebook> {
  const pages = d.kind === 'animacion' ? [blankPage(d), blankPage(d)] : [blankPage(d)]
  const now = Date.now()
  const n: Notebook = { ...d, id: uid(), pages: pages.map((p) => p.id), last: pages.length - 1, fav: false, created: now, updated: now }
  await Promise.all(pages.map(putPage))
  await putNotebook(n)
  return n
}

export async function duplicateNotebook(n: Notebook): Promise<Notebook> {
  const pages = (await getPages(n)).map((p) => ({ ...p, id: uid() }))
  await Promise.all(pages.map(putPage))
  const now = Date.now()
  const copy: Notebook = { ...n, id: uid(), title: `${n.title} (copia)`, pages: pages.map((p) => p.id), fav: false, created: now, updated: now }
  await putCards(copy.id, (await getCards(n.id)).map((c) => ({ ...c, id: uid(), step: 0, due: 0 })))
  await putNotebook(copy)
  return copy
}

/** Cuaderno nuevo con las páginas ya guardadas de un PDF. */
export async function notebookFromPages(title: string, d: Omit<Draft, 'title'>, pages: Page[]): Promise<Notebook> {
  const now = Date.now()
  const n: Notebook = { ...d, title, id: uid(), pages: pages.map((p) => p.id), last: 0, fav: false, created: now, updated: now }
  await putNotebook(n)
  return n
}

interface Backup {
  app: 'trazo'
  version: 1
  notebooks: { info: Notebook; pages: Page[]; cards?: Card[] }[]
  assets: Record<string, string>
}

const toDataUrl = (b: Blob) =>
  new Promise<string>((ok, no) => {
    const r = new FileReader()
    r.onload = () => ok(r.result as string)
    r.onerror = () => no(r.error)
    r.readAsDataURL(b)
  })

function fromDataUrl(u: string) {
  const [head, data] = u.split(',')
  const bin = atob(data)
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return new Blob([bytes], { type: head.slice(5).split(';')[0] })
}

const ownImage = (e: El) => (e.t === 'imagen' && !e.src.startsWith('st:') ? e.src : null)

export async function exportBackup(list: Notebook[]): Promise<Blob> {
  const out: Backup = { app: 'trazo', version: 1, notebooks: [], assets: {} }
  for (const info of list) {
    const pages = await getPages(info)
    const cards = await getCards(info.id)
    out.notebooks.push({ info, pages, ...(cards.length ? { cards } : {}) })
    for (const id of [...(info.recordings ?? []).map((r) => r.id), ...(info.piece ? [info.piece.src] : []), ...pages.flatMap(assetsOf), ...cardAssets(cards)]) {
      if (out.assets[id]) continue
      const blob = await getAsset(id)
      if (blob) out.assets[id] = await toDataUrl(blob)
    }
  }
  return new Blob([JSON.stringify(out)], { type: 'application/json' })
}

const isSide = (s: Side) => !!s && (Array.isArray(s.els) || typeof s.text === 'string')
const isCard = (c: Card) => c && isSide(c.q) && isSide(c.a)
const isPage = (p: Page) => p && typeof p.id === 'string' && p.w > 0 && p.h > 0 && Array.isArray(p.els)

/** Agrega los cuadernos de una copia. Nunca reemplaza los que ya existen. */
export async function importBackup(file: Blob): Promise<number> {
  const data = JSON.parse(await file.text()) as Backup
  if (data?.app !== 'trazo' || !Array.isArray(data.notebooks)) throw new Error('No es una copia de Trazo')
  if (!data.notebooks.every((n) => n?.info && Array.isArray(n.pages) && n.pages.length && n.pages.every(isPage))) {
    throw new Error('Copia incompleta')
  }
  const ids = new Map<string, string>()
  for (const [old, url] of Object.entries(data.assets ?? {})) {
    if (!/^data:(image\/(png|jpeg|webp|gif)|audio\/(webm|mp4|ogg))[;,]/.test(url)) continue
    const id = uid()
    ids.set(old, id)
    await putAsset(id, fromDataUrl(url))
  }
  // Los personajes guardados cambian de id: las animaciones de la misma copia los siguen reconociendo.
  const books = new Map(data.notebooks.map(({ info }) => [info.id, uid()]))
  const renew = (e: El) => {
    const own = ownImage(e)
    const rec = e.rec && ids.get(e.rec)
    return { ...e, ...(own ? { src: ids.get(own) ?? own } : {}), ...(e.t === 'imagen' && e.alt ? { alt: ids.get(e.alt) ?? e.alt } : {}), ...(rec ? { rec } : {}),
      ...(e.t === 'imagen' && e.reel?.of ? { reel: { ...e.reel, of: books.get(e.reel.of) ?? e.reel.of } } : {}) } as El
  }
  const side = (s: Side): Side => (s.els ? { els: s.els.map(renew) } : { text: s.text })
  for (const { info, pages, cards } of data.notebooks) {
    const id = books.get(info.id)!
    const fresh = pages.map((p) => ({
      ...p, id: uid(), ...(p.bg ? { bg: ids.get(p.bg) ?? p.bg } : {}),
      els: p.els.map(renew),
    }))
    await Promise.all(fresh.map(putPage))
    if (Array.isArray(cards)) {
      await putCards(id, cards.filter(isCard).map((c) => ({ id: uid(), q: side(c.q), a: side(c.a), step: c.step || 0, due: c.due || 0, created: c.created || 0 })))
    }
    await putNotebook({ ...info, id, pages: fresh.map((p) => p.id), last: info.kind === 'animacion' ? 1 : 0, trashed: undefined,
      ...(info.piece ? { piece: { ...info.piece, src: ids.get(info.piece.src) ?? info.piece.src } } : {}),
      ...(info.recordings ? { recordings: info.recordings.flatMap((r) => (ids.has(r.id) ? [{ ...r, id: ids.get(r.id)! }] : [])) } : {}),
    })
  }
  return data.notebooks.length
}

/** Guarda una foto, reducida a un tamaño razonable, y devuelve su id y medidas. */
export async function storeImage(file: Blob) {
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    const k = Math.min(1, 2000 / Math.max(img.naturalWidth, img.naturalHeight))
    const c = document.createElement('canvas')
    c.width = Math.max(1, Math.round(img.naturalWidth * k))
    c.height = Math.max(1, Math.round(img.naturalHeight * k))
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
    const type = file.type === 'image/jpeg' ? 'image/jpeg' : 'image/png'
    const blob = await new Promise<Blob>((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('imagen'))), type, 0.9))
    const id = uid()
    await putAsset(id, blob)
    return { id, w: c.width, h: c.height }
  } finally {
    URL.revokeObjectURL(url)
  }
}
