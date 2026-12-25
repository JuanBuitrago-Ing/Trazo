/** Colores para escoger de un vistazo. Cada columna es un color y cada fila, un tono. */

const hex = (n: number) => Math.round(Math.max(0, Math.min(1, n)) * 255).toString(16).padStart(2, '0')
const gamma = (c: number) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055)

/** De OKLCH, donde la misma claridad se ve igual en todos los colores. */
function rgb(l: number, c: number, h: number): number[] {
  const [a, b] = [c * Math.cos((h * Math.PI) / 180), c * Math.sin((h * Math.PI) / 180)]
  const L = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const M = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const S = (l - 0.0894841775 * a - 1.291485548 * b) ** 3
  return [
    4.0767416621 * L - 3.3077115913 * M + 0.2309699292 * S,
    -1.2684380046 * L + 2.6097574011 * M - 0.3413193965 * S,
    -0.0041960863 * L - 0.7034186147 * M + 1.707614701 * S,
  ]
}
/** El más vivo que la pantalla puede mostrar, sin pasarse de `c`. */
function tone(l: number, c: number, h: number) {
  let k = c
  while (k > 0 && rgb(l, k, h).some((v) => v < -0.001 || v > 1.001)) k -= 0.004
  return '#' + rgb(l, Math.max(0, k), h).map((v) => hex(gamma(Math.max(0, v)))).join('')
}

const HUES = [12, 28, 48, 68, 92, 122, 148, 185, 225, 262, 300, 345]
const ROWS: [number, number][] = [[0.92, 0.05], [0.86, 0.09], [0.79, 0.14], [0.72, 0.19], [0.65, 0.24], [0.57, 0.26], [0.49, 0.24], [0.41, 0.2], [0.33, 0.15], [0.25, 0.1]]

export const TONES = ROWS.flatMap(([l, c]) => HUES.map((h) => tone(l, c, h)))
export const GRAYS = ['#ffffff', '#ececec', '#d6d6d6', '#bdbdbd', '#a3a3a3', '#8a8a8a', '#707070', '#575757', '#404040', '#2b2b2b', '#171717', '#000000']
export const SKINS = ['#fbe3d0', '#f6cfb2', '#eeb993', '#e2a379', '#d08d62', '#bd7a50', '#a66741', '#8d5434', '#734329', '#5b3420', '#442719', '#2f1b12']
export const NEONS = ['#ff1f5a', '#ff4d1c', '#ff8a00', '#ffc800', '#f2f200', '#a6ff00', '#2bff4b', '#00ffc2', '#00d9ff', '#2979ff', '#9a3cff', '#ff2ee0']
