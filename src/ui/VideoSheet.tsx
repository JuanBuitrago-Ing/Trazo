import { useEffect, useRef, useState } from 'preact/hooks'
import type { Notebook, Page } from '../types'
import { deliver, videoName } from '../lib/export'
import { holdImages } from '../lib/images'
import { play, Timelapse, videoType } from '../lib/timelapse'
import { Sheet, toast } from './shared'

const SPEEDS = [['Rápido', 6000], ['Normal', 12000], ['Lento', 25000]] as const

/** Se ve el dibujo hacerse solo mientras se graba. Al terminar, ya se puede enviar. */
export function VideoSheet({ notebook, page, onClose }: { notebook: Notebook; page: Page; onClose(): void }) {
  const box = useRef<HTMLDivElement>(null)
  const bar = useRef<HTMLElement>(null)
  const [show, setShow] = useState<Timelapse | null>(null)
  const [ms, setMs] = useState<number>(12000)
  const [round, setRound] = useState(0)
  const [video, setVideo] = useState<Blob | null>(null)
  const [over, setOver] = useState(false)
  const can = videoType()

  useEffect(() => {
    let alive = true
    void holdImages(page).then((images) => alive && setShow(new Timelapse(page, images)))
    return () => { alive = false }
  }, [])

  useEffect(() => {
    if (!show) return
    box.current!.replaceChildren(show.canvas)
    setVideo(null)
    setOver(false)
    return play(show, ms, {
      progress: (f) => bar.current && (bar.current.style.width = `${f * 100}%`),
      done: (v) => {
        setVideo(v)
        setOver(true)
      },
      fail: () => {
        toast('No se pudo hacer el video de esta página')
        onClose()
      },
    })
  }, [show, ms, round])

  const send = async (share: boolean) => {
    try {
      const r = await deliver(video!, videoName(notebook, video!.type), share)
      if (r === 'descargado') toast('Video guardado en tus descargas')
    } catch {
      toast('No se pudo guardar el video')
    }
  }

  return (
    <Sheet title="Video de tu dibujo" onClose={onClose}>
      <div class="film">
        <div class="film-box" ref={box} style={show ? { aspectRatio: `${show.canvas.width} / ${show.canvas.height}`, '--r': show.canvas.width / show.canvas.height } : undefined} />
        <div class="film-bar"><i ref={bar} /></div>
        <div class="seg three" role="radiogroup" aria-label="Velocidad">
          {SPEEDS.map(([name, t]) => <button type="button" role="radio" key={t} aria-checked={ms === t} onClick={() => (ms === t ? setRound(round + 1) : setMs(t))}>{name}</button>)}
        </div>
        {over && !video
          ? <p>{can ? 'No se pudo grabar el video en este dispositivo.' : 'Este navegador muestra el video, pero no permite guardarlo.'}</p>
          : <div class="two">
              <button type="button" class="secondary" disabled={!video} onClick={() => void send(false)}>Descargar</button>
              <button type="button" class="primary" disabled={!video} onClick={() => void send(true)}>{video ? 'Compartir' : 'Grabando…'}</button>
            </div>}
        {over && <button type="button" class="how" onClick={() => setRound(round + 1)}>Ver otra vez</button>}
      </div>
    </Sheet>
  )
}
