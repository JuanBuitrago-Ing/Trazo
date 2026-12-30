import { useEffect, useRef } from 'preact/hooks'
import type { PaperColor, Template } from '../types'
import { drawPaper, PAPERS, TEMPLATES } from '../lib/paper'

function Thumb({ template, paper, w, h }: { template: Template; paper: PaperColor; w: number; h: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = ref.current!
    const k = 300 / Math.max(w, h)
    c.width = w * k
    c.height = h * k
    // Pintadas por el procesador: diez lienzos chiquitos en la tarjeta gráfica congelaban la tablet al abrir la ventana.
    const ctx = c.getContext('2d', { willReadFrequently: true })!
    // Se muestra una parte de la hoja para que se distinga la trama.
    ctx.scale(k * 1.7, k * 1.7)
    drawPaper(ctx, { w: w / 1.7, h: h / 1.7, template, paper }, 2.4)
  }, [template, paper, w, h])
  return <canvas ref={ref} />
}

export function PaperPicker(p: { only?: Template[]; template: Template; paper: PaperColor; w: number; h: number; onChange(t: Template, c: PaperColor): void }) {
  return (
    <>
      <div class="field">
        <span class="field-name">Color del papel</span>
        <div class="papers" role="radiogroup" aria-label="Color del papel">
          {(Object.keys(PAPERS) as PaperColor[]).map((k) => (
            <button type="button" role="radio" aria-checked={p.paper === k} key={k} onClick={() => p.onChange(p.template, k)}>
              <i style={{ background: PAPERS[k].bg }} />{PAPERS[k].name}
            </button>
          ))}
        </div>
      </div>
      <div class="field">
        <span class="field-name">Plantilla</span>
        <div class="templates" role="radiogroup" aria-label="Plantilla">
          {(p.only ?? (Object.keys(TEMPLATES) as Template[])).map((k) => (
            <button type="button" role="radio" aria-checked={p.template === k} key={k} onClick={() => p.onChange(k, p.paper)}>
              <Thumb template={k} paper={p.paper} w={p.w} h={p.h} />
              {TEMPLATES[k]}
            </button>
          ))}
        </div>
      </div>
    </>
  )
}
