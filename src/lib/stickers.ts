import { PERSONAJES } from './personajes'

/** Recorta la figura con un borde blanco, como una calcomanía. */
const rim = (body: string) =>
  body
    .replace(/ (fill|stroke)="#[^"]*"/g, '')
    .replace(/stroke-width="([\d.]+)"/g, (_, w) => `stroke-width="${+w + 11}"`)

const cut = (body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="480" height="480">` +
  `<g fill="#fff" stroke="#fff" stroke-width="11" stroke-linejoin="round" stroke-linecap="round">${rim(body)}</g>${body}</svg>`

const note = (a: string, b: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="480" height="480">` +
  `<path d="M6 6H114V88L88 114H6Z" fill="${a}"/><path d="M114 88H92Q88 88 88 92V114Z" fill="${b}"/></svg>`

const tape = (a: string, b: string, kind: 'rayas' | 'puntos' | 'cuadros') => {
  let deco = ''
  for (let i = 0; i < 16; i++) {
    const x = i * 16 + 4
    if (kind === 'rayas') deco += `<path d="M${x} 44L${x + 14} 0H${x + 21}L${x + 7} 44Z" fill="${b}"/>`
    if (kind === 'puntos') deco += `<circle cx="${x + 6}" cy="${i % 2 ? 13 : 31}" r="5" fill="${b}"/>`
    if (kind === 'cuadros') deco += `<path d="M${x} ${i % 2 ? 0 : 22}h16v22h-16z" fill="${b}"/>`
  }
  let edge = 'M4 0H236'
  for (let i = 0; i < 4; i++) edge += `L240 ${i * 11 + 5.5}L236 ${i * 11 + 11}`
  edge += 'H4'
  for (let i = 3; i >= 0; i--) edge += `L0 ${i * 11 + 5.5}L4 ${i * 11}`
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 44" width="960" height="176"><clipPath id="c"><path d="${edge}Z"/></clipPath><g clip-path="url(#c)" opacity=".9"><path d="M0 0H240V44H0Z" fill="${a}"/>${deco}</g></svg>`
}

/** `alt` es el otro dibujo del mismo personaje; `second` no se ofrece en la lista. */
export interface Sticker { name: string; svg: string; w: number; h: number; alt?: string; second?: true }
const s = (name: string, svg: string, w = 150, h = 150): Sticker => ({ name, svg, w, h })

const petal = [0, 72, 144, 216, 288]
  .map((a) => `<ellipse cx="60" cy="34" rx="15" ry="21" transform="rotate(${a} 60 60)" fill="#f277a6"/>`).join('')
const rays = Array.from({ length: 8 }, (_, i) =>
  `<path d="M60 10V23" stroke="#ff9f1c" stroke-width="8" stroke-linecap="round" transform="rotate(${i * 45} 60 60)"/>`).join('')

export const STICKERS: Record<string, Sticker> = {
  notaAmarilla: s('Nota amarilla', note('#ffe26b', '#e9c53d'), 300, 300),
  notaRosa: s('Nota rosa', note('#ffb3cb', '#ee8dac'), 300, 300),
  notaCielo: s('Nota celeste', note('#a9dcf7', '#7cc1e6'), 300, 300),
  notaMenta: s('Nota menta', note('#b5ebc9', '#86d0a2'), 300, 300),
  cintaRayas: s('Cinta de rayas', tape('#ffd9d2', '#ff8370', 'rayas'), 380, 70),
  cintaPuntos: s('Cinta de puntos', tape('#2f55d4', '#dfe7ff', 'puntos'), 380, 70),
  cintaCuadros: s('Cinta de cuadros', tape('#fff0b8', '#f7c93e', 'cuadros'), 380, 70),
  estrella: s('Estrella', cut('<path d="M60 14L73.500 43.500L105.700 47.200L81.800 69.100L88.200 100.800L60 85L31.800 100.800L38.200 69.100L14.300 47.200L46.500 43.500Z" fill="#ffc531"/><path d="M60 27L51.500 49L30 52.500" fill="none" stroke="#ffe59b" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>')),
  corazon: s('Corazón', cut('<path d="M60 101C22 74 14 56 18 40C23 20 48 16 60 37C72 16 97 20 102 40C106 56 98 74 60 101Z" fill="#ef4056"/><path d="M31 46C32 38 37 34 43 34" fill="none" stroke="#ff9aa6" stroke-width="6" stroke-linecap="round"/>')),
  listo: s('Listo', cut('<circle cx="60" cy="60" r="44" fill="#1fa971"/><path d="M39 61L54 76L82 45" fill="none" stroke="#ffffff" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>')),
  importante: s('Importante', cut('<path d="M60 14L108 100H12Z" fill="#ff7a2f"/><path d="M60 43V70M60 84V85" fill="none" stroke="#ffffff" stroke-width="10" stroke-linecap="round"/>')),
  idea: s('Idea', cut('<path d="M60 12C38 12 25 28 25 46C25 62 38 68 42 82H78C82 68 95 62 95 46C95 28 82 12 60 12Z" fill="#ffd23f"/><path d="M43 87H77V96Q77 106 60 106Q43 106 43 96Z" fill="#5b6b8c"/><path d="M50 52L56 60V78M70 52L64 60V78" fill="none" stroke="#e08e00" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>')),
  cafe: s('Café', cut('<path d="M84 52H92C108 52 108 80 88 80H82" fill="none" stroke="#2f55d4" stroke-width="8" stroke-linecap="round"/><path d="M20 44H88V74Q88 98 64 98H44Q20 98 20 74Z" fill="#2f55d4"/><path d="M20 44H88V54H20Z" fill="#5c3a26"/><path d="M42 34Q36 26 42 18M62 34Q56 26 62 18" fill="none" stroke="#9fb0cf" stroke-width="6" stroke-linecap="round"/>')),
  sol: s('Sol', cut(`${rays}<circle cx="60" cy="60" r="27" fill="#ffbf2e"/><path d="M51 57V58M69 57V58M51 67Q60 75 69 67" fill="none" stroke="#a85a00" stroke-width="4.5" stroke-linecap="round"/>`)),
  luna: s('Luna', cut('<path d="M76 18A44 44 0 1 0 102 78A36 36 0 0 1 76 18Z" fill="#6d6af0"/><circle cx="44" cy="62" r="6" fill="#8f8df7"/><circle cx="60" cy="84" r="4.500" fill="#8f8df7"/>')),
  nube: s('Nube', cut('<path d="M36 90A20 20 0 0 1 32 50A28 28 0 0 1 85 45A23 23 0 0 1 88 90Z" fill="#7cc4f0"/><path d="M51 66V67M69 66V67M55 75Q60 79 65 75" fill="none" stroke="#1d5b86" stroke-width="4.500" stroke-linecap="round"/>')),
  flor: s('Flor', cut(`${petal}<circle cx="60" cy="60" r="14" fill="#ffd23f"/>`)),
  hoja: s('Hoja', cut('<path d="M22 98C14 48 46 18 102 18C104 72 74 104 30 92Z" fill="#2ca35f"/><path d="M20 102C36 72 54 54 80 40M46 68V48M60 55H80" fill="none" stroke="#b9ecc9" stroke-width="4.500" stroke-linecap="round"/>')),
  bandera: s('Meta', cut('<path d="M30 106V16" fill="none" stroke="#5b6b8c" stroke-width="8" stroke-linecap="round"/><path d="M34 18C52 8 66 30 94 18V60C66 72 52 50 34 60Z" fill="#ef4056"/>')),
  flecha: s('Flecha', cut('<path d="M18 86C28 40 62 30 94 46M72 24L98 47L68 64" fill="none" stroke="#2f55d4" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>')),
}

Object.assign(STICKERS, PERSONAJES)

export const stickerUrl = (key: string) => 'data:image/svg+xml,' + encodeURIComponent(STICKERS[key].svg)
