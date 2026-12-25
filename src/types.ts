export type InkTool = 'pluma' | 'boligrafo' | 'lapiz' | 'pincel' | 'acuarela' | 'resaltador'
export type Tool = InkTool | 'balde' | 'goma' | 'lazo' | 'formas' | 'texto'
export type ShapeKind = 'linea' | 'flecha' | 'rect' | 'elipse' | 'triangulo'
export type TextFont = 'normal' | 'cursiva' | 'mono'

/**
 * `l` es la capa; si falta, es la primera. `rec` y `at` dicen en qué grabación
 * y en qué milisegundo se hizo.
 */
export interface InLayer {
  l?: string
  rec?: string
  at?: number
  /** Cómo se mueven sus líneas en una animación, para no perderlo al darle otro movimiento. */
  fx?: 'vivas' | 'ondear' | 'zigzag'
}

export interface Recording { id: string; name: string; ms: number; created: number }

export interface Layer {
  id: string
  name: string
  visible: boolean
  opacity: number
  /** No se puede dibujar ni borrar en ella. */
  lock?: boolean
  /** `calco`: foto para calcar. `lineas`: contorno de una lámina. */
  role?: 'calco' | 'lineas'
}

/** Trazo a mano. `p` es una lista plana: x, y, presión, x, y, presión… */
export interface Stroke extends InLayer {
  t: 'trazo'
  id: string
  tool: InkTool
  c: string
  w: number
  p: number[]
}

/** Caja definida por su centro, para que mover, girar y escalar sea directo. */
export interface Box extends InLayer {
  cx: number
  cy: number
  w: number
  h: number
  r: number
}

export interface ShapeEl extends Box {
  t: 'forma'
  id: string
  kind: ShapeKind
  c: string
  sw: number
  fill: boolean
}

export interface TextEl extends Box {
  t: 'texto'
  id: string
  text: string
  font: TextFont
  size: number
  c: string
}

/** `src` es el id de un archivo guardado, o `st:nombre` para un sticker incluido. */
export interface ImageEl extends Box {
  t: 'imagen'
  id: string
  src: string
  /** La otra versión de una foto para calcar: solo líneas, o la original. */
  alt?: string
  /** `src` es la versión de solo líneas. */
  lines?: boolean
  /** Ondulada de lado a lado: alto y largo de la ola, y en qué momento va. */
  bend?: { a: number; l: number; t: number; zig?: boolean }
  /** Es un personaje que se mueve solo. */
  reel?: Reel
}

/** `src` trae todos los dibujos en cuadrícula, de izquierda a derecha y de arriba abajo. */
export interface Reel {
  cols: number
  /** Tamaño de cada dibujo dentro de la imagen. */
  cw: number
  ch: number
  /** Centro y medidas con los que se hizo, en su hoja. */
  x: number
  y: number
  w: number
  h: number
  /**
   * Si el personaje se pasea, cada dibujo trae solo el pedazo donde está: `w` y `h` son lo que
   * mide ese pedazo y `at` dónde va (x, y, x, y…), todo en partes de 1.
   */
  spot?: { w: number; h: number; at: number[] }
  /** Lo que dura cada dibujo, en milisegundos, a velocidad normal. */
  ms: number[]
  /** Se mueve una sola vez y se queda en el último dibujo. */
  once?: boolean
  /** El cuaderno del personaje, si está guardado en Mis personajes. */
  of?: string
}

/** Mancha del balde de pintura. Cada lista es un contorno x, y…; los de adentro son huecos. */
export interface FillEl extends InLayer {
  t: 'relleno'
  id: string
  c: string
  p: number[][]
  /** Pasadas de la goma en curso. Al soltar se vuelven parte del contorno. */
  cuts?: { r: number; p: number[] }[]
}

/** Los elementos son inmutables: al cambiar uno se crea otro objeto. */
export type El = Stroke | ShapeEl | TextEl | ImageEl | FillEl

export type Template =
  | 'blanco' | 'rayado' | 'cuadros' | 'puntos' | 'cornell'
  | 'isometrico' | 'pentagrama' | 'tareas' | 'semana' | 'vinetas'
export type PaperColor = 'blanco' | 'crema' | 'azul' | 'noche'
export type PageSize = 'vertical' | 'horizontal' | 'panoramica' | 'cuadrada' | 'infinita'

export interface Page {
  id: string
  w: number
  h: number
  template: Template
  paper: PaperColor
  /** Página de un PDF que va de fondo, como id de archivo. */
  bg?: string
  /** Hoja sin bordes: `w` y `h` solo sirven cuando está vacía. */
  inf?: boolean
  /** De abajo hacia arriba. Si falta, hay una sola capa. */
  layers?: Layer[]
  /** Lo que dura este cuadro de una animación, en milisegundos. Si falta, lo dice la velocidad. */
  ms?: number
  els: El[]
}

/** Sin `kind` es un cuaderno de notas. En una animación, la primera página es el fondo y las demás, los cuadros. */
export type Kind = 'notas' | 'dibujo' | 'animacion'

export interface Notebook {
  id: string
  kind?: Kind
  /** Cuadros por segundo de una animación. */
  fps?: number
  /** Es un personaje para usar en otras animaciones. `piece` es como quedó comprimido. */
  cast?: boolean
  piece?: { src: string; reel: Reel }
  title: string
  pattern: string
  color: string
  template: Template
  paper: PaperColor
  size: PageSize
  pages: string[]
  last: number
  fav: boolean
  created: number
  updated: number
  trashed?: number
  recordings?: Recording[]
}

/** Un lado de una tarjeta: texto, o lo que se encerró en la hoja. */
export interface Side { text?: string; els?: El[] }

export interface Card {
  id: string
  q: Side
  a: Side
  /** Aciertos seguidos: dice cuánto falta para volver a verla. */
  step: number
  due: number
  created: number
}

export const PAGE_SIZES: Record<PageSize, { w: number; h: number; name: string }> = {
  vertical: { w: 1000, h: 1414, name: 'Vertical' },
  horizontal: { w: 1414, h: 1000, name: 'Horizontal' },
  panoramica: { w: 1600, h: 1000, name: 'Pantalla' },
  cuadrada: { w: 1200, h: 1200, name: 'Cuadrada' },
  infinita: { w: 1414, h: 1000, name: 'Infinita' },
}

export const INK_TOOLS: InkTool[] = ['pluma', 'boligrafo', 'lapiz', 'pincel', 'acuarela', 'resaltador']
export const isInk = (t: Tool): t is InkTool => (INK_TOOLS as Tool[]).includes(t)

export const uid = () =>
  Date.now().toString(36) + Math.random().toString(36).slice(2, 10)
