import { useEffect, useRef } from 'preact/hooks'
import type { El, Side } from '../types'
import { drawEl } from '../lib/draw'
import { unionBounds } from '../lib/geometry'
import { onImage } from '../lib/images'

const PAD = 10

/** Un lado de una tarjeta: lo escrito a mano se dibuja sobre papel claro, lo demás es texto. */
export function Face({ side, zoom = 2.4 }: { side: Side; zoom?: number }) {
  if (side.els) return <Ink els={side.els} zoom={zoom} />
  const n = side.text?.length ?? 0
  return <p class={`face-text ${n > 160 ? 'long' : n > 50 ? 'mid' : ''}`}>{side.text}</p>
}

function Ink({ els, zoom }: { els: El[]; zoom: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const b = unionBounds(els) ?? { x0: 0, y0: 0, x1: 1, y1: 1 }
  const w = b.x1 - b.x0 + PAD * 2
  const h = b.y1 - b.y0 + PAD * 2
  useEffect(() => {
    const c = ref.current!
    const k = Math.min(zoom * Math.min(2, devicePixelRatio || 1), 1600 / Math.max(w, h))
    const draw = () => {
      c.width = Math.max(1, Math.round(w * k))
      c.height = Math.max(1, Math.round(h * k))
      const ctx = c.getContext('2d')!
      ctx.setTransform(k, 0, 0, k, (PAD - b.x0) * k, (PAD - b.y0) * k)
      for (const el of els) drawEl(ctx, el, false)
    }
    draw()
    const own = new Set(els.flatMap((e) => (e.t === 'imagen' ? [e.src] : [])))
    return own.size ? onImage((src) => own.delete(src) && draw()) : undefined
  }, [els, zoom])
  return <canvas ref={ref} class="face-ink" role="img" aria-label="Escrito a mano" style={{ width: `${w * zoom}px`, aspectRatio: `${w} / ${h}` }} />
}
