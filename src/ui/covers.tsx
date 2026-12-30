import { type Big, PLACES } from './lugares'

export interface CoverColor { name: string; base: string; a: string; b: string; c: string; ink: string }

export const COVER_COLORS: Record<string, CoverColor> = {
  tinta: { name: 'Tinta', base: '#2446c0', a: '#4f74ee', b: '#ff6b57', c: '#ffd447', ink: '#ffffff' },
  coral: { name: 'Coral', base: '#f0523f', a: '#ff8a6b', b: '#ffd447', c: '#7a1f3d', ink: '#ffffff' },
  mango: { name: 'Mango', base: '#ffb81f', a: '#ffd969', b: '#e8472f', c: '#1f7a63', ink: '#3b2300' },
  selva: { name: 'Selva', base: '#0f7a5c', a: '#2fae82', b: '#ffcf3f', c: '#ff7d5c', ink: '#ffffff' },
  orquidea: { name: 'Orquídea', base: '#a4348f', a: '#d465bd', b: '#ffc2dd', c: '#ffb81f', ink: '#ffffff' },
  mar: { name: 'Mar', base: '#0c93a8', a: '#4cc3d0', b: '#fff2c9', c: '#ff7556', ink: '#ffffff' },
  noche: { name: 'Noche', base: '#1d2440', a: '#37426f', b: '#f7c948', c: '#e85d8a', ink: '#ffffff' },
  nube: { name: 'Nube', base: '#e4e9f4', a: '#c3cfe8', b: '#2f55d4', c: '#ff6b57', ink: '#1a2238' },
}

export const PATTERNS: Record<string, string> = {
  montanas: 'Montañas',
  mola: 'Mola',
  olas: 'Olas',
  terrazo: 'Terrazo',
  hojas: 'Hojas',
  rombos: 'Rombos',
  liso: 'Liso',
}

const range = (n: number) => Array.from({ length: n }, (_, i) => i)

function rand(seed: number) {
  let s = seed
  return () => ((s = (s * 16807) % 2147483647) / 2147483647)
}

function Pattern({ id, c }: { id: string; c: CoverColor }) {
  switch (id) {
    case 'montanas':
      return (
        <>
          <rect width="300" height="400" fill={c.base} />
          <circle cx="214" cy="190" r="42" fill={c.b} />
          <path d="M0 258L56 204L96 236L160 168L226 240L262 212L300 250V400H0Z" fill={c.a} />
          <path d="M0 306L70 252L128 300L196 238L300 322V400H0Z" fill={c.c} />
          <path d="M0 344C60 306 108 356 168 330S262 316 300 346V400H0Z" fill={c.base} />
          <path d="M0 376C70 346 130 392 200 366S276 366 300 374V400H0Z" fill={c.a} />
        </>
      )
    case 'mola': {
      const turns = [0, 1, 2, 3, 3, 0, 1, 2, 2, 1, 0, 3]
      return (
        <>
          <rect width="300" height="400" fill={c.base} />
          {turns.map((t, i) => (
            <g key={i} transform={`translate(${(i % 3) * 100} ${((i / 3) | 0) * 100}) rotate(${t * 90} 50 50)`}>
              <path d="M0 0H92A92 92 0 0 1 0 92Z" fill={c.a} />
              <path d="M0 0H70A70 70 0 0 1 0 70Z" fill={c.b} />
              <path d="M0 0H48A48 48 0 0 1 0 48Z" fill={c.base} />
              <path d="M0 0H26A26 26 0 0 1 0 26Z" fill={c.c} />
            </g>
          ))}
        </>
      )
    }
    case 'olas': {
      const fills = [c.a, c.base, c.b, c.base, c.a, c.c]
      return (
        <>
          <rect width="300" height="400" fill={c.base} />
          {range(12).map((i) => {
            const y = i * 36 - 10
            return (
              <path
                key={i} fill={fills[i % 6]}
                d={`M-10 ${y + 20}C30 ${y - 14} 60 ${y - 14} 95 ${y + 20}S165 ${y + 54} 200 ${y + 20}S270 ${y - 14} 310 ${y + 20}V400H-10Z`}
              />
            )
          })}
        </>
      )
    }
    case 'terrazo': {
      const r = rand(41)
      const fills = [c.a, c.b, c.c, c.a]
      return (
        <>
          <rect width="300" height="400" fill={c.base} />
          {range(70).map((i) => {
            const x = ((i % 7) + 0.2 + r() * 0.6) * 43
            const y = (((i / 7) | 0) + 0.2 + r() * 0.6) * 40
            const n = 4 + ((r() * 3) | 0)
            const s = 7 + r() * 12
            const pts = range(n).map((k) => {
              const a = (k / n) * Math.PI * 2 + r() * 0.7
              const d = s * (0.65 + r() * 0.5)
              return `${(x + Math.cos(a) * d).toFixed(1)},${(y + Math.sin(a) * d).toFixed(1)}`
            })
            return <polygon key={i} points={pts.join(' ')} fill={fills[(r() * 4) | 0]} />
          })}
        </>
      )
    }
    case 'hojas':
      return (
        <>
          <rect width="300" height="400" fill={c.base} />
          {range(5).map((k) => (
            <g key={k} transform={`translate(${[40, 262, 150, 20, 290][k]} ${[420, 430, 440, 210, 190][k]}) rotate(${[8, -14, -3, 32, -34][k]})`}>
              <path d="M0 0V-230" stroke={c.c} stroke-width="5" />
              {range(7).map((i) => (
                <g key={i} fill={[c.a, c.b, c.a, c.a, c.b][k]}>
                  <path d={`M0 ${-30 - i * 29}C${26 - i} ${-74 - i * 29} ${66 - i * 6} ${-66 - i * 29} ${78 - i * 7} ${-80 - i * 29}C${70 - i * 6} ${-36 - i * 29} ${30} ${-24 - i * 29} 0 ${-30 - i * 29}Z`} />
                  <path transform="scale(-1 1)" d={`M0 ${-30 - i * 29}C${26 - i} ${-74 - i * 29} ${66 - i * 6} ${-66 - i * 29} ${78 - i * 7} ${-80 - i * 29}C${70 - i * 6} ${-36 - i * 29} ${30} ${-24 - i * 29} 0 ${-30 - i * 29}Z`} />
                </g>
              ))}
            </g>
          ))}
        </>
      )
    case 'rombos':
      return (
        <>
          <rect width="300" height="400" fill={c.base} />
          {range(35).map((i) => {
            const x = (i % 5) * 75
            const y = ((i / 5) | 0) * 66
            return (
              <g key={i} transform={`translate(${x} ${y})`}>
                <path d="M0-33L37.500 0L0 33L-37.500 0Z" fill={i % 2 ? c.a : c.b} />
                <path d="M0-17L19 0L0 17L-19 0Z" fill={i % 2 ? c.c : c.base} />
              </g>
            )
          })}
        </>
      )
    default:
      return (
        <>
          <rect width="300" height="400" fill={c.base} />
          <rect x="252" width="16" height="400" fill={c.b} />
        </>
      )
  }
}

/** Lomo tejido, como las pintas del sombrero vueltiao, en el color del cuaderno. */
export function Spine({ c }: { c: CoverColor }) {
  return (
    <svg class="spine" viewBox="0 0 24 400" preserveAspectRatio="none" aria-hidden="true">
      <rect width="24" height="400" fill={c.base} />
      {range(17).map((i) => (
        <g key={i} transform={`translate(12 ${i * 25})`}>
          <path d="M-12-12.5L0 0L12-12.5V-6L0 6.500L-12-6Z" fill={i % 2 ? c.b : c.a} />
          <path d="M0-9L4-5L0-1L-4-5Z" fill={c.c} />
        </g>
      ))}
      <rect x="22" width="2" height="400" fill="rgba(8,14,38,.35)" />
    </svg>
  )
}

/** El tejido del lomo acostado: decora la barra del cuaderno abierto. */
export const Weave = ({ c }: { c: CoverColor }) => (
  <svg class="weave" aria-hidden="true">
    <pattern id="tejido-lomo" width="25" height="24" patternUnits="userSpaceOnUse" patternTransform="scale(.5)">
      <rect width="25" height="24" fill={c.base} />
      <path d="M0 0L12.5 12L0 24H6L19 12L6 0Z" fill={c.b} /><path d="M12.5 0L25 12L12.5 24H18.5L31 12L18.5 0ZM-12.5 0L0 12L-12.5 24H-6.5L6 12L-6.5 0Z" fill={c.a} />
      <path d="M8 12L12 8L16 12L12 16Z" fill={c.c} />
    </pattern>
    <rect width="100%" height="12" fill="url(#tejido-lomo)" />
  </svg>
)

const mix = (a: string, b: string, k: number) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('')

/** Colores del editor según la portada. La barra va un poco más oscura para que las letras blancas se lean bien. */
export function coverVars(color: string) {
  const c = COVER_COLORS[color] ?? COVER_COLORS.tinta
  const light = c.ink !== '#ffffff'
  return { '--cover': light ? c.base : mix(c.base, '#0a1030', 0.18), '--cover-ink': c.ink, '--cover-on': light ? 'rgba(10, 16, 48, .14)' : 'rgba(255, 255, 255, .22)', '--cover-tint': c.base + '2e' }
}

export function Cover({ pattern, color, title, big = 'media' }: { pattern: string; color: string; title?: string; big?: Big }) {
  const c = COVER_COLORS[color] ?? COVER_COLORS.tinta
  const place = PLACES[pattern]
  if (place) {
    return (
      <div class="cover place">
        <img src={place.art[big]} style={big === 'grande' ? { background: `url(${place.art.media}) 0 0 / cover` } : undefined} alt="" decoding="async" draggable={false} />
        <Spine c={c} />
        {title !== undefined && <div class="label"><span>{title || 'Sin título'}</span></div>}
      </div>
    )
  }
  return (
    <div class="cover">
      <svg viewBox="0 0 300 400" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <Pattern id={pattern} c={c} />
        <rect width="22" height="400" fill="rgba(8,14,38,.22)" />
        <rect x="22" width="2.500" height="400" fill="rgba(255,255,255,.28)" />
      </svg>
      {title !== undefined && (
        <div class="label">
          <span>{title || 'Sin título'}</span>
        </div>
      )}
    </div>
  )
}
