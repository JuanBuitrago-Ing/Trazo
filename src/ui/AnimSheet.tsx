import { useEffect, useRef, useState } from 'preact/hooks'
import type { Notebook, Page } from '../types'
import { deliver, videoName } from '../lib/export'
import { Film, FPS } from '../lib/film'
import { play, videoType, type Timelapse } from '../lib/timelapse'
import { Sheet, toast } from './shared'

/** Lo que dura el video como mínimo: una animación corta se repite. */
const MIN_MS = 5000

/** La animación se ve mientras se graba. Al terminar, ya se puede enviar. */
export function AnimSheet({ notebook, pages, fps, onFps, onClose }: { notebook: Notebook; pages: Page[]; fps: number; onFps(n: number): void; onClose(): void }) {
  const box = useRef<HTMLDivElement>(null)
  const bar = useRef<HTMLElement>(null)
  const [film, setFilm] = useState<Film | null>(null)
  const [video, setVideo] = useState<Blob | null>(null)
  const [over, setOver] = useState(false)

  useEffect(() => {
    let alive = true
    void Film.open(pages, 1280).then((f) => alive && setFilm(f))
    return () => { alive = false }
  }, [])

  useEffect(() => {
    if (!film) return
    box.current!.replaceChildren(film.canvas)
    setVideo(null)
    setOver(false)
    film.fps = fps
    const lap = film.ms
    film.loops = Math.ceil(MIN_MS / lap)
    // Se graba igual que el video de un dibujo: solo necesita el lienzo y `draw`.
    return play(film as unknown as Timelapse, lap * film.loops, {
      progress: (f) => bar.current && (bar.current.style.width = `${f * 100}%`),
      done: (v) => {
        setVideo(v)
        setOver(true)
      },
      fail: () => {
        toast('No se pudo hacer el video')
        onClose()
      },
    })
  }, [film, fps])

  const send = async (share: boolean) => {
    try {
      if ((await deliver(video!, videoName(notebook, video!.type), share)) === 'descargado') toast('Video guardado en tus descargas')
    } catch {
      toast('No se pudo guardar el video')
    }
  }

  return (
    <Sheet title="Tu animación en video" onClose={onClose}>
      <div class="film">
        <div class="film-box" ref={box} style={film ? { aspectRatio: `${film.canvas.width} / ${film.canvas.height}`, '--r': film.canvas.width / film.canvas.height } : undefined} />
        <div class="film-bar"><i ref={bar} /></div>
        <div class="seg three" role="radiogroup" aria-label="Velocidad">
          {Object.entries(FPS).map(([name, n]) => <button type="button" role="radio" key={n} aria-checked={fps === n} onClick={() => onFps(n)}>{name}</button>)}
        </div>
        {over && !video
          ? <p>{videoType() ? 'No se pudo grabar el video en este dispositivo.' : 'Este navegador muestra la animación, pero no permite guardarla.'}</p>
          : <div class="two">
              <button type="button" class="secondary" disabled={!video} onClick={() => void send(false)}>Descargar</button>
              <button type="button" class="primary" disabled={!video} onClick={() => void send(true)}>{video ? 'Compartir' : 'Grabando…'}</button>
            </div>}
      </div>
    </Sheet>
  )
}
