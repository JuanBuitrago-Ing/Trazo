import { uid } from '../types'
import { android } from './native'
import { getAsset, putAsset } from './db'

const TYPES = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/webm']
/** Cada cuánto se guarda lo grabado, por si la app se cierra de golpe. */
const SAVE_MS = 30_000

export type MicFail = 'permiso' | 'sinMicrofono' | 'noDisponible'

export const canRecord = () => typeof MediaRecorder !== 'undefined' && !!navigator.mediaDevices?.getUserMedia

export class Recorder {
  readonly id = uid()
  readonly start = Date.now()
  private chunks: Blob[] = []
  private timer = 0
  private lock: { release(): Promise<void> } | null = null

  private constructor(private stream: MediaStream, private rec: MediaRecorder, private saved: (ms: number) => void) {
    rec.ondataavailable = (e) => e.data.size && this.chunks.push(e.data)
    rec.start(1000)
    this.timer = window.setInterval(() => void this.save(), SAVE_MS)
    // Que la pantalla no se apague a mitad de la clase.
    android?.awake(true)
    void (navigator as { wakeLock?: { request(t: 'screen'): Promise<{ release(): Promise<void> }> } }).wakeLock
      ?.request('screen').then((l) => { this.lock = l }).catch(() => undefined)
  }

  /** `saved` avisa cada vez que hay audio guardado; `ended`, si el sistema corta el micrófono. */
  static async open(saved: (ms: number) => void, ended: () => void): Promise<Recorder | MicFail> {
    if (!canRecord()) return 'noDisponible'
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, noiseSuppression: true, echoCancellation: false } })
      const mimeType = TYPES.find((t) => MediaRecorder.isTypeSupported(t))
      const r = new Recorder(stream, new MediaRecorder(stream, { mimeType, audioBitsPerSecond: 40_000 }), saved)
      stream.getAudioTracks()[0].onended = ended
      return r
    } catch (e) {
      return (e as DOMException).name === 'NotFoundError' ? 'sinMicrofono' : 'permiso'
    }
  }

  get ms() {
    return Date.now() - this.start
  }

  private async save() {
    if (!this.chunks.length) return
    const ms = this.ms
    await putAsset(this.id, new Blob(this.chunks, { type: this.rec.mimeType }))
    this.saved(ms)
  }

  async stop() {
    clearInterval(this.timer)
    if (this.rec.state !== 'inactive') {
      await new Promise<void>((ok) => {
        this.rec.onstop = () => ok()
        this.rec.stop()
      })
    }
    this.stream.getTracks().forEach((t) => t.stop())
    android?.awake(false)
    void this.lock?.release().catch(() => undefined)
    await this.save()
  }
}

export class Player {
  private audio = new Audio()
  private url = ''
  id = ''

  constructor(private tick: () => void) {
    this.audio.ontimeupdate = tick
    this.audio.onplay = this.audio.onpause = this.audio.onended = tick
  }

  async open(id: string) {
    if (id === this.id) return true
    this.close()
    const blob = await getAsset(id)
    if (!blob) return false
    this.url = URL.createObjectURL(blob)
    this.audio.src = this.url
    this.id = id
    // Las grabaciones no traen su duración: ir al final hace que el navegador la calcule y permita saltar.
    await new Promise<void>((ok) => {
      const done = () => ok()
      this.audio.onloadedmetadata = () => {
        if (Number.isFinite(this.audio.duration)) return done()
        this.audio.ondurationchange = () => {
          if (!Number.isFinite(this.audio.duration)) return
          this.audio.ondurationchange = null
          this.audio.currentTime = 0
          done()
        }
        this.audio.currentTime = 1e9
      }
      this.audio.onerror = done
      setTimeout(done, 3000)
    })
    return !this.audio.error
  }

  get ms() { return this.audio.currentTime * 1000 }
  get playing() { return !this.audio.paused && !this.audio.ended }
  get rate() { return this.audio.playbackRate }
  set rate(r: number) {
    this.audio.playbackRate = r
    this.tick()
  }

  seek(ms: number) {
    this.audio.currentTime = Math.max(0, ms / 1000)
    this.tick()
  }
  play = () => this.audio.play().catch(() => undefined)
  pause = () => this.audio.pause()

  close() {
    this.audio.pause()
    if (this.url) URL.revokeObjectURL(this.url)
    this.url = this.id = ''
  }
}

export const clock = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000))
  const h = Math.floor(s / 3600)
  const p = (n: number) => String(n).padStart(2, '0')
  return h ? `${h}:${p(Math.floor(s / 60) % 60)}:${p(s % 60)}` : `${Math.floor(s / 60)}:${p(s % 60)}`
}
