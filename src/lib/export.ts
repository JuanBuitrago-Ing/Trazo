import type { Notebook, Page } from '../types'
import { pageToCanvas } from './draw'
import { loadImages } from './images'

// Sin tildes: algunos navegadores descartan el nombre del archivo si las lleva.
const clean = (s: string) => s.normalize('NFD').replace(/[^\x20-\x7e]/g, '').replace(/[\\/:*?"<>|]+/g, ' ').trim().slice(0, 80) || 'Cuaderno'

export type Saved = 'compartido' | 'descargado' | 'cancelado'

/** Abre el menú de compartir del sistema y, si no existe, descarga el archivo. */
export async function deliver(blob: Blob, name: string, share: boolean): Promise<Saved> {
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
  await loadImages(page.els)
  const c = pageToCanvas(page, 2)
  const blob = await new Promise<Blob>((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('png'))), 'image/png'))
  return { blob, name: `${clean(n.title)} - pagina ${index + 1}.png` }
}

export async function notebookPdf(n: Notebook, pages: Page[], progress: (i: number) => void) {
  const { jsPDF } = await import('jspdf')
  let pdf: InstanceType<typeof jsPDF> | undefined
  for (let i = 0; i < pages.length; i++) {
    progress(i + 1)
    const p = pages[i]
    await loadImages(p.els)
    // 1000 unidades equivalen al ancho de una hoja A4.
    const w = (p.w / 1000) * 595.28
    const h = (p.h / 1000) * 595.28
    const dir = w > h ? 'landscape' : 'portrait'
    if (pdf) pdf.addPage([w, h], dir)
    else pdf = new jsPDF({ unit: 'pt', format: [w, h], orientation: dir, compress: true })
    const c = pageToCanvas(p, 2)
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
