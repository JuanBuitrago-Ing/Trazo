import '@fontsource-variable/hanken-grotesk'
import '@fontsource-variable/playwrite-co'
import './styles.css'
import { render, type ComponentType } from 'preact'
import { useEffect, useState } from 'preact/hooks'
import type { Notebook } from './types'
import { destroyNotebook } from './lib/db'
import { warmUp } from './lib/engine'
import { android } from './lib/native'
import { emptyCast } from './lib/reel'
import { Editor, type Start } from './ui/Editor'
import { closeBook, openBook } from './ui/flight'
import { endIntro, introEnd } from './ui/intro'
import { Library } from './ui/Library'
import { load, save, toast, Toasts } from './ui/shared'

type GuideView = ComponentType<{ first: boolean; topic?: string; onClose(): void }>

function App() {
  /** Guía de uso: se carga solo cuando se va a ver. */
  const [guide, setGuide] = useState<{ View: GuideView; first: boolean; topic?: string } | null>(null)
  const help = (first = false, topic?: string) => void import('./ui/Guide').then(
    ({ Guide }) => setGuide({ View: Guide, first, topic }),
    () => first || toast('No se pudo abrir la guía. Recarga la página.'),
  )
  useEffect(() => {
    if (!load('guia', { vista: false }).vista) void introEnd.then(() => help(true))
  }, [])
  const [open, setOpen] = useState<{ notebook: Notebook; start?: Start; from?: Notebook; made?: boolean } | null>(null)
  /** Al terminar un personaje se vuelve a la animación desde donde se abrió. */
  const close = async (n: Notebook) => {
    const { from, made } = open!
    const drawn = !n.cast || !!n.piece || !(await emptyCast(n))
    if (!drawn) await destroyNotebook(n)
    if (from) setOpen({ notebook: from, start: n.piece ? (made ? { traer: n } : { corregido: n }) : undefined })
    else void closeBook(n, () => setOpen(null))
  }
  return (
    <>
      {open ? <Editor key={open.notebook.id} notebook={open.notebook} start={open.start} onHelp={(topic) => help(false, topic)} onCast={(from, cast, made) => setOpen({ notebook: cast, from, made })} onClose={(n) => void close(n)} /> : <Library onHelp={(topic) => help(false, topic)} onOpen={(notebook, start) => void openBook(notebook, () => setOpen({ notebook, start }))} />}
      {guide && <guide.View first={guide.first} topic={guide.topic} onClose={() => { save('guia', { vista: true }); setGuide(null) }} />}
      <Toasts />
    </>
  )
}

const start = () => {
  render(<App />, document.getElementById('app')!)
  endIntro()
  // Mientras el libro de la entrada todavía se mueve.
  setTimeout(warmUp, 700)
  android?.ready?.()
}

// El lienzo necesita las letras cargadas antes de medir y dibujar texto.
const fonts = ['16px "Hanken Grotesk Variable"', '16px "Playwrite CO Variable"'].map((f) => document.fonts.load(f))
void Promise.race([Promise.all(fonts), new Promise((r) => setTimeout(r, 1500))]).then(start, start)

// Pide que el navegador no borre los cuadernos cuando falte espacio.
void navigator.storage?.persist?.().catch(() => undefined)

if (import.meta.env.PROD && import.meta.env.MODE !== 'preview' && !android && 'serviceWorker' in navigator) {
  void navigator.serviceWorker.register('sw.js').catch(() => undefined)
}
