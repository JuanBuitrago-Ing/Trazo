import type { ComponentChildren } from 'preact'

export type Ave = 'guacamaya' | 'tucan' | 'colibri' | 'condor' | 'gallito' | 'corocora'

/**
 * Las aves están dibujadas una sola vez, en index.html, para que salgan desde la entrada.
 * Cada ala es una capa aparte: así aletean sin volver a dibujar nada.
 */
export const Bird = ({ n, class: c = '', flip }: { n: Ave; class?: string; flip?: boolean }) => (
  <span class={`ave ${n} ${flip ? 'izq' : ''} ${c}`} aria-hidden="true">
    <span>
      <svg class="ala" viewBox="0 0 120 100"><use href={`#ave-${n}-lejos`} /></svg>
      <svg viewBox="0 0 120 100"><use href={`#ave-${n}`} /></svg>
      <svg class="ala" viewBox="0 0 120 100"><use href={`#ave-${n}-ala`} /></svg>
    </span>
  </span>
)

const HOUR = new Date().getHours()
const MOMENT = HOUR < 5 || HOUR >= 19 ? 'noche' : HOUR < 8 ? 'amanecer' : HOUR < 17 ? 'dia' : 'tarde'
const HELLO = { noche: 'Buenas noches', amanecer: 'Buenos días', dia: HOUR < 12 ? 'Buenos días' : 'Buenas tardes', tarde: 'Buenas tardes' }[MOMENT]

const range = (n: number) => Array.from({ length: n }, (_, i) => i)

/** Palma de cera: tronco delgado con anillos y penacho. */
const Palm = ({ x, y, h, s = 1 }: { x: number; y: number; h: number; s?: number }) => (
  <g transform={`translate(${x} ${y})`}>
    <path d={`M${-2.6 * s} 0L${-1.7 * s} ${-h}H${1.7 * s}L${2.6 * s} 0Z`} fill="var(--trunk)" />
    <g transform={`translate(0 ${-h}) scale(${s})`} fill="none" stroke="var(--palm)" stroke-width="4.500" stroke-linecap="round">
      <path d="M0 2C-8-10-20-10-28 0M0 2C8-10 20-10 28 0M0 2C-6-16-16-22-25-17M0 2C6-16 16-22 25-17M0 2C-3-14-7-24-12-29M0 2C3-14 7-24 12-29M0 2C-10-2-18 5-21 14M0 2C10-2 18 5 21 14" />
    </g>
  </g>
)

/** Mata de café con sus granos. */
const Coffee = ({ x, y, s }: { x: number; y: number; s: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path d="M-17 0C-19-14-9-25 0-25S19-14 17 0Z" fill="var(--bush)" />
    <path d="M-9-7h.01M3-15h.01M9-6h.01M-3-3h.01" stroke="var(--cherry)" stroke-width="5" stroke-linecap="round" />
  </g>
)

/** Finca cafetera: teja de barro, zócalo de color y corredor con baranda. */
const Finca = () => (
  <g transform="translate(560 316)">
    <path d="M-70 0V-40H76V0Z" fill="var(--wall)" />
    <path d="M-70 0V-13H76V0Z" fill="#e0483e" />
    <path d="M-84-38L-58-70H64L90-38Z" fill="var(--roof)" />
    <path d="M-66-68L-78-40M-48-69L-56-40M-30-69L-34-40M-12-69L-13-40M6-69L8-40M24-69L30-40M42-69L52-40M58-69L74-40" stroke="rgba(60,16,10,.28)" stroke-width="2.500" />
    <path d="M-52 0V-29H-34V0ZM40 0V-29H58V0Z" fill="#1d8f5f" />
    <path d="M-20-32H-2V-16H-20ZM10-32H28V-16H10Z" fill="var(--window)" stroke="#2f55d4" stroke-width="3" />
    <path d="M-74 0V-38M80 0V-38M34 0V-38M-28 0V-38" stroke="#ffc531" stroke-width="3.500" />
  </g>
)

const Chiva = () => (
  <svg class="chiva" viewBox="-70 -72 134 74" aria-hidden="true">
    <path d="M-62-14V-52H34V-38L52-34Q58-32 58-26V-14Z" fill="#e0483e" />
    <path d="M-66-52Q-66-57-60-57H34Q40-57 40-52Z" fill="#2f55d4" />
    <path d="M-60-24H58V-19H-60Z" fill="#ffc531" /><path d="M-60-29H56V-24H-60Z" fill="#1d8f5f" />
    <path d="M-57-48H-42V-32H-57ZM-38-48H-23V-32H-38ZM-19-48H-4V-32H-19ZM0-48H15V-32H0ZM19-48H31V-32H19Z" fill="var(--glass)" />
    <path d="M-54-57V-64H-40V-57ZM-36-57V-69H-22V-57ZM-14-57V-63H4V-57Z" fill="#f5822a" /><path d="M-36-63H-22M-54-61H-40" stroke="#ffd447" stroke-width="2.500" />
    <circle cx="-13" cy="-65" r="5" fill="#7bb83a" /><circle cx="-3" cy="-66" r="5" fill="#ffd447" />
    <path d="M52-27h6v5h-6z" fill="#fff3c4" />
    <g fill="#1a2238"><circle cx="-38" cy="-12" r="11" /><circle cx="34" cy="-12" r="11" /></g><g fill="#d3dbeb"><circle cx="-38" cy="-12" r="4.500" /><circle cx="34" cy="-12" r="4.500" /></g>
  </svg>
)

/** Paisaje del eje cafetero, con la luz de la hora que sea. */
export function Hero({ children, menu }: { children: ComponentChildren; menu: boolean }) {
  return (
    <header class={`hero ${MOMENT} ${menu ? 'menu-open' : ''}`}>
      <svg class="land" viewBox="0 0 1600 420" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
        {MOMENT === 'noche' && <path d="M210 190h.01M330 120h.01M450 205h.01M610 110h.01M735 175h.01M880 90h.01M985 190h.01M1090 110h.01M1290 200h.01M1400 120h.01M1500 180h.01M90 130h.01" stroke="#fff6d8" stroke-width="5" stroke-linecap="round" />}
        <circle cx="1180" cy="178" r="74" fill="var(--sun)" opacity=".22" /><circle cx="1180" cy="178" r="46" fill="var(--sun)" />
        <path d="M0 300L150 236L280 284L430 206L540 262L690 196L800 158L868 200L960 252L1090 214L1230 270L1390 210L1500 258L1600 228V420H0Z" fill="var(--far)" />
        <path d="M800 158L742 180L760 190L778 182L796 198L816 184L838 197L856 193Z" fill="var(--snow)" />
        <path d="M0 330C130 270 270 274 400 312S660 280 800 270S1080 316 1220 288S1480 254 1600 292V420H0Z" fill="var(--mid)" />
        {[[1010, 318, 92, .8], [1068, 322, 128, .95], [1120, 326, 84, .8], [968, 320, 66, .65], [1390, 312, 104, .85], [1442, 316, 74, .7], [1500, 318, 118, .9]].map(([x, y, h, s]) => <Palm key={x} x={x} y={y} h={h} s={s} />)}
        <path d="M0 352C200 296 380 306 560 314S900 344 1080 326S1420 300 1600 334V420H0Z" fill="var(--near)" />
        <Finca />
        {range(14).map((i) => <Coffee key={i} x={690 + i * 27} y={330 + Math.sin(i / 2) * 3 + i * .4} s={.55} />)}
        {range(12).map((i) => <Coffee key={i} x={708 + i * 34} y={350 + Math.sin(i / 2) * 3} s={.75} />)}
        {range(9).map((i) => <Coffee key={i} x={90 + i * 40} y={344 + Math.sin(i) * 3} s={.7} />)}
        <path d="M0 384C260 360 520 372 800 378S1330 372 1600 362V420H0Z" fill="var(--road)" />
        <path d="M0 412H1600" stroke="var(--near)" stroke-width="20" />
      </svg>
      <svg class="cloud una" viewBox="584 130 228 48" aria-hidden="true"><path d="M640 176c4-20 32-24 44-10c10-30 54-32 66-6c18-14 44-6 44 10c20 0 36 2 46 10H590c8-8 30-6 50-4Z" /></svg>
      <svg class="cloud otra" viewBox="1286 190 194 40" aria-hidden="true"><path d="M1330 226c3-15 24-18 33-8c8-22 40-24 50-4c13-10 33-4 33 8c15 0 27 1 34 7H1292c6-6 22-4 38-3Z" /></svg>
      <Chiva />
      <Bird n="condor" class="vuela cruza uno" /><Bird n="guacamaya" class="vuela cruza dos" /><Bird n="corocora" class="vuela cruza tres" flip />
      <div class="hero-text">
        <p>{HELLO}</p>
        <h1>Trazo<svg viewBox="0 0 170 16" aria-hidden="true"><path d="M3 11C40 2 62 3 84 8S132 13 167 4" /></svg></h1>
      </div>
      {children}
      <Band />
    </header>
  )
}

/** Franja tejida, como el borde de una mochila. */
export const Band = () => (
  <svg class="band" aria-hidden="true">
    <pattern id="tejido" width="48" height="18" patternUnits="userSpaceOnUse">
      <rect width="48" height="18" fill="#1a2238" /><path d="M0 18L12 2L24 18Z" fill="#ffc531" /><path d="M6 18L12 10L18 18Z" fill="#e0483e" />
      <path d="M36 2L46 10L36 18L26 10Z" fill="#2f55d4" /><path d="M36 6L41 10L36 14L31 10Z" fill="#fff" /><path d="M20 0H28L24 5ZM-4 0H4L0 5ZM44 0H52L48 5Z" fill="#1d9f73" />
    </pattern>
    <rect width="100%" height="18" fill="url(#tejido)" />
  </svg>
)

/** Botón grande de la entrada: un ave que muestra para qué sirve. */
export const Act = ({ label, hint, ave, tone, children, onClick }: { label: string; hint: string; ave: Ave; tone: string; children?: ComponentChildren; onClick(): void }) => (
  <button type="button" class={`act ${tone}`} aria-label={label} onClick={onClick}>
    <span class="act-art"><Bird n={ave} />{children && <svg class="act-thing" viewBox="0 0 120 100" aria-hidden="true">{children}</svg>}</span>
    <span class="act-text"><b>{label}</b><small>{hint}</small></span>
  </button>
)
