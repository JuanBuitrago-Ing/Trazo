import { useRef } from 'preact/hooks'
import type { Guide } from '../lib/guides'
import type { calcoOf } from '../lib/calco'
import { Btn } from './shared'

const Pick = (p: { on: boolean; label: string; name?: string; onClick(): void }) => (
  <button type="button" class="pick-chip" aria-pressed={p.on} aria-label={p.name ?? p.label} onClick={p.onClick}>{p.label}</button>
)

/** Controles de la ayuda que está encendida, siempre a la vista mientras se dibuja. */
export function GuideBar({ guide, onChange, onPerspective, onRuler, onClose }: {
  guide: Guide
  onChange(g: Guide): void
  onPerspective(mode: 'uno' | 'dos' | 'iso'): void
  onRuler(a: number): void
  onClose(): void
}) {
  return (
    <div class="assist" role="toolbar" aria-label="Ayuda para dibujar">
      {guide.k === 'simetria' && (
        <>
          <Pick label="Espejo" on={guide.n === 1} onClick={() => onChange({ ...guide, n: 1 })} />
          <Pick label="Cruz" name="Cruz: cuatro lados" on={guide.n === 2} onClick={() => onChange({ ...guide, n: 2 })} />
          <span>Mandala</span>
          {[6, 8, 12].map((n) => <Pick key={n} label={`${n}`} name={`Mandala de ${n} puntas`} on={guide.n === n} onClick={() => onChange({ ...guide, n })} />)}
        </>
      )}
      {guide.k === 'regla' && (
        <>
          <Pick label="Acostada" on={Math.abs(Math.sin(guide.a)) < 0.001} onClick={() => onRuler(0)} />
          <Pick label="Parada" on={Math.abs(Math.cos(guide.a)) < 0.001} onClick={() => onRuler(Math.PI / 2)} />
          <Pick label="Inclinada" on={Math.abs(Math.abs(Math.sin(guide.a)) - Math.SQRT1_2) < 0.001} onClick={() => onRuler(-Math.PI / 4)} />
        </>
      )}
      {guide.k === 'perspectiva' && (
        <>
          <Pick label="Pasillo" name="Pasillo: un punto de fuga" on={guide.mode === 'uno'} onClick={() => onPerspective('uno')} />
          <Pick label="Esquina" name="Esquina: dos puntos de fuga" on={guide.mode === 'dos'} onClick={() => onPerspective('dos')} />
          <Pick label="Cubos" name="Cubos: cuadrícula isométrica" on={guide.mode === 'iso'} onClick={() => onPerspective('iso')} />
          <Btn icon="iman" label={guide.snap ? 'Líneas guiadas: sí' : 'Líneas guiadas: no'} on={guide.snap} onClick={() => onChange({ ...guide, snap: !guide.snap })} />
        </>
      )}
      <Btn icon="cerrar" label="Quitar ayuda" onClick={onClose} />
    </div>
  )
}

export function CalcoBar({ calco, moving, busy, onOpacity, onLines, onMove, onVisible, onDone }: {
  calco: NonNullable<ReturnType<typeof calcoOf>>
  moving: boolean
  busy: boolean
  onOpacity(n: number, first: boolean): void
  onLines(): void
  onMove(): void
  onVisible(): void
  onDone(): void
}) {
  const { layer, photo } = calco
  const dragging = useRef(false)
  if (moving) {
    return (
      <div class="assist" role="toolbar" aria-label="Mover la foto">
        <span>Arrastra la foto. La esquina la agranda.</span>
        <button type="button" class="pick-chip solid" onClick={onMove}>Listo</button>
      </div>
    )
  }
  return (
    <div class="assist" role="toolbar" aria-label="Foto para calcar">
      <Btn icon={layer.visible ? 'ojo' : 'ojoNo'} label={layer.visible ? 'Esconder la foto' : 'Mostrar la foto'} onClick={onVisible} />
      <input
        id="foto-tenue" type="range" min="10" max="100" step="5" aria-label="Qué tanto se ve la foto" disabled={!layer.visible} value={Math.round(layer.opacity * 100)}
        onInput={(e) => {
          onOpacity(+e.currentTarget.value / 100, !dragging.current)
          dragging.current = true
        }}
        onChange={() => { dragging.current = false }}
      />
      <Pick label={busy ? 'Un momento…' : 'Solo líneas'} on={!!photo.lines} onClick={onLines} />
      <Btn icon="mover" label="Mover la foto" onClick={onMove} />
      <button type="button" class="pick-chip solid" onClick={onDone}>Terminar</button>
    </div>
  )
}
