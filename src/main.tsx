import '@fontsource-variable/hanken-grotesk'
import '@fontsource-variable/playwrite-co'
import './styles.css'
import { render } from 'preact'
import { useState } from 'preact/hooks'
import type { Notebook } from './types'
import { android } from './lib/native'
import { Editor, type Start } from './ui/Editor'
import { closeBook, openBook } from './ui/flight'
import { endIntro } from './ui/intro'
import { Library } from './ui/Library'
import { Toasts } from './ui/shared'

function App() {
  const [open, setOpen] = useState<{ notebook: Notebook; start?: Start } | null>(null)
  return (
    <>
      {open ? <Editor key={open.notebook.id} notebook={open.notebook} start={open.start} onClose={(n) => void closeBook(n, () => setOpen(null))} /> : <Library onOpen={(notebook, start) => void openBook(notebook, () => setOpen({ notebook, start }))} />}
      <Toasts />
    </>
  )
}

const start = () => {
  render(<App />, document.getElementById('app')!)
  endIntro()
}

// El lienzo necesita las letras cargadas antes de medir y dibujar texto.
const fonts = ['16px "Hanken Grotesk Variable"', '16px "Playwrite CO Variable"'].map((f) => document.fonts.load(f))
void Promise.race([Promise.all(fonts), new Promise((r) => setTimeout(r, 1500))]).then(start, start)

// Pide que el navegador no borre los cuadernos cuando falte espacio.
void navigator.storage?.persist?.().catch(() => undefined)

if (import.meta.env.PROD && import.meta.env.MODE !== 'preview' && !android && 'serviceWorker' in navigator) {
  void navigator.serviceWorker.register('sw.js').catch(() => undefined)
}
