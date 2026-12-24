// Los dibujos salen de `node scripts/laminas.mjs`.
const files = import.meta.glob<string>('./laminas/*.svg', { eager: true, query: '?url', import: 'default' })

export interface Lamina { id: string; name: string; art: string }

export const LAMINAS: Lamina[] = ([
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
] as const).map(([id, name]) => ({ id, name, art: files[`./laminas/${id}.svg`] }))
