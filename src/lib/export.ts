import type { Notebook, Page } from '../types'
import { finished } from './calco'
import { pageToCanvas } from './draw'
import { holdImages } from './images'
import { android, deliverNative } from './native'
import { pageArea } from './view'

// Sin tildes: algunos navegadores descartan el nombre del archivo si las lleva.
const clean = (s: string) => s.normalize('NFD').replace(/[^\x20-\x7e]/g, '').replace(/[\\/:*?"<>|]+/g, ' ').trim().slice(0, 80) || 'Cuaderno'

export type Saved = 'compartido' | 'descargado' | 'cancelado'

/** Abre el menú de compartir del sistema y, si no existe, descarga el archivo. */
export async function deliver(blob: Blob, name: string, share: boolean): Promise<Saved> {
  if (android) return deliverNative(android, blob, name, share)
  const file = new File([blob], name, { type: blob.type })
  if (share && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: name })
      return 'compartido'
    } catch (e) {
      if ((e as DOMException).name === 'AbortError') return 'cancelado'
    }
  }
  const host = (window as { claude?: { use(n: string): Promise<{ save(o: object): Promise<unknown> } | null> } }).claude
  if (host) {
    const d = await host.use('downloads')
    if (!d) throw new Error('Descargas no disponibles en la vista previa')
    await d.save({ filename: name, data: blob })
    return 'descargado'
  }
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
  return 'descargado'
}

export async function pagePng(n: Notebook, page: Page, index: number) {
  page = finished(page)
  const c = pageToCanvas(page, 2, await holdImages(page))
  const blob = await new Promise<Blob>((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('png'))), 'image/png'))
  return { blob, name: `${clean(n.title)} - pagina ${index + 1}.png` }
}

export const videoName = (n: Notebook, type: string) => `${clean(n.title)} - video.${type.includes('mp4') ? 'mp4' : 'webm'}`

export async function notebookPdf(n: Notebook, pages: Page[], progress: (i: number) => void) {
  const { jsPDF } = await import('jspdf')
  let pdf: InstanceType<typeof jsPDF> | undefined
  for (let i = 0; i < pages.length; i++) {
    progress(i + 1)
    const p = finished(pages[i])
    const area = pageArea(p)
    // 1000 unidades equivalen al ancho de una hoja A4. Un PDF admite hasta 14400 puntos por lado.
    const k = Math.min(0.59528, 14000 / Math.max(area.x1 - area.x0, area.y1 - area.y0))
    const w = (area.x1 - area.x0) * k
    const h = (area.y1 - area.y0) * k
    const dir = w > h ? 'landscape' : 'portrait'
    if (pdf) pdf.addPage([w, h], dir)
    else pdf = new jsPDF({ unit: 'pt', format: [w, h], orientation: dir, compress: true })
    const c = pageToCanvas(p, 2, await holdImages(p))
    pdf.addImage(c.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, w, h)
    c.width = 0
    await new Promise((r) => setTimeout(r))
  }
  return { blob: pdf!.output('blob'), name: `${clean(n.title)}.pdf` }
}

export const backupName = (n?: Notebook) => {
  const d = new Date()
  const day = [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((x) => String(x).padStart(2, '0')).join('-')
  return `${n ? clean(n.title) : 'Trazo - copia'} ${day}.trazo.json`
}
