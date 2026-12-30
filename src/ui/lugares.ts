// Las ilustraciones salen de `node scripts/lugares.mjs` y `node scripts/portadas.mjs` las deja ya pintadas.
const files = import.meta.glob<string>('./portadas/*.webp', { eager: true, query: '?url', import: 'default' })

/** Ancho: 200, 440 o 960 píxeles. */
export type Big = 'chica' | 'media' | 'grande'
export interface Place { name: string; region: string; art: Record<Big, string> }

const place = (id: string, name: string, region: string): [string, Place] => [id, { name, region, art: { chica: files[`./portadas/${id}-chica.webp`], media: files[`./portadas/${id}-media.webp`], grande: files[`./portadas/${id}-grande.webp`] } }]

export const PLACES: Record<string, Place> = Object.fromEntries([
  place('cocuy', 'Sierra Nevada del Cocuy', 'Boyacá'),
  place('cartagena', 'Catedral de Cartagena', 'Bolívar'),
  place('cristo', 'Cristo Rey', 'Cali'),
  place('sumapaz', 'Páramo de Sumapaz', 'Cundinamarca'),
  place('isabel', 'Nevado Santa Isabel', 'Eje Cafetero'),
  place('ruiz', 'Nevado del Ruiz', 'Caldas y Tolima'),
  place('tayrona', 'Parque Tayrona', 'Magdalena'),
  place('sanandres', 'Johnny Cay', 'San Andrés'),
  place('cocora', 'Valle de Cocora', 'Quindío'),
  place('canocristales', 'Caño Cristales', 'Meta'),
  place('guatape', 'Piedra del Peñol', 'Guatapé'),
  place('tatacoa', 'Desierto de la Tatacoa', 'Huila'),
  place('monserrate', 'Cerro de Monserrate', 'Bogotá'),
  place('villadeleyva', 'Villa de Leyva', 'Boyacá'),
  place('nuqui', 'Ballenas de Nuquí', 'Chocó'),
  place('amazonas', 'Río Amazonas', 'Amazonas'),
  place('casanare', 'Llanos Orientales', 'Casanare'),
])
