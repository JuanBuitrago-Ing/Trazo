// Los dibujos salen de `node scripts/laminas.mjs`, o de una imagen con `scripts/lamina-foto.py`.
const files = import.meta.glob<string>('./laminas/*.svg', { eager: true, query: '?url', import: 'default' })
const minis = import.meta.glob<string>('./miniaturas/*.webp', { eager: true, query: '?url', import: 'default' })

/** `mini`: la misma lámina ya pintada, para escogerla. `w` y `h` son las medidas del dibujo. `fine`: tiene muchos espacios pequeños. */
export interface Lamina { id: string; name: string; art: string; mini: string; w: number; h: number; fine: boolean }

const FINE = new Set(['guatape', 'embalse', 'cocora-real', 'cartagena', 'monserrate', 'cocora', 'chiva', 'finca', 'frailejones', 'silleta', 'amazonas', 'mandala', 'mola', 'vueltiao', 'mariposa'])
/** Las que no miden 300 x 420. */
const SIZE: Record<string, [number, number]> = { guatape: [300, 410], embalse: [300, 400], 'cocora-real': [300, 400] }

export const LAMINAS: Lamina[] = ([
  ['guatape', 'Guatapé y la Piedra del Peñol'],
  ['embalse', 'Embalse de Guatapé'],
  ['cocora-real', 'Barranquero en Cocora'],
  ['ballena', 'Ballena de Nuquí'],
  ['guacamaya', 'Guacamaya'],
  ['jaguar', 'Jaguar'],
  ['oso', 'Oso de anteojos'],
  ['tortuga', 'Tortuga marina'],
  ['titi', 'Tití cabeciblanco'],
  ['rana', 'Rana dorada'],
  ['tucan', 'Tucán'],
  ['delfin', 'Delfín rosado'],
  ['chiguiro', 'Chigüiros del Llano'],
  ['silleta', 'Silleta de flores'],
  ['carnaval', 'Marimonda de carnaval'],
  ['finca', 'Finca cafetera'],
  ['frailejones', 'Frailejones del páramo'],
  ['monserrate', 'Cerro de Monserrate'],
  ['colibri', 'Colibrí y orquídeas'],
  ['cocora', 'Valle de Cocora'],
  ['amazonas', 'Selva del Amazonas'],
  ['cartagena', 'Calle de Cartagena'],
  ['chiva', 'Chiva de fiesta'],
  ['mariposa', 'Mariposa'],
  ['vueltiao', 'Sombrero vueltiao'],
  ['mola', 'Mola guna'],
  ['mandala', 'Mandala'],
] as const).map(([id, name]) => {
  const [w, h] = SIZE[id] ?? [300, 420]
  return { id, name, w, h, art: files[`./laminas/${id}.svg`], mini: minis[`./miniaturas/${id}.webp`], fine: FINE.has(id) }
})
