import type { Page } from '../types'
import { uid } from '../types'
import { putAsset, putPage } from './db'

/** Lado largo de cada página guardada, en píxeles: se ve nítida con buen acercamiento. */
const LONG_SIDE = 2200

export type PdfFail = 'clave' | 'archivo'
export class PdfError extends Error {
  constructor(readonly kind: PdfFail) {
    super(kind)
  }
}

async function open(file: Blob) {
  // La versión "legacy" funciona en navegadores que van varias versiones atrás.
  const [pdfjs, worker] = await Promise.all([
    import('pdfjs-dist/legacy/build/pdf.min.mjs'),
    import('pdfjs-dist/legacy/build/pdf.worker.min.mjs'),
  ])
  ;(globalThis as { pdfjsWorker?: unknown }).pdfjsWorker = worker
  const at = (dir: string) => new URL(`pdf/${dir}/`, document.baseURI).href
  const task = pdfjs.getDocument({
    data: new Uint8Array(await file.arrayBuffer()),
    wasmUrl: at('wasm'),
    standardFontDataUrl: at('fonts'),
    // El lector corre en la misma página a propósito: así también abre sin internet.
    verbosity: 0,
  })
  try {
    return { doc: await task.promise, task }
  } catch (e) {
    throw new PdfError((e as Error).name === 'PasswordException' ? 'clave' : 'archivo')
  }
}

/** Convierte cada página del PDF en una hoja con el documento de fondo, y la guarda. */
export async function importPdf(file: Blob, progress: (i: number, total: number) => void): Promise<Page[]> {
  const { doc, task } = await open(file)
  const pages: Page[] = []
  const canvas = document.createElement('canvas')
  try {
    for (let i = 1; i <= doc.numPages; i++) {
      progress(i, doc.numPages)
      const src = await doc.getPage(i)
      const unit = src.getViewport({ scale: 1 })
      const viewport = src.getViewport({ scale: LONG_SIDE / Math.max(unit.width, unit.height) })
      canvas.width = Math.round(viewport.width)
      canvas.height = Math.round(viewport.height)
      await src.render({ canvas, viewport, background: '#ffffff' }).promise
      const blob = await new Promise<Blob>((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error('página'))), 'image/jpeg', 0.88))
      const bg = uid()
      await putAsset(bg, blob)
      // El lado corto mide 1000, igual que en las demás hojas.
      const k = 1000 / Math.min(unit.width, unit.height)
      const page: Page = {
        id: uid(), w: Math.round(unit.width * k), h: Math.round(unit.height * k), template: 'blanco', paper: 'blanco', bg, els: [],
      }
      await putPage(page)
      pages.push(page)
      src.cleanup()
      await new Promise((r) => setTimeout(r))
    }
  } finally {
    canvas.width = 0
    void task.destroy()
  }
  return pages
}
