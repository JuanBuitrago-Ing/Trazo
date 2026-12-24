import type { Sticker } from './stickers'

/**
 * Personajes de Colombia para animar. Miran a la derecha y no llevan borde.
 * Las aves salen del dibujo de la entrada (index.html), con las alas arriba y abajo.
 */
const AVES = { guacamaya: 'Guacamaya', colibri: 'Colibrí', tucan: 'Tucán', condor: 'Cóndor', gallito: 'Gallito de roca', corocora: 'Corocora' }

const wrap = (body: string, box = '-6 -8 132 116') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}" width="528" height="464">${body}</svg>`
const part = (id: string) => (typeof document === 'undefined' ? '' : document.getElementById(id)?.innerHTML ?? '')

const ave = (n: string, down: boolean) => {
  const wing = (id: string) => `<g${down ? ' transform="translate(0 92) scale(1 -.72)"' : ''}>${part(id)}</g>`
  return wrap(wing(`ave-${n}-lejos`) + part(`ave-${n}`) + wing(`ave-${n}-ala`))
}

const chiva = (step: boolean) => wrap(
  `<g transform="translate(0 ${step ? -1.5 : 1})"><path d="M-62-14V-52H34V-38L52-34Q58-32 58-26V-14Z" fill="#e0483e"/><path d="M-66-52Q-66-57-60-57H34Q40-57 40-52Z" fill="#2f55d4"/>` +
  '<path d="M-60-24H58V-19H-60Z" fill="#ffc531"/><path d="M-60-29H56V-24H-60Z" fill="#1d8f5f"/>' +
  '<path d="M-57-48H-42V-32H-57ZM-38-48H-23V-32H-38ZM-19-48H-4V-32H-19ZM0-48H15V-32H0ZM19-48H31V-32H19Z" fill="#cfe8fb"/>' +
  '<path d="M-54-57V-64H-40V-57ZM-36-57V-69H-22V-57ZM-14-57V-63H4V-57Z" fill="#f5822a"/><path d="M-36-63H-22M-54-61H-40" stroke="#ffd447" stroke-width="2.5"/>' +
  '<circle cx="-13" cy="-65" r="5" fill="#7bb83a"/><circle cx="-3" cy="-66" r="5" fill="#ffd447"/><path d="M52-27h6v5h-6z" fill="#fff3c4"/></g>' +
  [-38, 34].map((x) => `<g transform="translate(${x} -12) rotate(${step ? 45 : 0})"><circle r="11" fill="#1a2238"/><circle r="4.500" fill="#d3dbeb"/><path d="M0-9V9M-9 0H9" stroke="#8b97b5" stroke-width="2"/></g>`).join(''),
  '-72 -92 136 119')

const ballena = (down: boolean) => wrap(
  `<g transform="rotate(${down ? 16 : -10} 26 56)"><path d="M30 60C18 62 8 54 2 40C-2 30 4 26 12 32C16 36 18 38 20 40C22 34 22 28 28 24C36 20 38 28 36 36C34 44 34 50 40 54Z" fill="#27449c"/></g>` +
  '<path d="M24 60C34 34 62 24 88 30C108 34 118 46 116 58C112 78 82 86 56 80C40 76 30 70 24 60Z" fill="#2f55d4"/>' +
  '<path d="M52 79C70 70 96 70 115 61C110 78 82 86 56 80Z" fill="#e9f0ff"/><path d="M66 81C78 74 94 74 108 70M60 78C72 71 90 70 113 65" fill="none" stroke="#a9bbea" stroke-width="2"/>' +
  `<g transform="rotate(${down ? 26 : -8} 66 66)"><path d="M62 64C54 72 46 84 48 94C62 94 74 82 78 68Z" fill="#27449c"/></g>` +
  '<circle cx="96" cy="50" r="4" fill="#fff"/><circle cx="97" cy="50" r="2.4" fill="#1a2238"/><path d="M100 60Q107 62 113 58" fill="none" stroke="#1a2238" stroke-width="2" stroke-linecap="round"/>' +
  '<path d="M82 24C80 14 74 12 70 14M82 24C84 12 92 10 96 14" fill="none" stroke="#7cc4f0" stroke-width="4" stroke-linecap="round"/>')

const pair = (key: string, name: string, draw: (alt: boolean) => string, w: number): [string, Sticker][] => [
  [key, { name, svg: draw(false), w, h: (w * 464) / 528, alt: `${key}~` }],
  [`${key}~`, { name, svg: draw(true), w, h: (w * 464) / 528, alt: key, second: true }],
]

export const PERSONAJES: Record<string, Sticker> = Object.fromEntries([
  ...Object.entries(AVES).flatMap(([k, name]) => pair(`ave-${k}`, name, (alt) => ave(k, alt), 480)),
  ...pair('chiva', 'Chiva', chiva, 600),
  ...pair('ballena', 'Ballena', ballena, 600),
])
