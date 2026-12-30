import type { JSX } from 'preact'
import { useState } from 'preact/hooks'
import { LAMINAS } from './laminas'
import { Icon } from './icons'
import { load, pickFile, save, Sheet } from './shared'

export type DrawTool = 'blanco' | 'balde' | 'calcar' | 'colorear' | 'simetria' | 'regla' | 'perspectiva' | 'video' | 'stickers'

const petal = (i: number, n: number, d: string, fill: string) => <path key={`${d}${i}`} d={d} fill={fill} transform={`rotate(${(i * 360) / n} 60 40)`} />
const six = [0, 1, 2, 3, 4, 5]

/** Cada dibujo muestra qué hace la herramienta, sin tener que leer. */
const ART: Record<DrawTool, JSX.Element> = {
  blanco: (
    <>
      <path d="M34 8H86V72H34Z" fill="#fff" stroke="#c4cfe6" stroke-width="2" />
      <path d="M44 52C50 30 56 30 58 42S66 56 76 26" fill="none" stroke="#2f55d4" stroke-width="4.500" stroke-linecap="round" />
      <path d="M76 26L92 6L98 11L82 30L74 33Z" fill="#ffb81f" /><path d="M76 26L82 30L74 33Z" fill="#1a2238" />
    </>
  ),
  balde: (
    <>
      <g stroke="#1a2238" stroke-width="2.500" stroke-linejoin="round">
        <path d="M14 14H46V42H14Z" fill="#7fc9b4" /><path d="M46 14H78V42H46Z" fill="#fff" /><path d="M14 42H46V70H14Z" fill="#fff" /><path d="M46 42H78V70H46Z" fill="#ffc531" />
      </g>
      <path d="M68 40C68 18 104 18 104 40" fill="none" stroke="#7d89a6" stroke-width="2.500" />
      <path d="M65 40H107L103 74H69Z" fill="#c3ccde" /><path d="M65 40H73L76 74H69Z" fill="#e4e9f3" />
      <ellipse cx="86" cy="40" rx="21" ry="6.500" fill="#8d99b5" /><ellipse cx="86" cy="40" rx="18" ry="5" fill="#e0483e" />
      <path d="M84 43H103V58Q103 62 100 62T97 58V54Q97 51 94.500 51T92 54V64Q92 68 88 68T84 64Z" fill="#e0483e" />
    </>
  ),
  calcar: (
    <>
      <path d="M22 10H82V62H22Z" fill="#bfe3f2" /><circle cx="68" cy="23" r="7" fill="#ffd25e" />
      <path d="M22 62L42 32L54 48L64 38L82 62Z" fill="#7fb99a" />
      <path d="M36 20H100V74H36Z" fill="#fff" fill-opacity=".72" stroke="#c4cfe6" stroke-width="1.500" />
      <path d="M36 62L45 36.500L56 49L66 39L82 62" fill="none" stroke="#1a2238" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" />
      <path d="M82 62L98 40L104 45L88 65L80 68Z" fill="#e0483e" /><path d="M82 62L88 65L80 68Z" fill="#1a2238" />
    </>
  ),
  colorear: (
    <g stroke="#1a2238" stroke-width="2.200" stroke-linejoin="round">
      <path d="M60 40C70 14 96 6 108 14C112 32 92 46 60 42Z" fill="#ffc531" /><path d="M60 40C50 14 24 6 12 14C8 32 28 46 60 42Z" fill="#fff" />
      <path d="M60 42C76 42 92 50 90 64C80 74 66 64 60 46Z" fill="#fff" /><path d="M60 42C44 42 28 50 30 64C40 74 54 64 60 46Z" fill="#ee6fa5" />
      <circle cx="93" cy="23" r="6" fill="#f5822a" /><circle cx="27" cy="23" r="6" fill="#fff" />
      <path d="M57 30Q60 24 63 30L62 60Q60 66 58 60Z" fill="#8d4bc9" /><path d="M59 27Q54 14 46 11M61 27Q66 14 74 11" fill="none" stroke-linecap="round" />
    </g>
  ),
  simetria: (
    <>
      {six.map((i) => petal(i, 6, 'M60 40C48 26 52 12 60 5C68 12 72 26 60 40Z', '#8fb0ff'))}
      {six.map((i) => petal(i, 6, 'M60 40C54 33 56 25 60 21C64 25 66 33 60 40Z', '#2f55d4'))}
      {six.map((i) => <circle key={i} cx="60" cy="13" r="4.500" fill="#e0483e" transform={`rotate(${i * 60 + 30} 60 40)`} />)}
      <circle cx="60" cy="40" r="6" fill="#ffc531" />
    </>
  ),
  regla: (
    <>
      <g transform="rotate(-18 60 44)">
        <path d="M6 34H114V58H6Z" fill="#ffd98a" stroke="#d99a1c" stroke-width="1.500" />
        <path d="M14 34v9M22 34v5M30 34v9M38 34v5M46 34v9M54 34v5M62 34v9M70 34v5M78 34v9M86 34v5M94 34v9M102 34v5" stroke="#8a5a10" stroke-width="1.800" />
        <path d="M12 29H88" stroke="#2f55d4" stroke-width="4.500" stroke-linecap="round" />
      </g>
    </>
  ),
  perspectiva: (
    <>
      <path d="M4 30H116M60 30L6 76M60 30L38 76M60 30L82 76M60 30L114 76" stroke="#a9bbea" stroke-width="1.800" />
      <path d="M12 12L42 24V46L12 60Z" fill="#f5a14a" /><path d="M108 4L76 20V44L108 60Z" fill="#7fc9b4" />
      <path d="M19 26L34 30V38L19 41ZM86 26L99 21V34L86 36Z" fill="#fff" fill-opacity=".85" />
      <circle cx="60" cy="30" r="5.500" fill="#2f55d4" stroke="#fff" stroke-width="2" />
    </>
  ),
  video: (
    <>
      <path d="M16 10H104V70H16Z" fill="#20294a" />
      <path d="M22 14h7v6h-7zM36 14h7v6h-7zM50 14h7v6h-7zM64 14h7v6h-7zM78 14h7v6h-7zM92 14h7v6h-7zM22 60h7v6h-7zM36 60h7v6h-7zM50 60h7v6h-7zM64 60h7v6h-7zM78 60h7v6h-7zM92 60h7v6h-7z" fill="#fff" fill-opacity=".8" />
      <path d="M16 25H104V55H16Z" fill="#fffdf5" />
      <path d="M26 46C34 28 40 30 42 40S52 50 58 34" fill="none" stroke="#e0483e" stroke-width="3.500" stroke-linecap="round" />
      <path d="M74 31V49L90 40Z" fill="#2f55d4" />
    </>
  ),
  stickers: (
    <>
      <path d="M40 8L49 27L70 30L55 44L59 65L40 55L21 65L25 44L10 30L31 27Z" fill="#ffc531" stroke="#fff" stroke-width="5" stroke-linejoin="round" />
      <path d="M86 70C66 56 66 36 78 34C84 33 86 39 86 41C86 39 89 33 95 34C107 36 106 56 86 70Z" fill="#e0483e" stroke="#fff" stroke-width="5" stroke-linejoin="round" />
    </>
  ),
}

const TILES: Record<DrawTool, [string, string]> = {
  blanco: ['Hoja en blanco', 'Todos los pinceles, sin líneas.'],
  balde: ['Pintar espacios', 'Tocas un espacio y se llena de color.'],
  calcar: ['Calcar una foto', 'Elige una foto y dibuja encima.'],
  colorear: ['Colorear', 'Dibujos de Colombia. Tocas y se pintan.'],
  simetria: ['Mandala y espejo', 'Dibujas un lado y el resto sale solo.'],
  regla: ['Regla', 'Líneas rectas apoyadas en el borde.'],
  perspectiva: ['Perspectiva', 'Calles, cuartos y cajas con profundidad.'],
  video: ['Video de tu dibujo', 'Míralo hacerse trazo por trazo y compártelo.'],
  stickers: ['Stickers', 'Calcomanías para decorar.'],
}

export function DrawSheet({ title, tools, on, onPick, onClose }: { title: string; tools: DrawTool[]; on?: DrawTool | null; onPick(t: DrawTool): void; onClose(): void }) {
  return (
    <Sheet title={title} onClose={onClose} wide>
      <div class="draw-tiles">
        {tools.map((t) => (
          <button type="button" key={t} class={t === on ? 'on' : ''} onClick={() => onPick(t)}>
            <svg viewBox="0 0 120 80" aria-hidden="true">{ART[t]}</svg>
            <span><b>{TILES[t][0]}</b>{t === on ? 'Encendida. Toca para quitarla.' : TILES[t][1]}</span>
          </button>
        ))}
      </div>
    </Sheet>
  )
}

export function LaminaSheet({ onPick, onPhoto, onClose }: { onPick(id: string): void; onPhoto(f: File): void; onClose(): void }) {
  const [fine, setFine] = useState(() => load('laminas', { fine: false }).fine)
  const pick = (on: boolean) => {
    setFine(on)
    save('laminas', { fine: on })
  }
  return (
    <Sheet title="¿Qué quieres colorear?" onClose={onClose} wide>
      <div class="seg" role="tablist" aria-label="Tipo de dibujo">
        <button type="button" role="tab" aria-selected={!fine} onClick={() => pick(false)}>Sencillas</button>
        <button type="button" role="tab" aria-selected={fine} onClick={() => pick(true)}>Con detalle</button>
      </div>
      <div class="laminas">
        <button type="button" class="own" onClick={() => pickFile('image/*', onPhoto)}>
          <Icon n="imagen" /><b>Tu propia foto</b><span>La volvemos un dibujo para pintar</span>
        </button>
        {LAMINAS.filter((l) => l.fine === fine).map((l) => (
          <button type="button" key={l.id} onClick={() => onPick(l.id)}>
            <img src={l.mini} alt="" loading="lazy" decoding="async" draggable={false} /><b>{l.name}</b>
          </button>
        ))}
      </div>
    </Sheet>
  )
}
