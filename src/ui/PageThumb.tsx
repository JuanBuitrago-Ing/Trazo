import { useEffect, useRef } from 'preact/hooks'
import type { Page } from '../types'
import { pageToCanvas } from '../lib/draw'
import { imagesOf, onImage } from '../lib/images'
import { pageArea } from '../lib/view'

/** Miniatura de una página. Solo se dibujan las que se ven: un cuaderno puede tener cientos. */
export function PageThumb({ page, size = 260 }: { page: Page; size?: number }) {
  const ref = useRef<HTMLDivElement>(null)
  const area = pageArea(page)
  const w = area.x1 - area.x0
  const h = area.y1 - area.y0
  useEffect(() => {
    const el = ref.current!
    let seen = false
    const draw = () => seen && el.replaceChildren(pageToCanvas(page, size / Math.max(w, h)))
    const io = new IntersectionObserver((es) => {
      if (es.some((e) => e.isIntersecting) && !seen) {
        seen = true
        draw()
      }
    })
    io.observe(el)
    const own = imagesOf(page)
    // Una vez por imagen: al dibujar otras miniaturas esta puede salir de memoria.
    const off = onImage((src) => {
      const i = own.indexOf(src)
      if (i < 0) return
      own.splice(i, 1)
      draw()
    })
    return () => {
      io.disconnect()
      off()
    }
  }, [page])
  return <div ref={ref} style={{ aspectRatio: `${w} / ${h}` }} />
}
