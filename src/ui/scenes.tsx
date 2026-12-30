import type { ComponentChildren } from 'preact'
import { Icon } from './icons'
import { PLACES } from './lugares'
import { stickerUrl } from '../lib/stickers'
import { boil } from '../lib/warp'
import { NEONS, SKINS, TONES as SHADES } from './palette'
import { Instrument } from './tools'
import type { Tool } from '../types'

/** Dibujos animados de la guía. Sin animación (o si la persona la apagó) se ve el estado final. */
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
const DUR = 4.2

/** Anima un atributo en bucle: `v` son los valores y `t` sus momentos, de 0 a 1. */
const A = ({ a, v, t, jump }: { a: string; v: (string | number)[]; t: number[]; jump?: boolean }) =>
  calm ? null : <animate calcMode={jump ? 'discrete' : 'linear'} attributeName={a} values={v.join(';')} keyTimes={t.join(';')} dur={`${DUR}s`} repeatCount="indefinite" />
const Move = ({ k = 'translate', v, t }: { k?: 'translate' | 'rotate' | 'scale'; v: string[]; t: number[] }) =>
  calm ? null : (
    <animateTransform
      attributeName="transform" type={k} values={v.join(';')} keyTimes={t.join(';')} dur={`${DUR}s`} repeatCount="indefinite"
      calcMode="spline" keySplines={t.slice(1).map(() => '.45 .05 .25 1').join(';')}
    />
  )

/** Aparece en `from` y se queda hasta que el bucle empieza otra vez. */
const Show = ({ from, to = 0.96, children }: { from: number; to?: number; children: ComponentChildren }) => (
  <g>{children}<A a="opacity" v={[0, 0, 1, 1, 0]} t={[0, from, Math.min(from + 0.05, to), to, 1]} /></g>
)

/** Trazo que se dibuja entre dos momentos, con la herramienta que lo va haciendo. */
const Draw = ({ d, c = '#2446c0', w = 4, from = 0.05, to = 0.6, tool }: { d: string; c?: string; w?: number; from?: number; to?: number; tool?: Tool }) => (
  <>
    <path d={d} fill="none" stroke={c} stroke-width={w} stroke-linecap="round" stroke-linejoin="round" pathLength={1} stroke-dasharray="1.01 2">
      <A a="stroke-dashoffset" v={[1.02, 1.02, 0, 0]} t={[0, from, to, 1]} />
      <A a="opacity" v={[1, 1, 0]} t={[0, 0.96, 1]} />
    </path>
    {tool && !calm && (
      <g>
        <g transform="rotate(28)"><svg x="-15" y="-2" width="30" height="66" viewBox="0 0 44 96" overflow="visible"><Instrument tool={tool} color={c} /></svg></g>
        <animateMotion {...{ path: d }} dur={`${DUR}s`} repeatCount="indefinite" calcMode="linear" keyPoints="0;0;1;1" keyTimes={`0;${from};${to};1`} />
        <A a="opacity" v={[1, 1, 0, 0]} t={[0, to + 0.12, to + 0.17, 1]} />
      </g>
    )}
  </>
)

const Page = ({ x = 74, y = 14, w = 172, h = 172, children }: { x?: number; y?: number; w?: number; h?: number; children?: ComponentChildren }) => (
  <g>
    <rect x={x - 9} y={y - 5} width={w + 14} height={h + 10} rx="7" fill="#0f7a5c" />
    <path d={`M${x - 4.5} ${y}v${h}`} stroke="#ffcf3f" stroke-width="4" stroke-dasharray="4 4" />
    <rect x={x} y={y} width={w} height={h} rx="2" fill="#fff" />
    {children}
  </g>
)

/** Yema de un dedo: `at` son los puntos por los que pasa y `press` cuándo toca. */
const Finger = ({ at, t, press }: { at: string[]; t: number[]; press: [number, number] }) => (
  <g transform={`translate(${at[at.length - 1]})`}>
    <circle r="15" fill="#2f55d4" fill-opacity=".28" stroke="#2f55d4" stroke-width="2.5">
      <A a="r" v={[21, 21, 14, 14, 21, 21]} t={[0, press[0] - 0.05, press[0], press[1], press[1] + 0.05, 1]} />
      <A a="opacity" v={[0, 0, 1, 1, 0, 0]} t={[0, press[0] - 0.07, press[0], press[1], press[1] + 0.07, 1]} />
    </circle>
    <Move v={at} t={t} />
  </g>
)

const Ico = ({ n, x, y, s = 24, c = '#1a2238' }: { n: string; x: number; y: number; s?: number; c?: string }) => (
  <svg x={x} y={y} width={s} height={s} viewBox="0 0 24 24" style={{ color: c }}><Icon n={n} /></svg>
)
const Chip = ({ n, x, y, on }: { n: string; x: number; y: number; on?: boolean }) => (
  <g><rect x={x} y={y} width="36" height="36" rx="11" fill={on ? '#2f55d4' : '#fff'} stroke="#d3dbeb" /><Ico n={n} x={x + 7} y={y + 7} s={22} c={on ? '#fff' : '#1a2238'} /></g>
)
const Card = ({ x, y, t, c = '#1a2238' }: { x: number; y: number; t: string; c?: string }) => (
  <g transform={`translate(${x} ${y})`}><rect width="118" height="74" rx="9" fill="#fff" stroke="#d3dbeb" stroke-width="1.5" /><path d="M0 17H118" stroke="#f2a5a2" stroke-width="1.5" /><text x="59" y="52" text-anchor="middle" class="hand" font-size="17" fill={c}>{t}</text></g>
)
const Tag = ({ x, y, t, c }: { x: number; y: number; t: string; c: string }) => (
  <g transform={`translate(${x} ${y})`}><rect width="54" height="26" rx="8" fill={c} /><text x="27" y="18" text-anchor="middle" font-size="14" font-weight="700" fill="#fff">{t}</text></g>
)

const WORD = 'M96 92c8-26 18-34 20-22s-16 34-8 36 16-20 24-20-4 20 6 20 10-22 20-22-6 22 6 22 14-20 24-18 2 18 14 16 14-10 22-16'
const LINES = 'M92 44H214M92 60H196M92 76H222'
const PETAL = 'M0 0C-20-14-18-42 0-50C18-42 20-14 0 0Z'
const TONES = ['#e8372e', '#ffc531', '#2f55d4', '#ee6fa5', '#f5822a', '#1d9f73']
const HILLS = 'M84 150L122 92L144 118L172 74L232 150Z'

const Flower = ({ paint }: { paint?: (i: number) => ComponentChildren }) => (
  <g transform="translate(160 96)">
    {TONES.map((c, i) => (
      <path key={i} d={PETAL} transform={`rotate(${i * 60})`} fill={paint ? c : 'none'} stroke="#1a2238" stroke-width="2.5">{paint?.(i)}</path>
    ))}
    <circle r="11" fill="#fff" stroke="#1a2238" stroke-width="2.5" />
  </g>
)

/** Un personaje en dos dibujos, que se turnan como si aleteara. */
const Bug = ({ n }: { n: string }) => (
  <g>
    <image href={stickerUrl(n)} x="-46" y="-40" width="92" height="81" />
    {!calm && <image href={stickerUrl(`${n}~`)} x="-46" y="-40" width="92" height="81" opacity="0"><animate attributeName="opacity" values="0;1;0" keyTimes="0;.5;1" calcMode="discrete" dur=".36s" repeatCount="indefinite" /></image>}
  </g>
)

export const SCENES = {
  secciones: () => (
    <>
      <rect x="38" y="16" width="244" height="46" rx="16" fill="#fff" />
      <g><rect x="43" y="21" width="115" height="36" rx="12" fill="#2f55d4"><A a="fill" v={['#2f55d4', '#2f55d4', '#cc3a30', '#cc3a30', '#2f55d4']} t={[0, 0.4, 0.48, 0.92, 1]} /></rect><Move v={['0 0', '0 0', '119 0', '119 0', '0 0']} t={[0, 0.4, 0.48, 0.92, 1]} /></g>
      <text x="100" y="45" text-anchor="middle" font-size="16" font-weight="700" fill="#fff">Notas<A a="fill" v={['#ffffff', '#ffffff', '#56607a', '#56607a', '#ffffff']} t={[0, 0.4, 0.48, 0.92, 1]} /></text>
      <text x="219" y="45" text-anchor="middle" font-size="16" font-weight="700" fill="#56607a">Dibujo<A a="fill" v={['#56607a', '#56607a', '#ffffff', '#ffffff', '#56607a']} t={[0, 0.4, 0.48, 0.92, 1]} /></text>
      <g>{['guatape', 'cocora', 'nuqui'].map((p, i) => <g key={p} transform={`translate(${50 + i * 80} 80)`}><image href={PLACES[p].art.chica} width="62" height="83" preserveAspectRatio="xMidYMid slice" /><rect width="6" height="83" fill={TONES[i * 2]} /><path d="M3 0V83" stroke="#fff" stroke-width="2.500" stroke-dasharray="4 4" /></g>)}<A a="opacity" v={[1, 1, 0, 0, 1]} t={[0, 0.4, 0.48, 0.92, 1]} /></g>
      <g opacity="0">{TONES.slice(0, 3).map((c, i) => <g key={c} transform={`translate(${50 + i * 80} 80)`}><rect width="62" height="83" rx="4" fill={c} /><rect x="11" y="12" width="44" height="46" fill="#fff" />{i === 0 ? <g transform="translate(33 35) scale(.38)">{TONES.map((d, k) => <path key={d} d={PETAL} transform={`rotate(${k * 60})`} fill={d} />)}</g> : i === 1 ? <path d="M15 52L27 30L35 40L44 24L52 52Z" fill="#1d9f73" /> : <image href={stickerUrl('ave-guacamaya')} x="11" y="16" width="44" height="39" />}</g>)}<A a="opacity" v={[0, 0, 1, 1, 0]} t={[0, 0.4, 0.48, 0.92, 1]} /></g>
      <Finger at={['219 46', '219 46']} t={[0, 1]} press={[0.36, 0.42]} />
    </>
  ),
  cuadros: () => (
    <>
      <Page x={84} y={12} w={152} h={112}>{[0, 1, 2, 3].map((i) => (
        <g key={i} opacity={i ? 0 : 1}><circle cx={110 + i * 33} cy={[96, 52, 52, 96][i]} r="14" fill="#e8372e" /><A a="opacity" v={[0, 1, 2, 3, 4].map((k) => [1, 0.22, 0, 0][(k - i + 4) % 4])} t={[0, 0.25, 0.5, 0.75, 1]} jump /></g>
      ))}</Page>
      {[0, 1, 2, 3].map((i) => <g key={i} transform={`translate(${28 + i * 68} 142)`}><rect width="60" height="42" rx="6" fill="#fff" stroke="#d3dbeb" stroke-width="2" /><circle cx={12 + i * 12} cy={[31, 14, 14, 31][i]} r="6" fill="#e8372e" /><rect width="60" height="42" rx="6" fill="none" stroke="#2f55d4" stroke-width="4" opacity={i ? 0 : 1}><A a="opacity" v={[0, 1, 2, 3, 4].map((k) => (k % 4 === i ? 1 : 0))} t={[0, 0.25, 0.5, 0.75, 1]} jump /></rect></g>)}
    </>
  ),
  corregir: () => {
    const rough = 'M160 38C198 34 226 66 219 101C221 134 187 160 156 155C120 161 96 126 102 96C97 62 128 34 163 41'
    return (
      <>
        <Page x={74} y={12} w={172} h={172}>
          <g><Draw d={rough} w={5} from={0.05} to={0.5} tool="boligrafo" /><A a="opacity" v={[1, 1, 0, 0]} t={[0, 0.6, 0.64, 1]} /></g>
          <circle cx="160" cy="97" r="59" fill="none" stroke="#2446c0" stroke-width="5"><A a="opacity" v={[0, 0, 1, 1, 0]} t={[0, 0.6, 0.64, 0.96, 1]} /></circle>
          <g fill="#ffc531" stroke="#1a2238" stroke-width="1.500">{[[92, 40], [230, 42], [226, 160]].map(([x, y], i) => <path key={i} d={`M${x} ${y - 11}l3 8 8 3-8 3-3 8-3-8-8-3 8-3z`}><A a="opacity" v={[0, 0, 1, 0, 0]} t={[0, 0.62, 0.7, 0.88, 1]} /></path>)}</g>
        </Page>
        <Chip n="corregir" x={266} y={80} on />
      </>
    )
  },
  colores: () => (
    <>
      <rect x="66" y="12" width="188" height="176" rx="18" fill="#fff" />
      {SHADES.map((c, i) => <rect key={c + i} x={78 + (i % 12) * 13.67} y={26 + Math.floor(i / 12) * 12} width="14" height="12.300" fill={c} />)}
      {SKINS.map((c, i) => <rect key={c} x={78 + i * 13.67} y="154" width="14" height="10" fill={c} />)}
      {NEONS.map((c, i) => <rect key={c} x={78 + i * 13.67} y="168" width="14" height="10" fill={c} />)}
      <Finger at={['112 62', '112 62', '186 86', '186 86', '216 158', '216 158']} t={[0, 0.25, 0.4, 0.6, 0.75, 1]} press={[0.1, 0.9]} />
    </>
  ),
  lineas: () => {
    const base = [[160, 32], [178, 76], [226, 80], [189, 111], [201, 158], [160, 132], [119, 158], [131, 111], [94, 80], [142, 76]]
    const pts = base.flatMap(([x, y], i) => { const [a, b] = base[(i + 1) % 10]; return [0, 1, 2, 3, 4, 5].map((k) => [x + ((a - x) * k) / 6, y + ((b - y) * k) / 6]) })
    const d = [0, 1, 2].map((v) => { const f = boil(330, v); return 'M' + pts.map(([x, y]) => { const [dx, dy] = f(x, y); return `${(x + dx).toFixed(1)} ${(y + dy).toFixed(1)}` }).join('L') + 'Z' })
    return (
      <Page x={34} w={252}>
        <path d={d[0]} fill="#ffc531" stroke="#1a2238" stroke-width="5" stroke-linejoin="round">{!calm && <animate attributeName="d" values={d.join(';')} calcMode="discrete" dur=".6s" repeatCount="indefinite" />}</path>
        <path d="M146 92v5M174 92v5M148 110Q160 119 172 110" fill="none" stroke="#1a2238" stroke-width="5" stroke-linecap="round" />
      </Page>
    )
  },
  tiempo: () => (
    <>
      <Page x={84} y={12} w={152} h={108}>{['0,1 s', '2 s', '0,5 s'].map((s, i) => (
        <g key={s} opacity={i ? 0 : 1}><circle cx={120 + i * 40} cy={[84, 44, 84][i]} r="15" fill="#e8372e" /><A a="opacity" v={[0, 1, 2, 3].map((k) => (k % 3 === i ? 1 : 0))} t={[0, 0.12, 0.72, 1]} jump /></g>
      ))}</Page>
      {['0,1 s', '2 s', '0,5 s'].map((s, i) => (
        <g key={s} transform={`translate(${42 + i * 82} 134)`}><rect width="72" height="50" rx="7" fill="#fff" stroke="#d3dbeb" stroke-width="2" /><circle cx={16 + i * 16} cy={[37, 20, 37][i]} r="7" fill="#e8372e" /><rect x="28" y="4" width="40" height="17" rx="6" fill="#ffc531" /><text x="48" y="17" text-anchor="middle" font-size="12" font-weight="700" fill="#1a2238">{s}</text>
          <rect width="72" height="50" rx="7" fill="none" stroke="#2f55d4" stroke-width="4" opacity={i ? 0 : 1}><A a="opacity" v={[0, 1, 2, 3].map((k) => (k % 3 === i ? 1 : 0))} t={[0, 0.12, 0.72, 1]} jump /></rect></g>
      ))}
    </>
  ),
  animar: () => (
    <>
      <g transform="translate(20 38)"><rect width="122" height="124" rx="18" fill="#2f55d4" /><svg x="24" y="10" width="76" height="67" viewBox="0 0 92 81"><g transform="translate(46 40)"><Bug n="ave-corocora" /></g></svg><text x="61" y="105" text-anchor="middle" font-size="19" font-weight="700" fill="#fff">Animar</text></g>
      {['ave-colibri', 'chiva', 'ballena', 'ave-tucan'].map((n, i) => (
        <g key={n} transform={`translate(${166 + (i % 2) * 70} ${32 + Math.floor(i / 2) * 72})`}><g><rect width="62" height="62" rx="13" fill="#fff" /><rect x="1.500" y="1.500" width="59" height="59" rx="12" fill="none" stroke="#2f55d4" stroke-width="4" opacity="0">{i === 1 && <A a="opacity" v={[0, 0, 1, 1, 0]} t={[0, 0.66, 0.7, 0.94, 1]} />}</rect><image href={stickerUrl(n)} x="6" y="8" width="50" height="46" /><A a="opacity" v={[0, 0, 1, 1, 0]} t={[0, 0.26 + i * 0.05, 0.33 + i * 0.05, 0.96, 1]} /></g></g>
      ))}
      <Finger at={['82 128', '82 128', '270 68', '270 68']} t={[0, 0.26, 0.56, 1]} press={[0.16, 0.24]} />
      <circle cx="270" cy="68" r="15" fill="#2f55d4" fill-opacity=".28" stroke="#2f55d4" stroke-width="2.5" opacity="0"><A a="opacity" v={[0, 0, 1, 1, 0, 0]} t={[0, 0.58, 0.64, 0.72, 0.78, 1]} /></circle>
    </>
  ),
  vida: () => (
    <>
      <Page x={34} y={12} w={252} h={120} />
      <g transform="translate(76 78)"><g><g transform="scale(.8)"><Bug n="chiva" /></g><Move v={['0 0', '0 0', '0 -30', '0 0', '0 -30', '0 0', '0 0']} t={[0, 0.32, 0.45, 0.58, 0.71, 0.84, 1]} /></g></g>
      <g transform="translate(160 78)"><g><path d="M0-32L9-10L33-8L15 7L21 31L0 18L-21 31L-15 7L-33-8L-9-10Z" fill="#ffc531" stroke="#1a2238" stroke-width="3" stroke-linejoin="round" /><path d="M-7-2v4M7-2v4M-6 9Q0 14 6 9" fill="none" stroke="#1a2238" stroke-width="2.500" stroke-linecap="round" /><Move k="rotate" v={['0', '0', '360', '360']} t={[0, 0.32, 0.84, 1]} /></g></g>
      <g transform="translate(242 74)"><g><path d="M0 28C-44 0-28-30-8-24Q-2-22 0-14Q2-22 8-24C28-30 44 0 0 28Z" fill="#e8372e" stroke="#1a2238" stroke-width="3" stroke-linejoin="round" /><Move k="scale" v={['1', '1', '1.250', '1', '1.250', '1', '1']} t={[0, 0.32, 0.45, 0.58, 0.71, 0.84, 1]} /></g></g>
      <g transform="translate(98 148)"><rect width="124" height="40" rx="13" fill="#7a3fa8" /><Ico n="varita" x={12} y={8} c="#fff" /><text x="44" y="26" font-size="16" font-weight="700" fill="#fff">Dar vida</text></g>
      <Finger at={['196 170', '196 170']} t={[0, 1]} press={[0.18, 0.26]} />
    </>
  ),
  candado: () => (
    <>
      <Page x={70} y={48} w={180} h={138}><Draw d="M92 96c10-28 22-36 24-24s-18 38-8 40 18-22 26-22-4 22 6 22 12-24 22-24" from={0.36} to={0.8} tool="pluma" /></Page>
      <g transform="translate(142 4)"><rect width="36" height="36" rx="11" fill="#fff" stroke="#d3dbeb"><A a="fill" v={['#ffffff', '#ffffff', '#ffc531', '#ffc531', '#ffffff']} t={[0, 0.16, 0.2, 0.96, 1]} /></rect><g opacity="0"><Ico n="candadoNo" x={7} y={7} s={22} /><A a="opacity" v={[1, 1, 0, 0, 1]} t={[0, 0.16, 0.2, 0.96, 1]} /></g><g><Ico n="candado" x={7} y={7} s={22} /><A a="opacity" v={[0, 0, 1, 1, 0]} t={[0, 0.16, 0.2, 0.96, 1]} /></g></g>
      <g transform="translate(222 168)"><g><path d="M-26 34C-34 8-26-14-8-18C16-24 44-14 48 8L52 34Z" fill="#e6b48a" stroke="#1a2238" stroke-width="2.500" opacity=".92" /><Move v={['40 40', '40 40', '0 0', '0 0', '40 40']} t={[0, 0.24, 0.34, 0.9, 1]} /></g></g>
      <Finger at={['160 24', '160 24']} t={[0, 1]} press={[0.1, 0.16]} />
    </>
  ),
  comprimir: () => (
    <>
      {[0, 1, 2, 3, 4].map((i) => (
        <g key={i} transform={`translate(${22 + i * 57} 14)`}><g><rect width="49" height="38" rx="6" fill="#fff" stroke="#d3dbeb" stroke-width="2" /><image href={stickerUrl(i % 2 ? 'ave-colibri~' : 'ave-colibri')} x="9" y="5" width="31" height="28" />
          <Move v={['0 0', '0 0', `${(2 - i) * 57} 66`, `${(2 - i) * 57} 66`]} t={[0, 0.16, 0.4, 1]} /><A a="opacity" v={[1, 1, 0, 0, 1]} t={[0, 0.36, 0.42, 0.97, 1]} /></g></g>
      ))}
      <g transform="translate(160 118)"><g><rect x="-70" y="-56" width="140" height="112" rx="14" fill="#fff" stroke="#7a3fa8" stroke-width="5" /><Bug n="ave-colibri" /><A a="opacity" v={[0, 0, 1, 1, 0]} t={[0, 0.38, 0.44, 0.97, 1]} /></g></g>
      <g transform="translate(212 154)"><rect width="42" height="32" rx="11" fill="#7a3fa8" /><Ico n="personaje" x={9} y={4} c="#fff" /></g>
    </>
  ),
  personajes: () => (
    <>
      <g transform="translate(16 26)"><rect width="104" height="148" rx="16" fill="#fff" /><text x="52" y="24" text-anchor="middle" font-size="13" font-weight="700" fill="#1a2238">Mis personajes</text>
        {['ave-tucan', 'ballena'].map((n, i) => <g key={n} transform={`translate(12 ${34 + i * 56})`}><rect width="80" height="50" rx="10" fill="#eef2fb" /><g transform="translate(40 25) scale(.5)"><Bug n={n} /></g></g>)}</g>
      <Page x={146} y={26} w={158} h={148}><path d="M146 174V140L186 96L214 128L246 84L304 146V174Z" fill="#1d9f73" /></Page>
      {[['196 66', 0.7, 0.34], ['258 104', 0.5, 0.56], ['190 138', 0.42, 0.76]].map(([at, s, from]) => <g key={at} transform={`translate(${at}) scale(${s})`}><Show from={from as number}><Bug n="ave-tucan" /></Show></g>)}
      <Finger at={['68 86', '68 86', '196 66', '196 66']} t={[0, 0.16, 0.32, 1]} press={[0.12, 0.32]} />
    </>
  ),
  fondo: () => (
    <>
      <Page x={60} y={12} w={200} h={118}><path d="M60 130V98L108 52L142 88L176 40L260 108V130Z" fill="#1d9f73" /><circle cx="232" cy="38" r="13" fill="#ffc531" /></Page>
      <g transform="translate(160 74)"><g><g transform="scale(.72)"><Bug n="ave-guacamaya" /></g><Move v={['-66 8', '0 -16', '66 4', '66 4']} t={[0, 0.45, 0.94, 1]} /></g></g>
      {[0, 1, 2, 3].map((i) => <g key={i} transform={`translate(${26 + i * 69} 146)`}><rect width="61" height="42" rx="7" fill="#fff" stroke={i ? '#d3dbeb' : '#2f55d4'} stroke-width={i ? 2 : 4} />{i ? <image href={stickerUrl('ave-guacamaya')} x={-2 + i * 11} y={i === 2 ? 5 : 11} width="24" height="22" /> : <><path d="M5 25L18 12L27 20L36 8L56 25Z" fill="#1d9f73" /><text x="30" y="38" text-anchor="middle" font-size="12" font-weight="700" fill="#1a2238">Fondo</text></>}</g>)}
    </>
  ),
  pelicula: () => (
    <>
      <Page x={34} y={12} w={252} h={122} />
      <g transform="translate(160 74)"><g><Bug n="ballena" /><Move v={['-72 14', '-72 14', '-24 -14', '24 10', '72 -8', '72 -8']} t={[0, 0.16, 0.36, 0.58, 0.82, 1]} /></g></g>
      <circle cx="58" cy="168" r="21" fill="#cc3a30" /><path d="M52 157L68 168L52 179Z" fill="#fff" />
      <path d="M92 168H232" stroke="#fff" stroke-width="8" stroke-linecap="round" /><path d="M92 168H232" stroke="#cc3a30" stroke-width="8" stroke-linecap="round" pathLength={1} stroke-dasharray="1.01 2"><A a="stroke-dashoffset" v={[1.03, 1.03, 0, 0]} t={[0, 0.16, 0.82, 1]} /></path>
      <Chip n="pelicula" x={250} y={150} />
      <Finger at={['58 168', '58 168']} t={[0, 1]} press={[0.1, 0.16]} /><Finger at={['268 168', '268 168']} t={[0, 1]} press={[0.86, 0.92]} />
    </>
  ),
  camino: () => (
    <>
      <Page x={34} w={252}><path d="M70 140C100 40 150 170 190 90S240 60 256 56" fill="none" stroke="#2f55d4" stroke-width="3" stroke-dasharray="2 8" stroke-linecap="round" /></Page>
      <g transform={calm ? 'translate(190 90)' : undefined}><Bug n="ave-colibri" />{!calm && <animateMotion {...{ path: 'M70 140C100 40 150 170 190 90S240 60 256 56' }} dur={`${DUR}s`} repeatCount="indefinite" calcMode="linear" />}</g>
    </>
  ),
  escribe: () => <Page><Draw d={WORD} tool="pluma" /></Page>,
  deshacer: () => (
    <>
      <Page><path d="M96 66q30-26 60 0t60 0" fill="none" stroke="#2446c0" stroke-width="5" stroke-linecap="round" />
        <path d="M100 124l40-20 24 30 46-28" fill="none" stroke="#e8372e" stroke-width="5" stroke-linecap="round" opacity=".12"><A a="opacity" v={[1, 1, 0, 0, 1]} t={[0, 0.44, 0.5, 0.93, 1]} /></path></Page>
      <Finger at={['140 112', '140 112']} t={[0, 1]} press={[0.36, 0.44]} /><Finger at={['184 104', '184 104']} t={[0, 1]} press={[0.36, 0.44]} />
    </>
  ),
  pasar: () => (
    <>
      <Page><path d={LINES} stroke="#c9d6ee" stroke-width="4" stroke-linecap="round" />
        <g transform="translate(74 0)"><g transform="scale(.2 1)"><rect y="14" width="172" height="172" fill="#fff" stroke="#c9d6ee" /><path d="M22 92c8-26 18-34 20-22s-16 34-8 36 16-20 24-20-4 20 6 20 10-22 20-22-6 22 6 22" fill="none" stroke="#2446c0" stroke-width="4" stroke-linecap="round" />
          <Move k="scale" v={['1 1', '1 1', '.02 1', '.02 1']} t={[0, 0.25, 0.68, 1]} /></g></g></Page>
      <Finger at={['216 96', '216 96', '112 96', '112 96']} t={[0, 0.25, 0.68, 1]} press={[0.2, 0.68]} /><Finger at={['232 134', '232 134', '128 134', '128 134']} t={[0, 0.25, 0.68, 1]} press={[0.2, 0.68]} />
    </>
  ),
  acercar: () => (
    <>
      <clipPath id="g-hoja"><rect x="74" y="14" width="172" height="172" /></clipPath>
      <Page><g clip-path="url(#g-hoja)"><g transform="translate(160 100)"><g transform="scale(1.9)"><g transform="translate(-160 -96) "><Flower paint={() => null} /></g><Move k="scale" v={['.7', '.7', '1.9', '1.9', '.7']} t={[0, 0.2, 0.55, 0.85, 1]} /></g></g></g></Page>
      <Finger at={['148 88', '148 88', '104 50', '104 50']} t={[0, 0.2, 0.55, 1]} press={[0.16, 0.58]} /><Finger at={['174 112', '174 112', '218 150', '218 150']} t={[0, 0.2, 0.55, 1]} press={[0.16, 0.58]} />
    </>
  ),
  figuras: () => (
    <Page>
      <g opacity="0"><Draw d="M196 66C176 44 128 50 114 82S122 150 164 146S224 104 196 64" tool="boligrafo" to={0.45} /><A a="opacity" v={[1, 1, 0, 0]} t={[0, 0.62, 0.65, 1]} /></g>
      <circle cx="160" cy="98" r="50" fill="none" stroke="#2446c0" stroke-width="4"><A a="opacity" v={[0, 0, 1, 1, 0]} t={[0, 0.62, 0.65, 0.96, 1]} /><A a="r" v={[50, 50, 54, 50, 50]} t={[0, 0.62, 0.67, 0.74, 1]} /></circle>
    </Page>
  ),
  solo: () => (
    <>
      <Page><path d={WORD} fill="none" stroke="#2446c0" stroke-width="4" stroke-linecap="round" /></Page>
      <g opacity="0"><rect x="54" width="212" height="30" fill="#0f7a5c" /><Ico n="atras" x={60} y={5} s={20} c="#fff" /><Ico n="deshacer" x={150} y={5} s={20} c="#fff" /><Ico n="puntos" x={238} y={5} s={20} c="#fff" /><A a="opacity" v={[1, 1, 0, 0, 1]} t={[0, 0.42, 0.5, 0.94, 1]} /></g>
      <g transform="translate(0 60)"><rect x="80" y="154" width="160" height="60" rx="14" fill="#fff" stroke="#d3dbeb" />
        {TONES.slice(0, 4).map((c, i) => <circle key={c} cx={102 + i * 24} cy="177" r="8" fill={c} />)}<Ico n="abajo" x={204} y={165} />
        <Move v={['0 0', '0 0', '0 60', '0 60', '0 0']} t={[0, 0.42, 0.52, 0.94, 1]} /></g>
      <rect x="140" y="188" width="40" height="14" rx="6" fill="#fff" stroke="#d3dbeb" /><Ico n="arriba" x={153} y={188} s={14} />
      <Finger at={['216 177', '216 177']} t={[0, 1]} press={[0.34, 0.42]} />
    </>
  ),
  ajusta: () => (
    <>
      <rect x="40" y="132" width="240" height="90" rx="20" fill="#fff" stroke="#d3dbeb" />
      {(['pluma', 'lapiz', 'pincel', 'resaltador', 'goma'] as Tool[]).map((t, i) => (
        <g key={t} transform={i === 2 ? 'translate(0 -20)' : undefined}>
          <svg x={56 + i * 44} y="126" width="34" height="74" viewBox="0 0 44 96"><Instrument tool={t} color={TONES[i % 6]} /></svg>
          {i === 2 && <Move v={['0 0', '0 0', '0 -20', '0 -20', '0 0']} t={[0, 0.2, 0.28, 0.94, 1]} />}
        </g>
      ))}
      <Show from={0.52}><rect x="76" y="18" width="168" height="80" rx="16" fill="#fff" stroke="#d3dbeb" />{TONES.map((c, i) => <circle key={c} cx={98 + i * 25} cy="44" r="9" fill={c} />)}<path d="M94 76H226" stroke="#d3dbeb" stroke-width="6" stroke-linecap="round" /><path d="M94 76H160" stroke="#2f55d4" stroke-width="6" stroke-linecap="round" /><circle cx="160" cy="76" r="9" fill="#2f55d4" /></Show>
      <Finger at={['161 160', '161 160']} t={[0, 1]} press={[0.14, 0.2]} /><Finger at={['161 150', '161 150']} t={[0, 1]} press={[0.44, 0.5]} />
    </>
  ),
  lazo: () => (
    <Page>
      <path d="M96 156H224" stroke="#c9d6ee" stroke-width="4" stroke-linecap="round" />
      <g transform="translate(66 34) "><path d="M122 58l9 18 20 3-14 14 3 20-18-9-18 9 3-20-14-14 20-3z" fill="#ffc531" stroke="#1a2238" stroke-width="2.5" />
        <g stroke-dasharray="7 6"><path d="M122 46c28-2 42 20 38 42s-26 38-48 32-34-30-26-50 18-24 36-24Z" fill="rgba(47,85,212,.08)" stroke="#2f55d4" stroke-width="2.5"><A a="opacity" v={[0, 0, 1, 1, 0]} t={[0, 0.15, 0.32, 0.92, 1]} /></path></g>
        <Move v={['0 0', '0 0', '66 34', '66 34', '0 0']} t={[0, 0.48, 0.74, 0.94, 1]} /></g>
    </Page>
  ),
  enderezar: () => (
    <Page>
      <path d="M88 112H232" stroke="#f2a5a2" stroke-width="2" />
      <g transform="translate(92 110)"><g><text class="hand" font-size="30" fill="#2446c0">Bogotá</text><Move k="rotate" v={['-15', '-15', '0', '0', '-15']} t={[0, 0.4, 0.56, 0.95, 1]} /></g></g>
      <Show from={0.3} to={0.42}><Chip n="derecho" x={142} y={136} on /></Show>
    </Page>
  ),
  texto: () => (
    <Page>
      <text x="160" y="104" text-anchor="middle" class="hand" font-size="34" fill="#2446c0" opacity="0">Hola<A a="opacity" v={[1, 1, 0, 0, 1]} t={[0, 0.42, 0.52, 0.95, 1]} /></text>
      <text x="160" y="104" text-anchor="middle" font-size="38" font-weight="600" fill="#2446c0">Hola<A a="opacity" v={[0, 0, 1, 1, 0]} t={[0, 0.42, 0.52, 0.95, 1]} /></text>
      <Chip n="letra" x={142} y={136} on />
    </Page>
  ),
  audio: () => (
    <>
      <Page><Draw d="M92 44H214" w={5} from={0.05} to={0.28} /><Draw d="M92 66H196" w={5} from={0.3} to={0.5} c="#e8372e" /><Draw d="M92 88H222" w={5} from={0.52} to={0.75} /></Page>
      <rect x="88" y="120" width="144" height="46" rx="14" fill="#fff" stroke="#d3dbeb" /><circle cx="110" cy="143" r="9" fill="#e0483e" />
      {Array.from({ length: 13 }, (_, i) => { const h = 8 + ((i * 7) % 5) * 5; return <rect key={i} x={130 + i * 7} y={143 - h / 2} width="4" height={h} rx="2" fill="#2f55d4"><A a="opacity" v={[0.2, 0.2, 1, 1]} t={[0, 0.05 + i * 0.055, 0.08 + i * 0.055, 1]} /></rect> })}
    </>
  ),
  pdf: () => (
    <>
      <Page><path d="M92 44H190M92 98H222M92 116H208M92 134H222M92 152H170" stroke="#aeb8d2" stroke-width="5" stroke-linecap="round" /><path d="M92 71H210" stroke="#5b6478" stroke-width="5" stroke-linecap="round" /><Draw d="M92 71H212" c="#ffe14d99" w={18} tool="resaltador" to={0.5} /></Page>
      <Tag x={206} y={22} t="PDF" c="#e0483e" />
    </>
  ),
  fotos: () => (
    <Page>
      <g><g transform="rotate(-5 150 80)"><rect x="96" y="36" width="116" height="92" rx="4" fill="#fff" stroke="#d3dbeb" stroke-width="2" /><path d="M103 43H205V121H103Z" fill="#8fd6df" /><path d="M103 121L136 76L158 100L178 72L205 121Z" fill="#1d9f73" /><circle cx="124" cy="60" r="9" fill="#ffd447" /></g><Move v={['0 -150', '0 0', '0 0']} t={[0, 0.3, 1]} /></g>
      <Show from={0.45}><path d="M196 118l8 17 18 2-13 13 3 18-16-9-16 9 3-18-13-13 18-2z" fill="#ff7d5c" stroke="#fff" stroke-width="4" /></Show>
    </Page>
  ),
  colorear: () => <Page><Flower paint={(i) => <A a="fill" v={['#fff', '#fff', TONES[i], TONES[i], '#fff']} t={[0, 0.08 + i * 0.11, 0.1 + i * 0.11, 0.96, 1]} />} /></Page>,
  balde: () => (
    <>
      <Page><g stroke="#1a2238" stroke-width="3" stroke-linejoin="round"><path d="M112 96H204V160H112Z" fill="#ffc531"><A a="fill" v={['#fff', '#fff', '#ffc531', '#ffc531', '#fff']} t={[0, 0.3, 0.33, 0.96, 1]} /></path><path d="M100 98L158 48L216 98Z" fill="#e8372e"><A a="fill" v={['#fff', '#fff', '#e8372e', '#e8372e', '#fff']} t={[0, 0.62, 0.65, 0.96, 1]} /></path><path d="M146 160V124H170V160Z" fill="#fff" /></g></Page>
      <Finger at={['128 130', '128 130']} t={[0, 1]} press={[0.24, 0.31]} /><Finger at={['158 80', '158 80']} t={[0, 1]} press={[0.56, 0.63]} />
      <Chip n="gotero" x={258} y={18} />
    </>
  ),
  calcar: () => <Page><g opacity=".38"><rect x="84" y="40" width="148" height="110" fill="#8fd6df" /><circle cx="112" cy="66" r="13" fill="#ffc531" /><path d={HILLS} fill="#1d9f73" /></g><Draw d="M84 150L122 92L144 118L172 74L232 150" c="#1a2238" tool="lapiz" to={0.7} /></Page>,
  mandala: () => (
    <Page><g transform="translate(160 100)">{Array.from({ length: 8 }, (_, i) => <g key={i} transform={`rotate(${i * 45})`}><Draw d="M0-14C22-24 18-52 0-68C-10-54-6-40 4-34" c={TONES[i % 2 ? 2 : 0]} w={3.5} to={0.7} /></g>)}</g></Page>
  ),
  regla: () => (
    <Page><g transform="rotate(-18 160 100)"><rect x="82" y="104" width="156" height="34" rx="5" fill="#ffd967" stroke="#c99a1c" stroke-width="1.5" /><path d="M94 104v10M108 104v7M122 104v10M136 104v7M150 104v10M164 104v7M178 104v10M192 104v7M206 104v10M220 104v7" stroke="#8a6200" stroke-width="2" /><Draw d="M90 99H230" c="#2446c0" tool="lapiz" /></g></Page>
  ),
  capas: () => (
    <g>{([['#c9d6ee', 34], ['#ffc531', 0], ['#e8372e', -34]] as const).map(([c, y], i) => (
      <g key={c} transform={`translate(0 ${y})`}><path d="M160 66L262 104L160 142L58 104Z" fill="#fff" fill-opacity=".92" stroke="#aeb8d2" stroke-width="2" />
        {i === 0 ? <path d="M160 82L220 104L160 126L100 104Z" fill={c} /> : i === 1 ? <circle cx="160" cy="104" r="17" fill={c} /> : <path d="M124 104q18-18 36 0t36 0" fill="none" stroke={c} stroke-width="6" stroke-linecap="round" />}
        <Move v={['0 0', `0 ${y}`, `0 ${y}`, '0 0']} t={[0, 0.35, 0.8, 1]} /></g>
    ))}</g>
  ),
  video: () => (
    <>
      <Page h={134}><g transform="translate(0 -14)"><Draw d={HILLS} c="#1d9f73" w={5} from={0.05} to={0.5} /><Draw d="M196 56a14 14 0 1 0 .1 0" c="#f5822a" w={5} from={0.5} to={0.8} /></g></Page>
      <rect x="65" y="162" width="190" height="26" rx="13" fill="#1a2238" /><path d="M80 168l11 7-11 7z" fill="#fff" /><path d="M102 175H240" stroke="#5b6478" stroke-width="5" stroke-linecap="round" /><path d="M102 175H240" stroke="#ff6b57" stroke-width="5" stroke-linecap="round" pathLength={1} stroke-dasharray="1.01 2"><A a="stroke-dashoffset" v={[1, 0, 0]} t={[0, 0.9, 1]} /></path>
    </>
  ),
  tarjeta: () => (
    <>
      <Page x={34} w={120}><path d="M50 44H134M50 130H120M50 150H134" stroke="#c9d6ee" stroke-width="4" stroke-linecap="round" /><text x="94" y="94" text-anchor="middle" class="hand" font-size="17" fill="#2446c0">¿Capital?</text>
        <path d="M94 66c34-2 52 8 50 22s-22 24-52 23-50-10-48-24 18-19 50-21Z" fill="rgba(47,85,212,.08)" stroke="#2f55d4" stroke-width="2.5" stroke-dasharray="7 6"><A a="opacity" v={[0, 0, 1, 1, 0]} t={[0, 0.12, 0.28, 0.94, 1]} /></path></Page>
      <g transform="translate(178 62)"><g><Card x={0} y={0} t="¿Capital?" c="#2446c0" /><Move v={['-130 20', '-130 20', '0 0', '0 0', '0 0']} t={[0, 0.42, 0.62, 0.95, 1]} /><A a="opacity" v={[0, 0, 1, 1, 0]} t={[0, 0.42, 0.48, 0.95, 1]} /></g></g>
    </>
  ),
  repaso: () => (
    <>
      <g transform="translate(94 62)"><g transform="scale(1 1)"><g transform="translate(-59 -37)"><g><Card x={0} y={0} t="¿Capital?" c="#2446c0" /></g><g><Card x={0} y={0} t="Bogotá" c="#0f7a5c" /><A a="opacity" v={[0, 0, 1, 1, 0]} t={[0, 0.29, 0.291, 0.95, 1]} /></g></g><Move k="scale" v={['1 1', '1 1', '.02 1', '1 1', '1 1']} t={[0, 0.2, 0.29, 0.38, 1]} /></g></g>
      {['Cali', 'Bogotá', 'Pasto'].map((t, i) => (
        <g key={t} transform={`translate(176 ${26 + i * 40})`}><rect width="116" height="32" rx="10" fill={i === 1 ? '#1d8f5f' : '#fff'} stroke="#d3dbeb">{i === 1 && <A a="fill" v={['#ffffff', '#ffffff', '#1d8f5f', '#1d8f5f', '#ffffff']} t={[0, 0.6, 0.64, 0.95, 1]} />}</rect><text x="14" y="22" font-size="15" font-weight="600" fill={i === 1 ? '#fff' : '#1a2238'}>{t}{i === 1 && <A a="fill" v={['#1a2238', '#1a2238', '#ffffff', '#ffffff', '#1a2238']} t={[0, 0.6, 0.64, 0.95, 1]} />}</text></g>
      ))}
      <text x="94" y="136" text-anchor="middle" font-size="14" font-weight="650" fill="#56607a">Repaso</text><text x="234" y="164" text-anchor="middle" font-size="14" font-weight="650" fill="#56607a">Quiz</text>
      <Finger at={['234 82', '234 82']} t={[0, 1]} press={[0.55, 0.62]} />
    </>
  ),
  portada: () => (
    <>
      {['cocora', 'nuqui', 'guatape'].map((p, i) => (
        <g key={p} transform={`translate(${28 + i * 92} 40)`}><g><image href={PLACES[p].art.chica} width="80" height="107" preserveAspectRatio="xMidYMid slice" /><rect width="80" height="107" fill="none" stroke="rgba(18,30,74,.25)" /><rect width="7" height="107" fill={TONES[i * 2]} /><path d="M3.5 0V107" stroke="#fff" stroke-width="3" stroke-dasharray="4 5" /><Move v={['0 0', '0 0', '0 -14', '0 0', '0 0']} t={[0, 0.1 + i * 0.25, 0.2 + i * 0.25, 0.3 + i * 0.25, 1]} /></g></g>
      ))}
    </>
  ),
  paginas: () => (
    <>
      {[0, 1, 2].map((i) => (
        <g key={i} transform={`translate(${36 + [2, 0, 1][i] * 88} 34)`}><rect width="74" height="98" rx="4" fill="#fff" stroke={i ? '#d3dbeb' : '#2f55d4'} stroke-width={i ? 1.5 : 3} /><path d={['M12 34q14-20 26 0t26 0', 'M14 24H60M14 38H52M14 52H60', 'M16 70L34 40l12 16 14-22'][i]} fill="none" stroke={TONES[i * 2]} stroke-width="4" stroke-linecap="round" />
          <Move v={[i, i, [2, 0, 1][i], [2, 0, 1][i], i].map((k) => `${36 + k * 88} 34`)} t={[0, 0.3, 0.6, 0.94, 1]} /></g>
      ))}
      <rect x="116" y="150" width="88" height="34" rx="11" fill="#fff" stroke="#d3dbeb" /><text x="160" y="172" text-anchor="middle" font-size="15" font-weight="700" fill="#1a2238">1 / 3</text>
    </>
  ),
  compartir: () => (
    <>
      <Page x={104} w={112} h={130} y={52}><path d="M118 84q22-26 44 0t44 0M118 124H200M118 144H180" fill="none" stroke="#2446c0" stroke-width="4" stroke-linecap="round" /></Page>
      <g><Tag x={38} y={30} t="PNG" c="#1d8f5f" /><Move v={['80 70', '80 70', '0 0', '0 0']} t={[0, 0.2, 0.45, 1]} /><A a="opacity" v={[0, 0, 1, 1, 0]} t={[0, 0.2, 0.3, 0.95, 1]} /></g>
      <g><Tag x={230} y={30} t="PDF" c="#e0483e" /><Move v={['-80 70', '-80 70', '0 0', '0 0']} t={[0, 0.35, 0.6, 1]} /><A a="opacity" v={[0, 0, 1, 1, 0]} t={[0, 0.35, 0.45, 0.95, 1]} /></g>
      <Chip n="compartir" x={142} y={6} on />
    </>
  ),
  copia: () => (
    <>
      <path d="M96 118H224V176Q224 184 216 184H104Q96 184 96 176Z" fill="#d9a15c" /><path d="M86 104H234V124H86Z" fill="#c48a45" /><Ico n="listo" x={144} y={134} s={34} c="#fff" />
      {['cocora', 'guatape', 'nuqui'].map((p, i) => (
        <g key={p} opacity={i === 1 ? 1 : 0}><g transform={`translate(${74 + i * 62} 14)`}><image href={PLACES[p].art.chica} width="48" height="64" /><rect width="48" height="64" fill="none" stroke="rgba(18,30,74,.3)" /></g><Move v={['0 0', '0 0', `${(1 - i) * 62} 78`, `${(1 - i) * 62} 78`]} t={[0, 0.1 + i * 0.2, 0.3 + i * 0.2, 1]} /><A a="opacity" v={[1, 1, 0, 0]} t={[0, 0.24 + i * 0.2, 0.3 + i * 0.2, 1]} /></g>
      ))}
    </>
  ),
}
export type SceneId = keyof typeof SCENES

export const Scene = ({ id }: { id: SceneId }) => <svg class="scene" viewBox="0 0 320 200" aria-hidden="true">{SCENES[id]()}</svg>
