// Dibuja las portadas de lugares de Colombia: `node scripts/lugares.mjs`.
// Cada escena mide 300 x 400; el título ocupa la franja de abajo (y > 300).
import { mkdirSync, writeFileSync } from 'node:fs'
import { optimize } from 'svgo'
import { birds, circ, cloud, f, foliage, frailejon, frond, g, glow, grad, grass, hill, lens, line, mist, mountain, palm, path, poly, range, rect, ripples, rnd, rough, smooth, stroke, symbol, use } from './trazos.mjs'

const sky = (stops) => `<defs>${grad('cielo', stops)}</defs>` + rect(0, 0, 300, 400, 'url(#cielo)')
const PARAMO = { trunk: '#4a3528', skirt: ['#6b4a30', '#86603c', '#a27a4c'], back: '#5d8a74', mid: '#92b99a', front: '#d3e4c0', flower: '#ffd23f', heart: '#c9761b' }

function cocuy() {
  const r = rnd(5)
  return [
    sky([[0, '#16336f'], [0.32, '#4f74b8'], [0.52, '#f3b7a4'], [0.62, '#ffdcb8']]),
    range(26).map(() => circ(24 + r() * 270, r() * 75, 0.5 + r() * 0.8, '#fff', 'opacity=".8"')),
    mountain({ id: 'm1', seed: 11, ridge: [[-10, 172], [30, 138, true], [62, 160], [98, 122, true], [140, 158], [262, 150], [286, 128, true], [310, 146]], base: 260, rock: '#5b6da6', rockLit: '#7788bd', snow: '#f7d9d6', shade: '#2d4489', shadeOpacity: 0.45, snowline: 178, amp: 16 }),
    // Pan de Azúcar: domo de hielo a la izquierda del Púlpito.
    mountain({ id: 'm2', seed: 23, ridge: [[-10, 236], [40, 178], [86, 118], [118, 99, true], [150, 122], [186, 170], [240, 190], [310, 214]], base: 300, rock: '#2c3c6d', rockLit: '#435890', snow: '#fff6ee', shade: '#6f8fd0', shadeOpacity: 0.55, snowline: 236, amp: 7, ribs: 12, drip: 18 }),
    stroke('M96 128C84 150 74 160 58 186M112 118C108 146 98 168 90 200M150 196C176 200 206 206 232 214M130 218C160 216 196 224 226 232', '#b9cbee', 1.6),
    // Púlpito del Diablo.
    poly([[184, 196], [183, 128], [188, 112], [199, 107], [214, 109], [229, 104], [240, 112], [243, 136], [246, 206], [214, 212]], '#1b2347'),
    poly([[184, 196], [183, 128], [188, 112], [199, 107], [203, 128], [200, 160], [204, 208]], '#e98f73'),
    poly([[199, 107], [214, 109], [217, 140], [213, 170], [216, 211], [204, 208], [200, 160], [203, 128]], '#a9535c'),
    poly([[188, 112], [199, 107], [214, 109], [229, 104], [240, 112], [228, 113], [214, 116], [200, 113]], '#fff6ee'),
    stroke('M190 130L192 158L189 186M208 124L207 150M222 122L225 150L222 176L226 200M235 126L236 160L239 190M210 176L209 200', '#0f1633', 1.3, 'opacity=".55"'),
    poly([[172, 200], [186, 190], [204, 203], [222, 198], [250, 203], [262, 212], [214, 222]], '#dfe8fb'),
    mountain({ id: 'm3', seed: 31, ridge: [[-10, 214], [30, 226, true], [70, 244], [120, 252], [190, 250], [240, 232, true], [276, 208, true], [310, 196]], base: 330, rock: '#1f2a52', rockLit: '#36477c', shade: '#0d1430', shadeOpacity: 0.5, snowline: 250, amp: 14, ribs: 20 }),
    // Laguna Grande de la Sierra.
    path('M-4 276C50 262 120 268 176 264S270 268 304 274V400H-4Z', '#1c7f92'),
    path('M60 273C104 268 160 272 214 268C196 284 176 296 148 312C124 298 88 288 60 273Z', '#8fd0cf', 'opacity=".55"'),
    path('M-4 282C70 276 150 284 304 280V400H-4Z', '#12607a', 'opacity=".5"'),
    ripples(22, 26, 296, 278, 400, '#a8e3dc', 8, 1.5),
    path('M-4 330C24 312 50 318 74 336S104 372 126 400H-4Z', '#26371f'), path('M304 306C270 306 252 326 236 350S214 384 204 400H304Z', '#26371f'),
    grass(26, 20, 86, 336, 392, 15, '#b98b3f', 4), grass(24, 236, 300, 326, 392, 15, '#b98b3f', 9),
    `<defs>${frailejon('fr', PARAMO, 3, 50)}${frailejon('fr2', PARAMO, 8, 34, 3)}</defs>`,
    use('fr2', 74, 344, 0.42), use('fr', 46, 342, 0.7), use('fr', 272, 324, 0.8), use('fr2', 240, 350, 0.55),
  ]
}

function cartagena() {
  const wall = '#f0a13c', wallD = '#cf7327', trim = '#fff0cf', trimD = '#e9c48c', dark = '#5b2140'
  const arch = (x, y, w, h, fill = dark) => path(`M${f(x)} ${f(y + h)}V${f(y + w / 2)}A${f(w / 2)} ${f(w / 2)} 0 0 1 ${f(x + w)} ${f(y + w / 2)}V${f(y + h)}Z`, fill)
  const cornice = (cx, y, w, h = 4) => rect(cx - w / 2, y, w, h, trim) + rect(cx, y, w / 2, h, trimD) + rect(cx - w / 2 + 2, y + h, w - 4, 1.6, '#a9501f', 'opacity=".55"')
  const c = 158
  const vine = (x, y, w, h, seed) => {
    const r = rnd(seed)
    const dots = (n, fills) => range(n).map(() => circ(x + r() * w, y + (r() ** 1.6) * h, 1.8 + r() * 2.6, fills[(r() * fills.length) | 0]))
    return [dots(16, ['#23694d', '#358a5c']), dots(38, ['#e0218a', '#f04fa6', '#b5126c', '#ff86c2'])]
  }
  const balcony = (x, y, w) => [
    rect(x, y - 27, w, 3, '#6b2f1c'), poly([[x - 4, y - 27], [x + 4, y - 34], [x + w - 4, y - 34], [x + w + 4, y - 27]], '#b8492b'),
    range(3).map((i) => rect(x + 1 + (i * (w - 4)) / 2, y - 25, 2, 25, '#6b2f1c')),
    rect(x - 2, y - 11, w + 4, 2.4, '#7d3a22'), stroke(range(Math.round(w / 4) + 1).map((i) => `M${f(x + i * (w / Math.round(w / 4)))} ${y - 10}v10`).join(''), '#7d3a22', 1.3), rect(x - 3, y, w + 6, 3.4, '#5a2615'),
  ]
  const door = (x, y, w, h, col) => [rect(x - 2, y - 2, w + 4, h + 2, '#fff3dc'), rect(x, y, w, h, col), rect(x + w / 2 - 0.5, y, 1, h, 'rgba(0,0,0,.35)'), stroke(range(3).map((i) => `M${x + 1.5} ${f(y + 5 + i * 5)}h${w - 3}`).join(''), 'rgba(0,0,0,.22)', 1)]
  const roof = (x, y, w, h) => poly([[x - 4, y], [x + 6, y - h], [x + w - 6, y - h], [x + w + 4, y]], '#c4532f') + stroke(range(Math.round(w / 6)).map((i) => `M${f(x + 5 + i * 6)} ${y - h + 1}L${f(x + i * 6.3)} ${y - 1}`).join(''), '#8f3520', 1.1)
  return [
    sky([[0, '#e2476b'], [0.3, '#ff8257'], [0.55, '#ffc063'], [0.72, '#ffe6a3']]),
    circ(c + 14, 146, 88, '#ffdf7e', 'opacity=".45"'), circ(c + 14, 146, 66, '#ffeeb0'),
    cloud(22, 92, 92, '#ffb27a', 'opacity=".75"'), cloud(214, 72, 100, '#ffa074', 'opacity=".8"'), cloud(206, 188, 110, '#fff0c0', 'opacity=".7"'), cloud(10, 176, 90, '#fff0c0', 'opacity=".6"'),
    birds([[72, 60, 8], [92, 48, 6], [58, 44, 5], [244, 112, 6], [262, 104, 4.5]], '#7a2348'),
    // Mar y murallas al fondo.
    rect(0, 224, 300, 40, '#2c8f9c'), ripples(14, 24, 296, 226, 244, '#ffe6a3', 6, 1.3, 14),
    path('M0 246H52V240H60V246H70V240H78V246H88V240H96V246H300V300H0Z', '#c98a4b'), path('M250 246V230Q250 222 258 222T266 230V246Z', '#c98a4b'), rect(256, 232, 4, 6, dark),
    // Nave de la catedral.
    poly([[58, 320], [58, 232], [84, 206], [110, 232], [132, 232], [132, 320]], '#f7d9a0'), poly([[54, 234], [84, 203], [114, 234], [110, 237], [84, 210], [58, 237]], trim),
    circ(84, 230, 6.5, trim), circ(84, 230, 4.4, dark), arch(74, 252, 20, 50, '#fff3dc'), arch(77, 256, 14, 46, '#6b2f1c'), rect(110, 232, 24, 4, trim), arch(116, 250, 9, 18),
    // Torre.
    rect(c - 27, 206, 54, 130, wall), rect(c + 8, 206, 19, 130, wallD), rect(c - 27, 206, 6, 130, trim), rect(c + 21, 206, 6, 130, trimD),
    arch(c - 9, 222, 16, 30, trim), arch(c - 6.5, 225, 11, 27), rect(c - 10, 252, 18, 2.6, trim), arch(c - 7, 268, 12, 22, trim), arch(c - 5, 270, 8, 20),
    cornice(c, 200, 64, 5),
    rect(c - 25, 150, 50, 50, wall), rect(c + 8, 150, 17, 50, wallD),
    [-25, -3, 19].map((x, i) => rect(c + x, 150, 6, 50, i === 2 ? trimD : trim)), arch(c - 16.5, 158, 11, 36, trim), arch(c + 5.5, 158, 11, 36, trimD), arch(c - 15, 160.5, 8, 33.5), arch(c + 7, 160.5, 8, 33.5),
    path(`M${c - 15} 184q4-7 8 0zM${c + 7} 184q4-7 8 0z`, '#ffcf5a'),
    stroke(`M${c - 15} 190h8M${c + 7} 190h8`, trim, 1.4), cornice(c, 144, 60, 5),
    [-26, 23].map((x) => path(`M${c + x - 2} 144l1-7l2.500-5l2.500 5l1 7z`, trim)),
    poly([[c - 20, 144], [c - 20, 116], [c + 20, 116], [c + 20, 144]], '#f7b95a'), rect(c + 8, 116, 12, 28, wallD),
    arch(c - 5, 121, 10, 21, trim), arch(c - 3.3, 123, 6.6, 19), arch(c - 16, 123, 5.5, 18), arch(c + 11, 123, 5, 18), [-20, -10, 6.5, 17].map((x) => rect(c + x, 116, 3, 28, trim, 'opacity=".9"')),
    cornice(c, 111, 46, 4.5),
    // Cúpula en gajos.
    path(`M${c - 20} 111C${c - 21} 88 ${c - 11} 74 ${c} 72C${c + 11} 74 ${c + 21} 88 ${c + 20} 111Z`, '#d8432f'),
    path(`M${c - 13} 111C${c - 13} 90 ${c - 7} 78 ${c} 72C${c - 3} 82 ${c - 5} 95 ${c - 4.5} 111ZM${c + 4.5} 111C${c + 5} 95 ${c + 3} 82 ${c} 72C${c + 7} 78 ${c + 13} 90 ${c + 13} 111Z`, trim),
    path(`M${c + 4} 73C${c + 14} 78 ${c + 21} 90 ${c + 20} 111H${c + 11}C${c + 12} 94 ${c + 10} 82 ${c + 4} 73Z`, '#7a1f3d', 'opacity=".28"'),
    rect(c - 6.5, 69, 13, 3.4, trim), rect(c - 5, 57, 10, 12, wall), arch(c - 2.3, 59.500, 4.6, 9.500), rect(c - 6, 55, 12, 2.6, trim), path(`M${c - 5} 55Q${c - 4} 47 ${c} 45Q${c + 4} 47 ${c + 5} 55Z`, '#d8432f'), stroke(`M${c} 45V33M${c - 3.500} 37h7`, dark, 1.8),
    // Casas del centro amurallado.
    rect(0, 270, 82, 130, '#2f9fb3'), rect(0, 270, 82, 4, '#fff3dc'), roof(0, 270, 82, 11), door(30, 286, 13, 30, '#fff3dc'), door(56, 286, 13, 30, '#fff3dc'), balcony(26, 316, 50),
    rect(82, 284, 66, 116, '#f6c638'), rect(82, 284, 66, 4, '#fff3dc'), roof(82, 284, 66, 11), door(94, 299, 13, 28, '#1f7a63'), door(122, 299, 13, 28, '#1f7a63'), balcony(88, 330, 54),
    rect(148, 276, 60, 124, '#e2557d'), rect(148, 276, 60, 4, '#fff3dc'), roof(148, 276, 60, 11), door(158, 292, 13, 28, '#7d2c52'), door(184, 292, 13, 28, '#7d2c52'), balcony(153, 322, 50),
    rect(208, 264, 96, 136, '#fff0d2'), rect(208, 264, 96, 4, '#e9a24a'), roof(208, 264, 96, 12), door(220, 281, 14, 32, '#2a62b8'), door(250, 281, 14, 32, '#2a62b8'), door(279, 281, 14, 32, '#2a62b8'), balcony(214, 314, 84),
    vine(22, 302, 40, 40, 3), vine(196, 268, 34, 72, 7), vine(258, 300, 42, 46, 12), vine(98, 318, 30, 26, 21),
    palm(276, 400, 262, 176, 7, 40, { trunk: '#7b4a3a', ring: '#5a2f2a', dark: '#17594b', light: '#2b8a5f', nut: '#7b4a3a' }, 5),
  ]
}

function cristo() {
  const r = rnd(17)
  const lit = '#fff8ea', half = '#e2d3dc', deep = '#a994bd'
  const lights = range(150).map(() => {
    const t = r(), y = 246 + t * 46
    return circ(24 + r() * 276, y, 0.5 + t * 1.1, ['#ffe08a', '#fff4cf', '#ffb35c'][(r() * 3) | 0])
  })
  const tower = (x, y, w, h, c) => rect(x, y, w, h, c) + range(((h / 5) | 0) * 2).map((i) => r() > 0.35 ? rect(x + 1.5 + (i % 2) * (w / 2), y + 3 + ((i / 2) | 0) * 5, 1.8, 2, '#ffe08a') : '').join('')
  return [
    `<defs>${glow('halo', [[0, '#fff3c4', 0.95], [0.45, '#ffd98a', 0.45], [1, '#ffb27a', 0]])}</defs>`,
    sky([[0, '#4b2f7f'], [0.22, '#a8447f'], [0.42, '#f47c63'], [0.58, '#ffc470']]),
    circ(158, 128, 132, 'url(#halo)'),
    range(16).map((i) => { const a = (i / 16) * Math.PI * 2 + 0.1; return poly([[158 + Math.cos(a - 0.035) * 74, 118 + Math.sin(a - 0.035) * 74], [158 + Math.cos(a - 0.05) * 230, 118 + Math.sin(a - 0.05) * 230], [158 + Math.cos(a + 0.05) * 230, 118 + Math.sin(a + 0.05) * 230], [158 + Math.cos(a + 0.035) * 74, 118 + Math.sin(a + 0.035) * 74]], '#ffd98a', 'opacity=".16"') }),
    cloud(18, 66, 86, '#d9607c', 'opacity=".7"'), cloud(226, 48, 90, '#c4527f', 'opacity=".75"'), cloud(232, 172, 90, '#ffd9a0', 'opacity=".7"'), cloud(8, 178, 84, '#ffd9a0', 'opacity=".65"'),
    // Farallones y valle con la ciudad encendida.
    path(line(rough([[-5, 214], [36, 188], [66, 206], [104, 184], [150, 212], [206, 190], [246, 206], [280, 182], [306, 196]], 12, 3, rnd(4))) + 'V400H-5Z', '#8f4a86'),
    path(line(rough([[-5, 232], [50, 214], [110, 230], [180, 216], [240, 228], [306, 212]], 8, 3, rnd(9))) + 'V400H-5Z', '#6a3a7c'),
    rect(0, 240, 300, 60, '#3b2660'), lights,
    [[36, 232, 9, 30], [48, 222, 8, 40], [60, 236, 10, 26], [82, 228, 7, 34], [232, 230, 8, 34], [244, 218, 9, 46], [257, 234, 10, 30], [274, 226, 8, 38]].map(([x, y, w, h], i) => tower(x, y, w, h, i % 2 ? '#4d3278' : '#5b3b86')),
    // Cerro de los Cristales.
    path('M0 330C46 316 92 284 126 262Q158 246 192 262C228 284 262 312 300 324V400H0Z', '#1f5a4a'),
    path('M158 252Q180 252 192 262C228 284 262 312 300 324V400H196C190 340 180 290 158 252Z', '#133f3d'),
    stroke('M150 262C120 280 196 288 170 304S96 320 128 340', '#f4c98a', 4, 'opacity=".85"'),
    foliage(-4, 112, 330, 26, '#25704c', 5, { light: '#358c5c' }), foliage(204, 306, 326, 26, '#1a5745', 8, { light: '#27704f' }),
    // Pedestal.
    poly([[134, 266], [138, 240], [178, 240], [182, 266]], '#d9c4bd'), poly([[162, 266], [161, 240], [178, 240], [182, 266]], deep), rect(133, 236, 50, 5, lit), rect(162, 236, 21, 5, half), rect(128, 264, 60, 5, '#efdcc9'),
    // Brazos y mangas.
    path('M142 104C124 100 104 97 84 92L75 88C72 86 73 84 76 84L86 86C106 88 128 86 146 84Z', lit),
    path('M174 104C192 100 212 97 232 92L241 88C244 86 243 84 240 84L230 86C210 88 188 86 170 84Z', half),
    path('M146 84C128 86 108 88 96 88C95 98 99 112 108 121C122 123 138 126 146 132Z', lit),
    path('M170 84C188 86 208 88 220 88C221 98 217 112 208 121C194 123 178 126 170 132Z', half),
    stroke('M103 92C104 102 108 112 114 118M118 91C120 102 126 114 134 122M133 90C134 104 138 116 143 126', '#cbb4c9', 1.4), stroke('M213 92C212 102 208 112 202 118M198 91C196 102 190 114 182 122M184 90C183 104 179 116 174 124', '#8d76a8', 1.4),
    // Túnica.
    path('M145 84C139 104 141 130 139 158C137 190 134 214 132 236H184C182 214 179 190 177 158C175 130 177 104 171 84C166 78 150 78 145 84Z', lit),
    path('M164 80C168 80 170 82 171 84C177 104 175 130 177 158C179 190 182 214 184 236H162C168 210 160 180 166 150C170 126 160 104 164 80Z', half),
    path('M171 84C177 104 175 130 177 158C179 190 182 214 184 236H176C176 206 170 180 172 150C173 124 170 104 171 84Z', deep, 'opacity=".7"'),
    path('M144 90C154 108 164 118 176 126L177 146C160 138 148 122 141 106Z', '#f3e4dc'), path('M144 90C154 108 164 118 176 126L176.500 131C162 123 150 110 142.500 96Z', '#c9b0c6', 'opacity=".8"'),
    stroke('M148 134C147 168 143 202 141 232M155 142C156 172 151 204 150 233M163 148C165 180 159 208 160 233M146 112C145 122 146 130 145 142', '#cbb4c9', 1.5), stroke('M170 150C172 180 170 206 173 232', '#8d76a8', 1.4),
    path('M146 236q3-5 8 0zM160 236q4-5 8 0z', half),
    // Cabeza.
    path('M145.500 90C142 82 146 76 146 66C145 53 150 46 158 46S171 53 170 66C170 76 174 82 170.500 90C167 94 163 88 158 88S149 94 145.500 90Z', '#c9a9b4'), path('M160 46C167 47 171 54 170 66C170 76 174 82 170.500 90C167 93 165 90 163 89Z', '#8d6f9e'),
    path('M151 64C151 57 154 52.500 158 52.500S165 57 165 64C165 73 162 81 158 83C154 81 151 73 151 64Z', lit), path('M158.500 52.500C162 53 165 57 165 64C165 73 162 81 158 83C160 74 159 64 158.500 52.500Z', half),
    path('M151.200 69C153 73 155.500 71.500 158 71.500S163 73 164.800 69C164.500 78 162 83 158 86.500C154 83 151.500 78 151.200 69Z', '#c9a9b4'), path('M158 71.500C160.500 71.500 163 73 164.800 69C164.500 78 162 83 158 86.500Z', '#a184ab'),
    stroke('M153.200 62.500q1.500 1 3 0M160 62.500q1.500 1 3 0M158.200 62.500V67.500M156.500 74.500h3.200', '#75578c', 0.9),
    // Guayacanes rosados y cañaduzal del Valle.
    [[52, 330, 30, 2], [262, 326, 34, 6]].map(([x, y, s, k]) => { const q = rnd(k); return [stroke(`M${x} ${y + 40}Q${x - 3} ${y + 10} ${x} ${y - 6}M${x} ${y + 8}L${x - 12} ${y - 10}M${x} ${y + 4}L${x + 13} ${y - 12}`, '#3b2338', 3.4), range(64).map(() => { const a = q() * 6.28, d = Math.sqrt(q()) * s; return circ(x + Math.cos(a) * d * 1.15, y - 18 + Math.sin(a) * d * 0.72, 2.4 + q() * 4, ['#e75a97', '#ff8dbb', '#c23a7d', '#ffb9d3'][(q() * 4) | 0]) })] }),
    foliage(-4, 330, 366, 34, '#0f3535', 12, { light: '#17484a' }), birds([[92, 142, 6], [78, 134, 4.5], [214, 146, 5]], '#5a2a66'),
  ]
}

function sumapaz() {
  const cold = { ...PARAMO, back: '#4c7f74', mid: '#8bb7a0', front: '#dcebc9' }
  return [
    `<defs>${frailejon('fr', cold, 3, 66, 6)}${frailejon('fr2', cold, 14, 42, 4)}${frailejon('far', { trunk: '#5c7a78', skirt: ['#6d8782', '#7c948c'], back: '#6d998c', mid: '#88b0a0', front: '#a5c7b2', flower: '#f2d873', heart: '#d6a94b' }, 6, 56, 3)}</defs>`,
    sky([[0, '#4f9aa3'], [0.3, '#a5d0c3'], [0.55, '#f5edcb']]),
    circ(206, 92, 60, '#fff6d6', 'opacity=".35"'), circ(206, 92, 36, '#fffbe8'),
    mist(20, 62, 180, 14, '#fff', 'opacity=".45"'), mist(150, 128, 190, 14, '#fff', 'opacity=".5"'),
    path(line(rough([[-5, 168], [40, 128], [84, 154], [128, 116], [176, 150], [226, 132], [262, 154], [306, 122]], 16, 4, rnd(3))) + 'V400H-5Z', '#8dbdb5'),
    mist(-20, 176, 230, 16, '#f6f4df', 'opacity=".7"'),
    path(line(rough([[-5, 206], [46, 176], [96, 196], [150, 170], [214, 192], [262, 164], [306, 178]], 12, 4, rnd(8))) + 'V400H-5Z', '#5f9c95'),
    mist(110, 206, 230, 14, '#f6f4df', 'opacity=".65"'),
    hill([[-5, 214], [50, 218], [110, 208], [180, 222], [250, 206], [306, 212]], '#4b8377'),
    range(15).map((i) => use('far', 30 + i * 19, 224 + ((i * 7) % 11), 0.24 + ((i * 5) % 4) * 0.03)),
    // Laguna de páramo.
    path('M60 246C100 236 200 236 250 246C262 252 236 266 160 268S44 256 60 246Z', '#d6ece2'), path('M96 248C140 242 200 244 226 249C214 258 150 260 96 248Z', '#7fbcbb'), ripples(9, 92, 236, 246, 262, '#fff', 3, 1.2, 14),
    hill([[-5, 252], [50, 258], [120, 268], [190, 268], [250, 256], [306, 248]], '#3c6b4f'),
    grass(60, 22, 300, 266, 306, 12, '#a9a552', 5), range(9).map((i) => use('far', 28 + i * 34, 280 + ((i * 13) % 17), 0.36 + ((i * 3) % 3) * 0.05)),
    hill([[-5, 300], [70, 306], [150, 320], [230, 308], [306, 296]], '#264a37'),
    grass(80, 20, 300, 318, 396, 19, '#7f8a3e', 15, 1.6), grass(46, 20, 300, 316, 396, 15, '#c9a851', 25, 1.4),
    use('fr2', 118, 322, 0.78), use('fr2', 206, 316, 0.72), use('fr', 70, 338, 1.38), use('fr', 246, 340, 1.62), use('fr2', 158, 344, 0.95),
    path(range(26).map((i) => { const q = rnd(i + 60); q(); const x = 26 + q() * 270, y = 344 + q() * 50; return range(5).map((k) => lens(x, y, (k / 5) * 6.28, 3.4, 1.4)).join('') }).join(''), '#b98be0'),
  ]
}

function isabel() {
  const teal = { ...PARAMO }
  return [
    `<defs>${frailejon('fr', teal, 9, 46, 5)}${frailejon('fr2', teal, 4, 30, 3)}</defs>`,
    sky([[0, '#1f6fc9'], [0.3, '#6fb4ec'], [0.55, '#d9f0f7']]),
    cloud(28, 72, 104, '#fff'), cloud(180, 50, 128, '#fff', 'opacity=".9"'), cloud(196, 118, 90, '#fff', 'opacity=".7"'),
    path(line(rough([[-5, 178], [40, 160], [90, 172], [220, 168], [270, 152], [306, 166]], 9, 4, rnd(6))) + 'V400H-5Z', '#7fa9cf'),
    // Los tres domos de hielo.
    mountain({ id: 'm1', seed: 41, ridge: [[-10, 208], [34, 170], [66, 134], [86, 126, true], [106, 136], [122, 144], [146, 112], [168, 102, true], [192, 114], [208, 130], [226, 120], [244, 117, true], [264, 134], [310, 184]], base: 262, rock: '#5a5470', rockLit: '#7d7488', snow: '#ffffff', shade: '#5b9bdc', shadeOpacity: 0.4, snowline: 188, amp: 5, ribs: 20, drip: 34 }),
    stroke('M66 152C76 160 82 170 78 184M140 134C146 148 142 162 150 176M160 130C158 148 166 160 162 180M228 140C232 150 226 164 232 174M112 158C118 166 116 174 120 182', '#a9cdf0', 1.7),
    path(line(rough([[-5, 226], [40, 206], [90, 222], [150, 212], [210, 226], [260, 206], [306, 218]], 10, 4, rnd(12))) + 'V400H-5Z', '#8a6d58'),
    path(line(rough([[-5, 236], [60, 224], [130, 236], [220, 230], [306, 226]], 7, 4, rnd(19))) + 'V400H-5Z', '#a88a55'),
    // Laguna del Otún.
    path('M30 246C90 236 230 236 290 248C304 262 300 288 262 296H70C26 290 18 258 30 246Z', '#1b87a8'), path('M66 248C130 242 220 242 262 250C240 262 200 270 168 284C130 270 86 262 66 248Z', '#a7e0ee', 'opacity=".75"'), ripples(20, 34, 288, 248, 298, '#e6fbff', 14, 1.4, 20),
    hill([[-5, 270], [40, 284], [90, 300], [150, 306], [210, 300], [260, 286], [306, 268]], '#c79c47'), hill([[-5, 300], [70, 316], [150, 324], [230, 314], [306, 298]], '#8f7a34'),
    grass(80, 22, 300, 296, 330, 14, '#f0cf77', 7, 1.4), grass(90, 20, 300, 326, 398, 19, '#dcb556', 17, 1.6), grass(40, 20, 300, 330, 398, 17, '#5f5a26', 27, 1.6),
    use('fr2', 92, 308, 0.7), use('fr', 54, 322, 1.08), use('fr2', 214, 310, 0.66), use('fr', 262, 318, 1.2), use('fr2', 238, 334, 0.8),
    // Cóndor.
    path('M150 74C138 66 124 66 110 70L104 67L107 72L101 71L105 75C120 78 134 82 146 84L144 91L151 88L158 91L156 84C168 82 182 78 197 75L201 71L195 72L198 67L192 70C178 66 164 66 152 74Z', '#1c2136'), path('M118 73C130 73 140 77 147 81M184 73C172 73 162 77 155 81', 'none', 'stroke="#fff" stroke-width="2"'), circ(151, 74, 2.6, '#fff'), circ(151, 71.500, 1.8, '#d9705f'),
  ]
}

function ruiz() {
  const dusk = { trunk: '#2a1830', skirt: ['#3d2038', '#57294a', '#7a3a52'], back: '#4a3f6d', mid: '#8a6a93', front: '#f0b48e', flower: '#ffd65c', heart: '#e07a2c' }
  const puff = (x, y, s, fill, seed) => { const r = rnd(seed); return range(9).map((i) => circ(x + (r() - 0.5) * s * 2, y + (r() - 0.5) * s, s * (0.4 + r() * 0.4), fill)) }
  return [
    `<defs>${frailejon('fr', dusk, 5, 52, 5)}${frailejon('fr2', dusk, 11, 32, 3)}</defs>`,
    sky([[0, '#2a1d5c'], [0.24, '#7d2f72'], [0.42, '#e2543f'], [0.58, '#ffb347']]),
    circ(66, 168, 42, '#ffe08a', 'opacity=".4"'), circ(66, 168, 28, '#fff0b8'),
    [[24, 118, 120, 7], [60, 134, 130, 5], [178, 150, 130, 6]].map(([x, y, w, h]) => mist(x, y, w, h, '#ffb27a', 'opacity=".55"')),
    // Columna de gas del cráter Arenas.
    [[186, 122, 8], [190, 108, 11], [198, 92, 14], [210, 74, 18], [228, 56, 22], [250, 40, 26], [276, 26, 30]].map(([x, y, s], i) => puff(x, y, s, '#8d3f77', i + 3)),
    [[184, 120, 7], [187, 106, 9], [194, 90, 11], [205, 71, 15], [222, 52, 18], [244, 34, 21], [270, 18, 24]].map(([x, y, s], i) => puff(x, y, s, '#e8806f', i + 13)),
    [[182, 118, 5], [184, 104, 6], [190, 87, 8], [200, 67, 10], [216, 47, 12], [238, 28, 13]].map(([x, y, s], i) => puff(x, y, s, '#ffcf9f', i + 23)),
    // Macizo ancho y aplanado.
    mountain({ id: 'm1', seed: 51, ridge: [[-10, 236], [20, 200], [56, 166], [84, 144], [112, 132, true], [142, 130], [172, 121, true], [182, 128], [202, 124, true], [232, 132], [258, 148, true], [284, 172], [310, 188]], base: 290, rock: '#4a2350', rockLit: '#7d3558', snow: '#ffd9c0', shade: '#4a2a80', shadeOpacity: 0.5, snowline: 180, amp: 7, ribs: 22, drip: 40 }),
    path('M171 123Q178 130 185 125L190 128Q180 136 170 128Z', '#3a1238'),
    stroke('M108 156C98 170 92 178 84 194M134 146C128 164 122 176 122 192M160 144C160 160 152 176 154 196M206 146C212 160 216 172 214 190M236 164C240 176 246 184 246 198', '#f2a58c', 1.6),
    // Cráter de La Olleta.
    poly(rough([[196, 262], [226, 222], [238, 212], [248, 216], [262, 210], [276, 224], [312, 256]], 5, 3, rnd(7)), '#6d2a48'), poly([[238, 212], [248, 216], [262, 210], [258, 220], [244, 222]], '#33123a'), poly([[262, 211], [276, 224], [312, 258], [270, 258], [258, 222]], '#33123a', 'opacity=".5"'),
    path(line(rough([[-5, 240], [50, 226], [100, 246], [170, 240], [230, 254], [306, 244]], 9, 4, rnd(14))) + 'V400H-5Z', '#54234f'),
    hill([[-5, 262], [60, 256], [130, 270], [210, 262], [306, 270]], '#3e1a48'), stroke('M20 300C80 284 160 300 186 284S140 268 168 256', '#e2806a', 3.4, 'opacity=".7"'),
    hill([[-5, 292], [70, 304], [150, 308], [230, 300], [306, 286]], '#2a1238'),
    grass(80, 20, 300, 300, 396, 17, '#a24a5a', 31, 1.5), grass(40, 20, 300, 306, 396, 14, '#f0a35e', 37, 1.2),
    use('fr2', 98, 306, 0.75), use('fr', 58, 326, 1.2), use('fr2', 196, 306, 0.6), use('fr', 256, 322, 1.35), use('fr2', 222, 334, 0.8),
  ]
}

function tayrona() {
  const green = { trunk: '#8a5a3a', ring: '#5f3a28', dark: '#0f6b4c', light: '#35a65a', nut: '#c98a2e' }
  const rock = (x, y, w, h, k = 0) => [
    path(`M${x} ${y}C${x - w * 0.04} ${y - h * 0.7} ${f(x + w * 0.2)} ${y - h} ${f(x + w * (0.48 + k))} ${y - h}S${f(x + w * 1.05)} ${f(y - h * 0.6)} ${x + w} ${y}Z`, '#e6c7a0'),
    path(`M${f(x + w * (0.48 + k))} ${y - h}C${f(x + w * 0.9)} ${y - h} ${f(x + w * 1.05)} ${f(y - h * 0.6)} ${x + w} ${y}H${f(x + w * 0.62)}C${f(x + w * 0.76)} ${f(y - h * 0.4)} ${f(x + w * 0.7)} ${f(y - h * 0.8)} ${f(x + w * (0.48 + k))} ${y - h}Z`, '#a57b68'),
    stroke(`M${f(x + w * 0.2)} ${f(y - h * 0.3)}Q${f(x + w * 0.24)} ${f(y - h * 0.6)} ${f(x + w * 0.4)} ${f(y - h * 0.74)}M${f(x + w * 0.46)} ${f(y - h * 0.1)}Q${f(x + w * 0.42)} ${f(y - h * 0.3)} ${f(x + w * 0.5)} ${f(y - h * 0.44)}`, '#fff0d6', 1.4),
  ]
  return [
    sky([[0, '#1f9fd0'], [0.28, '#8fdbe2'], [0.45, '#fff3cf']]),
    circ(96, 66, 40, '#fff6c9', 'opacity=".5"'), circ(96, 66, 25, '#fffbe6'),
    // Sierra Nevada de Santa Marta al fondo.
    mountain({ id: 'm1', seed: 61, ridge: [[-10, 158], [70, 124], [112, 100], [138, 82, true], [156, 96], [176, 76, true], [204, 104], [250, 120, true], [310, 140]], base: 200, rock: '#6f9fc4', rockLit: '#86b3d2', snow: '#ffffff', shade: '#3f73a8', shadeOpacity: 0.4, snowline: 106, amp: 9, drip: 14, ribs: 14 }),
    cloud(20, 134, 100, '#fff', 'opacity=".9"'), cloud(192, 142, 112, '#fff', 'opacity=".85"'),
    foliage(-4, 306, 168, 26, '#2f8f78', 3, { bottom: 230 }), path('M0 158C60 140 100 150 150 176S240 196 300 168V230H0Z', '#1f7a5c'), foliage(-4, 156, 182, 22, '#17664a', 13, { bottom: 230, light: '#23805a' }), foliage(150, 306, 188, 20, '#22794f', 23, { bottom: 230, light: '#349a5f' }),
    // Mar y bahía.
    path('M0 196H300V400H0Z', '#10a3b5'), path('M0 196H300V212C200 222 120 206 0 216Z', '#0b7c9c'), path('M0 240C80 224 190 262 300 232V400H0Z', '#46cdc4'), path('M0 268C90 250 180 288 300 256V400H0Z', '#97e8d5'),
    ripples(24, 24, 296, 200, 262, '#e2fff6', 5, 1.4, 22),
    // Mirador de Cabo San Juan.
    rock(128, 208, 46, 24), rock(160, 212, 58, 36, -0.05), rock(206, 212, 36, 20), rock(108, 214, 28, 13),
    stroke('M176 178v-15M204 178v-15M190 176v-13', '#6b3f28', 2.4), rect(172, 170, 36, 3, '#8a5a3a'), poly([[164, 164], [190, 142], [216, 164], [212, 167], [168, 167]], '#d9a441'), poly([[190, 142], [216, 164], [212, 167], [194, 167]], '#a8702c'), stroke('M172 162L189 146M181 164L190 146M200 163L191 146', '#8a5a24', 1),
    path('M100 214Q160 208 250 214Q200 220 100 214Z', '#fff', 'opacity=".85"'),
    // Playa.
    path('M0 300C70 268 190 306 300 276V400H0Z', '#fff'), path('M0 306C70 275 190 313 300 283V400H0Z', '#f7dba0'), path('M0 340C90 310 200 350 300 318V400H0Z', '#efc77e'),
    path('M196 299Q250 288 304 302L304 312Q250 306 196 303Z', '#d9ab62'), rock(226, 298, 62, 44, 0.02), rock(262, 306, 54, 30), rock(206, 300, 30, 16),
    palm(38, 372, 76, 168, 10, 62, green, 4), palm(22, 380, 40, 214, 9, 50, green, 9), palm(284, 384, 246, 206, 9, 52, green, 15),
    foliage(-40, 88, 366, 24, '#0f5a42', 33, { bottom: 404, taper: true, light: '#1b7a55' }), foliage(246, 360, 364, 24, '#0f5a42', 41, { bottom: 404, taper: true, light: '#1b7a55' }),
    birds([[206, 48, 8], [228, 40, 6], [222, 60, 5]], '#1b5f86'),
  ]
}

function sanandres() {
  const green = { trunk: '#94643e', ring: '#6b4128', dark: '#0d6a55', light: '#3bb065', nut: '#e0a03a' }
  const seas = ['#123f8f', '#0f62b0', '#0a86c4', '#12a9cc', '#36c8cf', '#74dfd2', '#b8f0da']
  return [
    sky([[0, '#3fb2ea'], [0.3, '#a9e4f2'], [0.42, '#fff6da']]),
    cloud(34, 104, 116, '#fff'), cloud(176, 74, 130, '#fff'), cloud(150, 134, 80, '#fff', 'opacity=".75"'), cloud(238, 140, 70, '#fff', 'opacity=".75"'),
    birds([[84, 48, 8], [106, 40, 6], [68, 36, 5]], '#1d6fa3'),
    // El mar de los siete colores.
    seas.map((c, i) => { const y = 158 + i * 15 + i * i * 1.6; return path(smooth([[-5, y], [70, y + (i % 2 ? 7 : -5) * (i > 0)], [160, y + (i % 2 ? -5 : 6) * (i > 0)], [230, y + (i % 2 ? 6 : -4) * (i > 0)], [306, y]]) + 'V400H-5Z', c) }),
    ripples(40, 24, 298, 164, 290, '#eafff8', 9, 1.4, 22),
    // Johnny Cay.
    path('M66 196C100 182 210 180 252 196C230 206 96 208 66 196Z', '#8ff0dc'), path('M82 193C110 183 206 182 238 193C214 200 106 201 82 193Z', '#fff1c4'), foliage(94, 228, 176, 15, '#1c7f58', 3, { bottom: 190, taper: true, light: '#35a566' }),
    [[116, 186, 108, 146, 20], [132, 184, 130, 128, 23], [150, 182, 156, 118, 25], [168, 182, 176, 132, 23], [186, 184, 196, 122, 22], [204, 186, 216, 146, 20]].map(([x, y, tx, ty, l], i) => palm(x, y, tx, ty, 3.6, l, green, i + 3)),
    // Velero y lancha raizal.
    path('M52 226Q66 232 84 226L80 234H57Z', '#d8372f'), path('M67 224V186Q84 204 85 222Z', '#fff'), path('M65 224V192Q54 208 53 222Z', '#ffd23f'),
    ripples(4, 44, 96, 234, 242, '#fff', 4, 1.5, 24),
    // Arena y bote.
    path('M0 300C80 276 200 308 300 280V400H0Z', '#fff'), path('M0 307C80 283 200 315 300 287V400H0Z', '#ffeab8'), path('M0 346C90 324 200 352 300 326V400H0Z', '#f8d48e'),
    g('transform="translate(196 282) rotate(-5)"', path('M-54-8C-30-2 26-2 58-16C54 6 42 18 28 20H-32C-44 16-52 4-54-8Z', '#e8452f'), path('M-52-1C-28 6 28 5 55-8L51 3C26 14-26 14-48 8Z', '#ffd23f'), path('M-47 8C-26 14 26 14 50 4L46 11C24 19-24 19-42 14Z', '#1f8f6a'), path('M-54-8C-30-2 26-2 58-16C40-14-20-12-54-8Z', '#7a2a24'), stroke('M-22-9L-18-4M8-11L12-5', '#ffeab8', 3)),
    palm(34, 384, 66, 150, 11, 74, green, 8), palm(292, 392, 262, 214, 9, 54, green, 19),
    // Estrella de mar y caracol.
    path(range(5).map((k) => lens(110, 334, (k / 5) * 6.28 - 1.57, 9, 4)).join(''), '#ff7d5c'), path('M236 340q8-8 14 0q-2 8-14 0z', '#ff9f9a'),
  ]
}

function cocora() {
  // Palma de cera: tronco claro y anillado, copa compacta.
  const wax = (id, h, seed, c) => {
    const r = rnd(seed)
    const list = (arr) => arr.map(([a, l, d]) => frond(0, -h, a, 25 * l * (0.94 + r() * 0.12), 25 * d, 0.27, 9)).join('')
    return symbol(id, path(`M-2.600 0L-1.700 ${-h}H1.700L2.600 0Z`, c.trunk), path(`M.4 0V${-h}H1.700L2.600 0Z`, c.side), stroke(range(Math.round(h / 8)).map((i) => `M${f(-2.4)} ${f(-i * 8)}H2.4`).join(''), c.ring, 0.8),
      path(list([[-3.3, 0.85, 0.85], [0.16, 0.85, 0.85], [-2.75, 1, 1], [-0.4, 1, 1], [-3.7, 0.7, 0.6], [0.56, 0.7, 0.6]]), c.dark), circ(0, -h, 3.4, c.dark),
      path(list([[-2.45, 1, 0.75], [-0.7, 1, 0.75], [-2.05, 1, 0.42], [-1.1, 1, 0.42], [-1.57, 1.02, 0.1], [-3.05, 0.8, 0.62], [-0.1, 0.8, 0.62]]), c.light))
  }
  const near = { trunk: '#f1ead2', side: '#c2b594', ring: '#7d6f58', dark: '#125240', light: '#3d8a4e' }
  const far = { trunk: '#dfe8c8', side: '#b9cba6', ring: '#a3b996', dark: '#4f9270', light: '#74ae7c' }
  return [
    `<defs>${wax('p1', 210, 3, near)}${wax('p2', 150, 7, near)}${wax('pf', 96, 5, far)}</defs>`,
    sky([[0, '#f3b63f'], [0.25, '#ffd980'], [0.5, '#fff6d8']]),
    circ(196, 108, 62, '#fff3bf', 'opacity=".55"'), circ(196, 108, 40, '#fffbe6'),
    path(line(rough([[-5, 150], [46, 104], [86, 138], [130, 96], [176, 146], [236, 100], [270, 130], [306, 108]], 13, 4, rnd(5))) + 'V400H-5Z', '#a9cdb0'),
    mist(-30, 164, 240, 17, '#fffbe6', 'opacity=".85"'), mist(130, 150, 220, 15, '#fffbe6', 'opacity=".8"'),
    hill([[-5, 172], [40, 156], [100, 178], [160, 164], [220, 184], [270, 160], [306, 168]], '#7fb884'),
    [[36, 168, 0.62], [62, 170, 0.75], [92, 180, 0.6], [142, 172, 0.7], [166, 170, 0.85], [212, 186, 0.7], [240, 178, 0.6], [276, 168, 0.72]].map(([x, y, s]) => use('pf', x, y, s)),
    mist(-10, 204, 210, 13, '#fffbe6', 'opacity=".75"'), mist(120, 214, 220, 12, '#fffbe6', 'opacity=".6"'),
    hill([[-5, 214], [60, 196], [130, 224], [200, 210], [260, 226], [306, 204]], '#4f9f5d'),
    path('M60 196C90 200 110 216 130 224S180 214 200 210C180 230 150 250 96 262C80 240 74 220 60 196Z', '#6cb865'),
    [[50, 202, 0.95], [112, 222, 0.8], [188, 214, 0.95], [284, 214, 1]].map(([x, y, s]) => use('pf', x, y, s)),
    // Finca cafetera.
    rect(138, 226, 34, 16, '#fff8e8'), rect(138, 236, 34, 6, '#d8372f'), poly([[133, 227], [141, 215], [169, 215], [177, 227]], '#b8482c'), rect(143, 230, 5, 12, '#1f6fb0'), rect(153, 230, 5, 6, '#1f6fb0'), rect(163, 230, 5, 6, '#1f6fb0'),
    hill([[-5, 252], [60, 236], [130, 246], [210, 262], [306, 234]], '#2f8550'), path('M-5 252C40 238 90 238 130 246C160 254 120 300 60 330L-5 340Z', '#48a058'),
    // Cafetales.
    range(5).map((k) => range(11).map((i) => circ(170 + i * 13 - k * 3, 268 + k * 11 - i * 2.4 + ((i * 7) % 3), 4.6, k % 2 ? '#1f6a45' : '#257a4c') + (i % 2 ? circ(171 + i * 13 - k * 3, 269 + k * 11 - i * 2.4, 1.2, '#e8402f') : ''))),
    // Vacas pastando.
    [[72, 266, 1], [98, 276, -1]].map(([x, y, s]) => g(`transform="translate(${x} ${y}) scale(${s} 1)"`, path('M-9-9H6L9-12L13-10L12-6L8-5L7 0H5V-3H-5V0H-7L-8-4Z', '#fffaf0'), path('M-5-9h5q0 4-3 4t-2-4zM3-8h3v3h-3zM9-12l4 2l-1 4l-3-1z', '#4a2a20'))),
    hill([[-5, 316], [60, 300], [140, 316], [220, 322], [306, 304]], '#1c6644'), grass(60, 20, 300, 318, 398, 13, '#5fae58', 7, 1.4),
    use('p2', 42, 326, 1), use('p1', 78, 352, 1.24), use('p2', 118, 330, 1.06), use('p2', 206, 332, 1.05), use('p1', 246, 372, 1.5), use('p2', 280, 334, 1.2),
    grass(16, 34, 126, 326, 356, 11, '#5fae58', 9, 1.4), grass(16, 200, 290, 332, 370, 11, '#5fae58', 19, 1.4),
    birds([[140, 52, 7], [160, 44, 5.5], [168, 60, 5]], '#7d5a1c'),
  ]
}

function canocristales() {
  const r = rnd(71)
  // Eje del río: (x, y, medio ancho). Las cintas de color siguen la corriente.
  const axis = [[176, 146, 13], [164, 164, 24], [140, 184, 38], [134, 206, 54], [160, 232, 72], [184, 262, 92], [168, 300, 116], [140, 350, 146], [130, 404, 172]]
  const ribbon = (u0, u1, fill, wob = 0.05, extra) => {
    const edge = (u, k) => axis.map(([x, y, w], i) => [x + (u + Math.sin(i * 1.9 + k) * wob) * w, y])
    const [a, c] = [edge(u0, 1), edge(u1, 3).reverse()]
    return path(smooth(a) + 'L' + smooth(c).slice(1) + 'Z', fill, extra)
  }
  const spot = (u, t) => {
    const i = Math.min(axis.length - 2, t * (axis.length - 1) | 0), k = t * (axis.length - 1) - i
    const [p, q] = [axis[i], axis[i + 1]]
    const m = (n) => p[n] + (q[n] - p[n]) * k
    return [m(0) + u * m(2), m(1), m(2), Math.atan2(q[1] - p[1], q[0] - p[0] + u * (q[2] - p[2]))]
  }
  // Macarenia clavigera: mechones peinados por el agua.
  const weeds = (n, u0, u1, t0, t1) => {
    const cols = ['#8f0f35', '#c4143f', '#e92a5c', '#ff6d8c']
    const ds = cols.map(() => '')
    for (let i = 0; i < n; i++) {
      const [x, y, w, a] = spot(u0 + r() * (u1 - u0), t0 + ((i + r()) / n) * (t1 - t0))
      const l = 3 + w * 0.13
      range(3).forEach((k) => { ds[(i + k) % 4] += lens(x + (r() - 0.5) * l, y + (r() - 0.5) * l * 0.6, a + (r() - 0.5) * 0.6, l * (0.9 + r() * 0.6), l * 0.2) })
    }
    return ds.map((d, k) => path(d, cols[k]))
  }
  const flow = (n, u0, u1, color, w) => stroke(range(n).map(() => {
    const u = u0 + r() * (u1 - u0), t = 0.08 + r() * 0.75
    return smooth([0, 0.03, 0.06].map((k) => spot(u, t + k).slice(0, 2)))
  }).join(''), color, w)
  const boulder = (x, y, w, h, c = ['#4a3a44', '#7d6670', '#2b2130']) => path(`M${f(x)} ${f(y)}Q${f(x)} ${f(y - h * 0.9)} ${f(x + w * 0.4)} ${f(y - h)}Q${f(x + w * 0.95)} ${f(y - h)} ${f(x + w)} ${f(y)}Q${f(x + w / 2)} ${f(y + h * 0.3)} ${f(x)} ${f(y)}Z`, c[0]) + path(`M${f(x + w * 0.1)} ${f(y - h * 0.4)}Q${f(x + w * 0.14)} ${f(y - h * 0.9)} ${f(x + w * 0.44)} ${f(y - h * 0.92)}Q${f(x + w * 0.75)} ${f(y - h * 0.9)} ${f(x + w * 0.8)} ${f(y - h * 0.62)}Q${f(x + w * 0.4)} ${f(y - h * 0.75)} ${f(x + w * 0.1)} ${f(y - h * 0.4)}Z`, c[1])
  const ledge = (y, x0, x1, h, falls) => {
    const top = rough([[x0, y], [x0 + (x1 - x0) * 0.3, y - 4], [x0 + (x1 - x0) * 0.6, y + 2], [x1, y - 2]], 4, 2, r)
    const low = [...top].reverse().map(([x, yy]) => [x, yy + h * (0.85 + r() * 0.3)])
    return [poly([...top, ...low], '#3b2b38'), stroke(line(top), '#d9b48a', 3.2), falls.map(([x, w]) => {
      const strands = range(Math.round(w / 3.4)).map((i) => `M${f(x + 2 + i * 3.4)} ${f(y + 1 + r() * 2)}v${f(h * (0.5 + r() * 0.45))}`).join('')
      return path(`M${x} ${y - 2}Q${f(x + w / 2)} ${y - 5} ${x + w} ${y - 2}L${x + w + 2} ${f(y + h + 2)}H${x - 2}Z`, '#f2fdff') + stroke(strands, '#8fd6e4', 1.2) + path(range(Math.round(w / 5) + 2).map((i) => { const q = 2.6 + r() * 2.4, cx = x - 3 + i * 5; return `M${f(cx - q)} ${f(y + h + 3)}a${f(q)} ${f(q * 0.7)} 0 1 1 ${f(2 * q)} 0a${f(q)} ${f(q * 0.7)} 0 1 1 ${f(-2 * q)} 0Z` }).join(''), '#fff')
    })]
  }
  const wood = { trunk: '#6b4a34', ring: '#4a3024', dark: '#0f5a3e', light: '#2f9a58' }
  return [
    sky([[0, '#2fa0c8'], [0.2, '#a5e0de'], [0.34, '#fdf3cf']]),
    circ(92, 74, 34, '#fffbe0', 'opacity=".5"'), circ(92, 74, 21, '#fffdf0'), cloud(30, 62, 74, '#fff', 'opacity=".9"'), cloud(186, 40, 110, '#fff', 'opacity=".9"'),
    // Serranía de La Macarena.
    path('M-5 122L30 100L78 94L120 100L132 116L190 112L204 92L262 86L306 100V200H-5Z', '#6aa6a4'), path('M30 100L78 94L120 100L132 116L128 126L30 124ZM204 92L262 86L306 100V120L210 122Z', '#4c8a8c', 'opacity=".6"'),
    foliage(-4, 306, 128, 20, '#3a936c', 4, { bottom: 200 }), foliage(-4, 306, 140, 24, '#1c6b48', 14, { bottom: 400, light: '#2a855a' }),
    palm(46, 152, 40, 92, 4, 26, wood, 31), palm(256, 150, 262, 82, 4, 29, wood, 32), palm(282, 160, 292, 106, 4, 25, wood, 33),
    // Playones de roca.
    path(smooth(axis.map(([x, y, w], i) => [x - w * 1.32 - 5 - (i % 2) * 6, y + 2])) + 'L' + smooth(axis.map(([x, y, w], i) => [x + w * 1.32 + 5 + (i % 2) * 7, y + 2]).reverse()).slice(1) + 'Z', '#d8b07c'),
    path(smooth(axis.map(([x, y, w]) => [x - w * 1.12 - 2, y + 2])) + 'L' + smooth(axis.map(([x, y, w]) => [x + w * 1.12 + 2, y + 2]).reverse()).slice(1) + 'Z', '#6b4d4a'),
    // El río de los cinco colores.
    ribbon(-1, 1, '#0f7f9a', 0.02), ribbon(-0.98, -0.42, '#a81340', 0.06), ribbon(-0.46, -0.3, '#ffcf3a', 0.05), ribbon(-0.32, 0.36, '#19b3b8', 0.07), ribbon(-0.16, 0.2, '#7be6d6', 0.07), ribbon(0.32, 0.46, '#7fc04a', 0.05), ribbon(0.44, 0.95, '#c4173f', 0.06),
    weeds(120, -0.95, -0.45, 0.06, 0.97), weeds(110, 0.48, 0.92, 0.06, 0.97), weeds(16, -0.12, 0.16, 0.5, 0.7),
    flow(16, -0.28, 0.32, '#e6fffa', 1.5), flow(10, -0.9, -0.5, '#ff9db2', 1.1), flow(10, 0.5, 0.9, '#ff9db2', 1.1),
    [[150, 219, 4], [161, 224, 2.6], [186, 274, 6], [172, 282, 3.6], [198, 286, 3.4]].map(([x, y, s]) => `<ellipse cx="${x}" cy="${y}" rx="${s * 1.5}" ry="${s * 0.8}" fill="#0b5f7d"/>`),
    ledge(192, 92, 184, 11, [[104, 20], [134, 24], [166, 12]]), ledge(244, 82, 262, 17, [[98, 34], [150, 44], [212, 32]]),
    boulder(70, 214, 24, 13), boulder(196, 206, 26, 15), boulder(56, 262, 34, 20), boulder(262, 268, 38, 24), boulder(246, 256, 20, 11), boulder(22, 306, 34, 20), boulder(212, 176, 16, 9), boulder(100, 184, 15, 9),
    foliage(-20, 62, 206, 24, '#17603f', 44, { bottom: 262, taper: true, light: '#2c8c58' }), foliage(254, 330, 208, 26, '#17603f', 54, { bottom: 256, taper: true, light: '#2c8c58' }),
    [[20, 262, -1.2], [30, 264, -0.8], [282, 256, -2.1], [290, 258, -1.6]].map(([x, y, a]) => path(range(6).map((k) => lens(x, y, a - 0.9 + k * 0.36, 24, 3.4)).join(''), '#3fa864')),
    // Guacamaya.
    g('transform="translate(196 74) rotate(-16)"', path('M0 0C10-14 26-18 40-14C30-8 22 0 12 6Z', '#1f6fc9'), path('M0 0C6-10 16-13 26-12C20-6 14 0 8 5Z', '#ffd23f'), path('M-16 0C-12-7-2-6 6 0C14 6 22 12 36 20C22 18 6 12-4 8C-12 6-17 4-16 0Z', '#e0312f'), path('M2 4C2 14 8 22 18 26C18 18 14 8 10 4Z', '#1f6fc9'), circ(-11, 0, 2.4, '#fff'), circ(-11.4, 0, 0.9, '#1c2136'), path('M-16-1Q-21 2-17 6Q-14 4-14 2Z', '#1c2136')),
  ]
}

function guatape() {
  const r = rnd(81)
  const isle = (x, y, w, h, s) => path(`M${x - w / 2 - 3} ${y + 1.5}H${x + w / 2 + 3}L${x + w / 2} ${y - 1}H${x - w / 2}Z`, '#e39a5a') + path(`M${x - w / 2} ${y}C${x - w * 0.3} ${y - h} ${x + w * 0.2} ${y - h * 1.2} ${x + w / 2} ${y}Z`, '#2f8f52') + foliage(x - w * 0.42, x + w * 0.42, y - h * 0.5, 8, '#1f6f47', s, { bottom: y, taper: true, light: '#3f9d5a' })
  const steps = range(13).map((i) => [168 + (i % 2 ? 11 : -9) - i * 0.5, 224 - i * 11])
  const house = (x, w, wall, band, trim, door, k) => {
    const y = 296
    const motif = [
      (cx) => circ(cx, 372, 5, trim) + path(range(8).map((n) => lens(cx, 372, (n / 8) * 6.28, 8, 2)).join(''), '#ffd23f') + circ(cx, 372, 2.4, '#e0312f'),
      (cx) => poly([[cx, 364], [cx + 8, 372], [cx, 380], [cx - 8, 372]], trim) + poly([[cx, 368], [cx + 4, 372], [cx, 376], [cx - 4, 372]], '#e0312f'),
      (cx) => path(`M${cx - 7} 379q0-14 7-14t7 14z`, trim) + circ(cx, 372, 2.6, '#1f6fc9'),
    ][k % 3]
    return [rect(x, y, w, 104, wall), rect(x, 360, w, 26, band), rect(x, 358, w, 2.4, trim), range(Math.floor(w / 19)).map((i) => motif(x + 11 + i * 19)), poly([[x - 2, y + 2], [x + 4, y - 9], [x + w - 4, y - 9], [x + w + 2, y + 2]], '#b8482c'), stroke(range(Math.round(w / 6)).map((i) => `M${f(x + 5 + i * 6)} ${y - 8}l-1 9`).join(''), '#7f2c1c', 1), [0.12, 0.6].map((t) => { const wx = x + w * t; return rect(wx - 2, y + 8, 20, 30, trim) + rect(wx, y + 10, 16, 28, door) + rect(wx + 7.5, y + 10, 1.2, 28, 'rgba(0,0,0,.3)') + rect(wx - 3, y + 36, 22, 3, trim) + range(7).map((n) => circ(wx - 1 + n * 3, y + 34 - (n % 2) * 2, 2, ['#e0312f', '#ff86b0', '#2f8f52'][n % 3])).join('') })]
  }
  return [
    sky([[0, '#1d7fd0'], [0.3, '#7cc6ee'], [0.5, '#fdf0d0']]),
    cloud(26, 82, 92, '#fff'), cloud(214, 66, 100, '#fff'), cloud(220, 124, 90, '#fff', 'opacity=".75"'), cloud(16, 140, 78, '#fff', 'opacity=".7"'),
    path(smooth([[-5, 192], [50, 176], [110, 190], [180, 178], [250, 188], [306, 174]]) + 'V260H-5Z', '#7fb7b8'), path(smooth([[-5, 204], [60, 194], [130, 204], [220, 192], [306, 200]]) + 'V260H-5Z', '#4f9b86'),
    rect(0, 208, 300, 100, '#1793b5'), path('M0 226Q150 214 300 228V300H0Z', '#38b6c6'), ripples(34, 24, 298, 212, 286, '#d4f7f4', 7, 1.4, 20),
    isle(46, 226, 44, 9, 3), isle(262, 224, 54, 11, 5), isle(280, 250, 48, 11, 8), isle(38, 256, 46, 11, 12),
    // La Piedra.
    path('M64 268C74 250 88 240 106 236H222C240 240 256 252 266 268Q166 284 64 268Z', '#2a8a4e'),
    path('M98 246C94 206 98 150 112 112C122 84 142 68 166 67C194 66 214 84 222 114C232 152 236 208 230 246Q164 258 98 246Z', '#b9a596'),
    path('M176 67C198 70 214 86 222 114C232 152 236 208 230 246Q212 251 192 252C202 200 200 120 176 67Z', '#7d6b72'),
    path('M112 112C122 84 142 68 160 67C138 92 126 140 124 250L98 246C94 206 98 150 112 112Z', '#dbc8ae'),
    range(26).map(() => { const x = 108 + r() * 112, y = 92 + r() * 60 + Math.abs(x - 165) * 0.5, h = 30 + r() * 70; return path(`M${f(x)} ${f(y)}q${f(2 + r() * 2)} ${f(h * 0.5)} 0 ${f(Math.min(h, 238 - y))}q-3 ${f(-h * 0.4)} 0 ${f(-Math.min(h, 238 - y))}z`, x > 188 ? '#54454f' : '#7a6964', 'opacity=".7"') }),
    // La grieta y su escalera en zigzag.
    path('M162 68C158 110 166 150 158 190L154 250H180L176 190C172 150 176 110 172 68Z', '#4b3a44'),
    stroke(line([[166, 246], ...steps, [167, 70]]), '#2d2029', 5.4), stroke(line([[166, 246], ...steps, [167, 70]]), '#fff3dc', 2.7),
    rect(156, 56, 22, 12, '#f2d9b0'), rect(168, 56, 10, 12, '#c79a72'), rect(154, 53, 26, 3.4, '#b8482c'), rect(160, 45, 13, 8, '#f2d9b0'), rect(158, 42.500, 17, 3, '#b8482c'), rect(159, 59, 4, 5, '#4b3a44'), rect(166, 59, 4, 5, '#4b3a44'),
    path('M126 74q8-7 16-5q8-5 14-1v3q-16 0-30 6zM180 68q12 0 20 9q-10-3-20-5z', '#2f8f52'),
    foliage(62, 268, 256, 17, '#1f6f47', 17, { bottom: 272, taper: true, light: '#3a9a58' }), 
    // Bandera del viento y lancha.
    path('M208 276q14 5 32 0l-5 8h-22z', '#e0312f'), rect(214, 269, 17, 6, '#fff'), rect(213, 267, 19, 2.6, '#ffd23f'), ripples(4, 198, 250, 284, 290, '#fff', 4, 1.4, 20),
    // Casas con zócalos.
    house(0, 84, '#ffcf3f', '#1f6fc9', '#fff3dc', '#e0312f', 0), house(84, 62, '#ef5a7a', '#1f8f6a', '#fff3dc', '#1f5fae', 1), house(146, 74, '#35b3a6', '#e0512f', '#fff3dc', '#7d2c6b', 2), house(220, 84, '#f58a3c', '#6a3a9a', '#fff3dc', '#1f7a5c', 0), rect(0, 386, 300, 14, '#6b5a5a'),
  ]
}

function tatacoa() {
  const r = rnd(91)
  const cactus = (id, h, c) => symbol(id, stroke(`M0 0V${-h}M0 ${-h * 0.38}H-13Q-17 ${-h * 0.38} -17 ${-h * 0.48}V${-h * 0.78}M0 ${-h * 0.28}H12Q17 ${-h * 0.28} 17 ${-h * 0.4}V${-h * 0.92}M-17 ${-h * 0.55}H-24Q-27 ${-h * 0.56} -27 ${-h * 0.64}V${-h * 0.74}`, c[0], 8.4), stroke(`M-1.500 -2V${-h}M-18.500 ${-h * 0.48}V${-h * 0.78}M15.500 ${-h * 0.4}V${-h * 0.92}M-28 ${-h * 0.63}V${-h * 0.74}`, c[1], 1.7), stroke(`M2 -2V${-h}M19 ${-h * 0.42}V${-h * 0.9}`, c[2], 1.4), [[0, -h - 4], [-17, -h * 0.78 - 4], [17, -h * 0.92 - 4]].map(([x, y]) => path(range(5).map((k) => lens(x, y + 2, -2.9 + k * 0.67, 6.5, 2)).join(''), '#ff6fa0')))
  // Cárcavas: lomos de arcilla surcados por el agua, con vetas horizontales.
  const gullies = (id, y, h, n, [lit, mid, shade, seam], seed) => {
    const q = rnd(seed)
    const w = 320 / n
    const ridge = range(n + 1).flatMap((i) => [[-10 + i * w, y + (q() - 0.5) * h * 0.5, true], [-10 + (i + 0.5 + (q() - 0.5) * 0.3) * w, y + h * (0.34 + q() * 0.22)]])
    const flutes = ridge.flatMap(([x, t, peak]) => peak ? [-0.42, -0.2, 0.26, 0.5].map((k) => { const x1 = x + k * w * 1.5; return poly([[x + k * w * 0.35, t + h * 0.22], [x1 + 3, t + h * 0.8], [x1 + 7, y + h * 2], [x1 - 5, y + h * 2], [x1 - 2, t + h * 0.8]], k < 0 ? lit : shade, 'opacity=".75"') }) : [])
    const strata = range(4).map((k) => smooth(range(11).map((i) => [-10 + i * 32, y + h * (0.42 + k * 0.32) + (q() - 0.5) * h * 0.13]))).join('')
    return mountain({ id, seed, ridge, base: y + h * 2, rock: mid, rockLit: lit, shade, shadeOpacity: 0.75, snowline: y, amp: h * 0.13, steps: 2, ribs: n }) + g(`clip-path="url(#${id})"`, flutes, stroke(strata, seam, 1.5, 'opacity=".45"'))
  }
  const galaxy = range(280).map(() => {
    const t = r() * 1.25 - 0.1, off = (r() + r() + r() - 1.5) * 50
    const x = 40 + t * 230 + off * 0.75, y = 236 - t * 250 + off * 0.8
    return y < 226 ? circ(x, y, 0.35 + r() ** 5 * 1.7, ['#fff', '#ffe3c2', '#c9d6ff'][(r() * 3) | 0]) : ''
  })
  return [
    `<defs>${cactus('ca', 74, ['#1f6a55', '#58b487', '#0f4038'])}${cactus('cb', 50, ['#1a5a50', '#4a9f7c', '#0c3633'])}${glow('via', [[0, '#c78be0', 0.55], [0.5, '#7a5fd0', 0.28], [1, '#3a3f9a', 0]])}${glow('via2', [[0, '#ffd9c2', 0.6], [0.6, '#e08ab8', 0.2], [1, '#7a5fd0', 0]])}</defs>`,
    sky([[0, '#0b1036'], [0.3, '#27246b'], [0.48, '#7a3a80'], [0.6, '#f0805a']]),
    g('transform="rotate(-47 160 110)"', '<ellipse cx="160" cy="110" rx="200" ry="52" fill="url(#via)"/><ellipse cx="150" cy="112" rx="130" ry="24" fill="url(#via2)"/>'),
    range(90).map(() => circ(24 + r() * 276, r() * 210, 0.3 + r() * 0.7, '#fff', 'opacity=".75"')), galaxy,
    [[72, 52, 5], [236, 128, 4], [258, 40, 5.5], [112, 146, 3.5]].map(([x, y, s]) => path(`M${x} ${y - s}Q${x} ${y} ${x + s} ${y}Q${x} ${y} ${x} ${y + s}Q${x} ${y} ${x - s} ${y}Q${x} ${y} ${x} ${y - s}Z`, '#fff')),
    stroke('M196 34L232 20', '#fff', 1.3, 'opacity=".8"'),
    path(line(rough([[-5, 210], [60, 198], [130, 208], [210, 194], [306, 206]], 7, 4, rnd(4))) + 'V400H-5Z', '#6a2f6b'),
    gullies('g1', 204, 36, 8, ['#c25064', '#a03c5c', '#682452', '#ffb08a'], 3), gullies('g2', 230, 46, 6, ['#ef7a4c', '#d3563f', '#8a2b48', '#ffd0a0'], 9),
    path('M-4 298C60 286 130 300 190 290S270 288 304 294V400H-4Z', '#e07a44'), gullies('g3', 274, 34, 5, ['#ffa25e', '#ec7544', '#a63a42', '#ffe0b0'], 22),
    path('M-4 324C50 310 110 326 170 316S260 312 304 320V400H-4Z', '#c9553c'), path('M-4 344C60 330 130 350 200 338S280 336 304 342V400H-4Z', '#9a3540'),
    use('cb', 100, 304, 0.8), use('ca', 62, 336, 1.3), use('cb', 216, 304, 0.7), use('ca', 256, 334, 1.55, 1.5), use('cb', 178, 322, 0.75),
    // Cabeza de negro, el cactus redondo.
    [[116, 336, 11], [134, 342, 8], [204, 338, 9]].map(([x, y, s]) => [circ(x, y - s * 0.6, s, '#1f6a55'), stroke([-0.6, -0.2, 0.2, 0.6].map((t) => `M${f(x + t * s * 0.5)} ${f(y - s * 1.55)}Q${f(x + t * s * 1.7)} ${f(y - s * 0.6)} ${f(x + t * s)} ${f(y + s * 0.2)}`).join(''), '#58b487', 1.2), path(range(5).map((k) => lens(x, y - s * 1.5, -2.9 + k * 0.67, 5, 1.7)).join(''), '#ff6fa0')]),
  ]
}

// Teja de barro, puertas y balcones que comparten Bogotá y Villa de Leyva.
const teja = (x, y, w, h, c = '#c4532f', d = '#8f3520') => poly([[x - 3, y], [x + h * 0.6, y - h], [x + w - h * 0.6, y - h], [x + w + 3, y]], c) + stroke(range(Math.round(w / 5)).map((i) => `M${f(x + h * 0.6 + 1 + i * ((w - h * 1.2) / (w / 5)))} ${f(y - h + 1)}L${f(x + i * 5 + 1)} ${f(y - 1)}`).join(''), d, 0.9)
const hoja = (x, y, w, h, col, frame) => rect(x - 1.6, y - 1.6, w + 3.2, h + 1.6, frame) + rect(x, y, w, h, col) + rect(x + w / 2 - 0.4, y, 0.8, h, 'rgba(0,0,0,.35)')
const baranda = (x, y, w, col) => rect(x - 2, y - 9, w + 4, 2, col) + stroke(range(Math.round(w / 3.6) + 1).map((i) => `M${f(x + i * (w / Math.round(w / 3.6)))} ${f(y - 8)}v8`).join(''), col, 1.1) + rect(x - 3, y, w + 6, 2.8, col)

function monserrate() {
  const r = rnd(101)
  const block = (x, y, w, h, c, d, win, step = 5) => [rect(x, y, w, h, c), rect(x + w * 0.62, y, w * 0.38, h, d), stroke(range(Math.floor(h / step)).map((i) => `M${f(x + 2)} ${f(y + 3 + i * step)}h${f(w * 0.62 - 4)}`).join(''), win, 1.5, 'stroke-dasharray="2.400 2.600"')]
  const casa = (x, y, w, wall, col, k) => [rect(x, y, w, 400 - y, wall), rect(x, y, w, 3, '#fff3dc'), teja(x, y, w, 10), hoja(x + w * 0.16, y + 12, 11, 24, col, '#fff3dc'), hoja(x + w * 0.62, y + 12, 11, 24, col, '#fff3dc'), baranda(x + w * 0.1, y + 36, w * 0.8, '#5a2a1c'), range(k ? 14 : 0).map(() => circ(x + w * 0.1 + r() * w * 0.8, y + 34 + r() * 7, 1.5 + r() * 1.7, ['#e0312f', '#ff86b0', '#2f8f52'][(r() * 3) | 0]))]
  return [
    sky([[0, '#2f8fc0'], [0.26, '#9ad3dc'], [0.5, '#ffe9c4']]),
    circ(74, 84, 44, '#fff8dc', 'opacity=".45"'), circ(74, 84, 28, '#fffdf0'),
    cloud(196, 60, 104, '#fff', 'opacity=".95"'), cloud(232, 104, 74, '#fff', 'opacity=".8"'),
    // Guadalupe, con su virgen, y la cadena de los cerros orientales.
    path(line(rough([[-5, 176], [30, 150], [62, 134], [90, 158], [130, 176], [306, 190]], 9, 4, rnd(5))) + 'V400H-5Z', '#5f9f94'), rect(59, 126, 6, 9, '#fff'), path('M62 113L59 126H65ZM57 119h10v1.600h-10Z', '#fff'),
    path(line(rough([[180, 176], [226, 160], [262, 140], [306, 152]], 9, 4, rnd(7))) + 'V400H180Z', '#5f9f94'),
    // Cerro de Monserrate.
    mountain({ id: 'm1', seed: 105, ridge: [[20, 262], [66, 206], [104, 160], [132, 122], [150, 112, true], [186, 110], [204, 124, true], [236, 166], [270, 200, true], [310, 232]], base: 320, rock: '#1f6b4c', rockLit: '#2f8a5a', shade: '#0d3b3a', shadeOpacity: 0.5, snowline: 150, amp: 9, ribs: 20 }),
    mist(-20, 206, 170, 12, '#fff', 'opacity=".6"'), mist(190, 194, 150, 10, '#fff', 'opacity=".6"'),
    // Funicular y teleférico.
    stroke('M148 118Q140 170 116 236', '#0d3b3a', 5), stroke('M148 118Q140 170 116 236', '#e9d3a8', 2.4, 'stroke-dasharray="1.500 2.500"'), g('transform="translate(135 178) rotate(17)"', rect(-4.5, -8, 9, 16, '#d8372f'), rect(-3, -6, 6, 4, '#fff3dc'), rect(-3, 1, 6, 4, '#fff3dc')),
    stroke('M186 114Q232 160 304 214M186 117Q230 165 304 220', '#22313a', 1.1),
    [[232, 159, 1], [276, 194, 1.15]].map(([x, y, k]) => g(`transform="translate(${x} ${y}) scale(${k})"`, stroke('M0-2V6', '#22313a', 1.4), path('M-9 6H9L11 11V19Q11 22 8 22H-8Q-11 22-11 19V11Z', '#d8372f'), rect(-8.500, 10, 7.5, 6, '#d9f0f7'), rect(1, 10, 7.5, 6, '#d9f0f7'))),
    // Santuario.
    foliage(118, 216, 110, 12, '#1a5a44', 9, { bottom: 124, taper: true, light: '#2f8a5a' }),
    rect(140, 84, 50, 30, '#fffaf0'), rect(168, 84, 22, 30, '#dcd3d6'), teja(140, 85, 50, 9), rect(190, 94, 18, 20, '#dcd3d6'), teja(190, 95, 18, 6),
    poly([[132, 114], [132, 78], [143, 66], [154, 78], [154, 114]], '#fffaf0'), poly([[130, 79], [143, 64], [156, 79], [153, 81], [143, 69], [133, 81]], '#d9c4bd'), circ(143, 82, 3, '#6b3a4a'), path('M139.500 114V101A3.500 3.500 0 0 1 146.500 101V114Z', '#6b3a2a'),
    rect(154, 52, 15, 62, '#fffaf0'), rect(163, 52, 6, 62, '#cdbfc8'), [57, 74].map((y) => path(`M158.500 ${y + 12}V${y + 3}A3 3 0 0 1 164.500 ${y + 3}V${y + 12}Z`, '#6b3a4a')), rect(152.500, 70, 18, 2.4, '#e9dccf'), rect(152.500, 50, 18, 3, '#e9dccf'), path('M154 50Q155 40 161.500 37Q168 40 169 50Z', '#c4532f'), stroke('M161.500 37V28M158.500 31h6', '#5b2140', 1.5),
    range(3).map((i) => path(`M${175 + i * 5} 108V99A1.600 1.600 0 0 1 ${178.2 + i * 5} 99V108Z`, '#6b3a4a')),
    // Ciudad.
    hill([[-5, 250], [60, 240], [150, 246], [230, 240], [306, 236]], '#8fb8b4'),
    [[28, 222, 13, 40], [44, 230, 16, 34], [92, 226, 14, 40], [196, 226, 15, 36], [262, 218, 14, 50], [280, 228, 18, 40]].map(([x, y, w, h]) => block(x, y, w, h, '#c9d8d6', '#9dbab8', '#7fa3a4')),
    block(62, 176, 22, 100, '#f2f4f0', '#a9bcc4', '#5c7c92', 4), rect(66, 168, 12, 8, '#d9dfdf'), stroke('M72 168V154', '#5c7c92', 1.4),
    block(214, 204, 19, 70, '#dfe8ea', '#8fa9ba', '#4f7690', 4), block(236, 214, 16, 60, '#eef0ea', '#a9bcc4', '#5c7c92', 5),
    // Torres del Parque, en ladrillo.
    [[108, 232], [124, 218], [140, 228]].map(([x, y], i) => [path(`M${x} 300V${y + 12}Q${x + 8} ${y - 2} ${x + 20} ${y}V300Z`, ['#b8553a', '#cc6a45', '#b8553a'][i]), path(`M${x + 13} 300V${y + 1}Q${x + 17} ${y} ${x + 20} ${y}V300Z`, '#8a3a30'), stroke(range(10).map((k) => `M${x + 1.5} ${y + 16 + k * 6}h11`).join(''), '#f0c19a', 1.3)]),
    foliage(-4, 306, 268, 17, '#2c7a52', 19, { bottom: 310, light: '#49a066' }),
    // La Candelaria.
    casa(0, 292, 62, '#f2b632', '#1f6f9a', 1), casa(62, 280, 52, '#e85d55', '#fff3dc', 0), casa(114, 290, 58, '#fff3dc', '#1f7a5c', 1), casa(172, 278, 54, '#3aa0b8', '#fff3dc', 0), casa(226, 290, 78, '#f08a4b', '#6a2f5e', 1),
    birds([[112, 50, 7], [128, 42, 5.5], [106, 36, 4.5]], '#23566e'),
  ]
}

function villadeleyva() {
  const r = rnd(111)
  const wood = '#1f6b4c', cream = '#fffaf0', cold = '#dccfd4'
  const kite = (x, y, s, a, c, tail) => [stroke(tail, '#fff', 0.9, 'opacity=".85"'), g(`transform="translate(${x} ${y}) rotate(${a}) scale(${s})"`, path('M0-13L9 0L0 17L-9 0Z', c[0]), path('M0-13L9 0H0ZM0 17L-9 0H0Z', c[1]), stroke('M0 17q5 6 0 12t0 12', c[0], 1.4), range(3).map((i) => path(`M${i % 2 ? 1 : 2} ${23 + i * 7}l-5-3v6zl5-3v6z`, c[1])))]
  // Hileras de casas blancas en fuga hacia la iglesia.
  const row = (side) => {
    const X = (x) => side < 0 ? x : 300 - x
    const q = (pts, c) => poly(pts.map(([x, y]) => [X(x), y]), c)
    const top = (x) => 176 + x * 0.36, bot = (x) => 292 - x * 0.42
    return [
      q([[0, 176], [92, 209], [92, 254], [0, 292]], side < 0 ? cream : cold), q([[-2, 180], [-2, 158], [84, 197], [96, 211]], '#c4532f'), q([[-2, 180], [-2, 175], [94, 208.500], [96, 211]], '#8f3520'),
      stroke(range(15).map((i) => `M${X(2 + i * 6)} ${f(160 + i * 2.7)}L${X(5 + i * 6)} ${f(178 + i * 2.15)}`).join(''), '#8f3520', 0.9),
      q([[0, 283], [92, 250], [92, 254], [0, 292]], '#a8623f'),
      [[6, 20], [36, 48], [62, 72], [80, 87]].map(([a, b], i) => { const h = (x, t) => top(x) + (bot(x) - top(x)) * t; return q([[a, h(a, 0.4)], [b, h(b, 0.4)], [b, h(b, i % 2 ? 0.97 : 0.97)], [a, h(a, 0.97)]], i % 2 ? '#7a4128' : wood) }),
      [[4, 24], [33, 52], [59, 76]].map(([a, b]) => { const h = (x, t) => top(x) + (bot(x) - top(x)) * t; return [q([[a, h(a, 0.1)], [b, h(b, 0.1)], [b, h(b, 0.3)], [a, h(a, 0.3)]], '#7a4128'), q([[a - 2, h(a, 0.29)], [b + 2, h(b, 0.29)], [b + 2, h(b, 0.35)], [a - 2, h(a, 0.35)]], wood), range(8).map((i) => circ(X(a + r() * (b - a)), h((a + b) / 2, 0.31) + (r() - 0.5) * 5, 1.4 + r() * 1.3, ['#e0312f', '#ff86b0', '#3a9a58'][(r() * 3) | 0]))] }),
    ]
  }
  return [
    sky([[0, '#1a6fc4'], [0.28, '#6cbbea'], [0.5, '#e4f3ee']]),
    cloud(28, 70, 84, '#fff'), cloud(214, 100, 92, '#fff'), cloud(96, 128, 70, '#fff', 'opacity=".75"'),
    // Montañas de Boyacá, con sus parches de cultivo.
    path(line(rough([[-5, 172], [50, 140], [96, 162], [150, 134], [212, 160], [256, 136], [306, 160]], 12, 4, rnd(6))) + 'V400H-5Z', '#6f9fb0'),
    hill([[-5, 186], [60, 166], [130, 186], [210, 170], [306, 190]], '#4f8f62'), path('M120 184L160 172L196 172L170 196H128ZM206 172L236 173L262 184L228 192Z', '#8fb85a'), path('M60 168L96 176L84 194L44 184Z', '#c9a84e'),
    foliage(70, 236, 200, 13, '#2c6b48', 7, { bottom: 236, light: '#4a9460' }),
    // Iglesia parroquial.
    rect(146, 190, 58, 60, cold), teja(146, 191, 58, 12),
    poly([[112, 252], [112, 184], [134, 162], [156, 184], [156, 252]], cream), poly([[109, 186], [134, 159], [159, 186], [155, 188], [134, 166], [113, 188]], '#d9a874'), circ(134, 188, 4, '#6b3a4a'),
    path('M125 252V222A9 9 0 0 1 143 222V252Z', '#d9a874'), path('M127.500 252V223A6.500 6.500 0 0 1 140.500 223V252Z', '#6b3a2a'), path('M130.500 208V203A3.500 3.500 0 0 1 137.500 203V208Z', '#6b3a4a'),
    rect(156, 146, 22, 106, cream), rect(169, 146, 9, 106, cold), [152, 176].map((y) => path(`M162 ${y + 16}V${y + 5}A5 5 0 0 1 172 ${y + 5}V${y + 16}Z`, '#6b3a4a')), path('M164 164q3-6 6 0z', '#ffcf5a'), rect(154, 170, 26, 2.6, '#d9a874'), rect(154, 143, 26, 3.4, '#d9a874'), poly([[155, 143], [167, 126], [179, 143]], '#c4532f'), poly([[167, 126], [179, 143], [170, 143]], '#8f3520'), stroke('M167 126V115M163.500 119h7', '#5b2140', 1.5),
    row(-1), row(1),
    // Plaza Mayor empedrada.
    poly([[-4, 293], [92, 253], [208, 253], [304, 293], [304, 404], [-4, 404]], '#d8c3a0'), poly([[92, 253], [208, 253], [222, 259], [78, 259]], '#b89a78'),
    [0, 1].map((k) => stroke(range(150).map((i) => { const t = (i + r()) / 150; const y = 260 + t * t * 138, half = Math.min(150, 62 + (y - 253) * 2.4), s = 1.4 + t * 7; const x = 150 - half + r() * 2 * half; return `M${f(x)} ${f(y)}q${f(s / 2)} ${f(-s * 0.45)} ${f(s)} 0` }).join(''), ['#a98660', '#f3e4c4'][k], 1.3)),
    // Fuente de piedra.
    '<ellipse cx="150" cy="299" rx="50" ry="8" fill="#a98660" opacity=".55"/>', path('M110 278H190L186 296Q150 304 114 296Z', '#b79c86'), path('M156 278H190L186 296Q172 300 156 300Z', '#8f7468'), '<ellipse cx="150" cy="278" rx="42" ry="7" fill="#e6d3b8"/><ellipse cx="150" cy="278" rx="36" ry="5" fill="#3fa9bd"/>',
    path('M145 278L147 256H153L155 278Z', '#b79c86'), path('M134 252H166Q162 262 150 262T134 252Z', '#b79c86'), '<ellipse cx="150" cy="252" rx="16" ry="3" fill="#7fd3dc"/>', circ(150, 246, 4.2, '#d8bfa4'), stroke('M137 254Q130 262 129 276M163 254Q170 262 171 276M146 255V275M154 255V275', '#dff7fa', 1.5),
    // Palomas y paseantes con sus cometas.
    kite(76, 116, 0.95, 24, ['#e0312f', '#ffd23f'], 'M76 116Q80 200 98 257'), kite(222, 58, 1.25, -20, ['#ffd23f', '#1f8f6a'], 'M222 58Q232 170 208 254'), kite(140, 50, 0.9, 12, ['#e0559a', '#fff3dc'], 'M140 50Q134 180 106 256'), kite(262, 134, 0.7, -30, ['#ff7d3c', '#6a3a9a'], 'M262 134Q250 210 209 254'),
    [[96, 268, '#e0312f'], [104, 267, '#1f5fae'], [206, 266, '#ffcf3f']].map(([x, y, c]) => [circ(x, y - 13, 2.1, '#8a5a3a'), rect(x - 3.6, y - 15.5, 7.2, 1.5, '#f3e4c4'), path(`M${x - 3.4} ${y - 4}L${x - 2} ${y - 11}H${x + 2}L${x + 3.4} ${y - 4}Z`, c), stroke(`M${x - 1.2} ${y - 4}V${y}M${x + 1.2} ${y - 4}V${y}`, '#3a2a30', 1.2)]),
    path([[84, 300], [94, 306], [216, 304], [228, 298], [70, 308]].map(([x, y]) => `M${x} ${y}q3-5 7-3l3-1l-2 3q-2 3-8 1z`).join(''), '#fff'),
  ]
}

function nuqui() {
  const r = rnd(121)
  const drops = (n, cx, cy, sx, sy, a, b) => range(n).map(() => { const t = r() * Math.PI, d = 0.45 + r() * 0.7; return circ(cx + Math.cos(t) * sx * d, cy - Math.sin(t) * sy * d, a + r() * b, '#fff') })
  const foam = (x, y, w, n, fill) => path(range(n).map((i) => { const q = 5 + r() * 8, cx = x + (i / (n - 1)) * w, h = Math.sin((i / (n - 1)) * Math.PI) * 16 * r(); return `M${f(cx - q)} ${f(y - h)}a${f(q)} ${f(q * 0.8)} 0 1 1 ${f(2 * q)} 0a${f(q)} ${f(q * 0.8)} 0 1 1 ${f(-2 * q)} 0Z` }).join(''), fill)
  const wood = { trunk: '#5a4038', ring: '#3a2a2a', dark: '#0d4a48', light: '#1f7a5c' }
  const skin = '#1c2f52', lit = '#365a8c', belly = '#eef3f2', groove = '#9fb6c6'
  return [
    sky([[0, '#23506f'], [0.24, '#4f93a0'], [0.42, '#f2b98a'], [0.53, '#ffe3ad']]),
    circ(88, 162, 62, '#fff0c0', 'opacity=".35"'), circ(88, 162, 38, '#fff6d6'),
    cloud(14, 82, 120, '#7fb0b4', 'opacity=".75"'), cloud(178, 56, 130, '#7fb0b4', 'opacity=".7"'), cloud(20, 146, 84, '#ffd9a4', 'opacity=".9"'),
    stroke(range(26).map(() => { const x = 196 + r() * 110, y = 66 + r() * 78; return `M${f(x)} ${f(y)}l-4 13` }).join(''), '#cfe6e4', 0.9, 'opacity=".55"'),
    // Selva del Chocó que baja al Pacífico.
    path(line(rough([[150, 196], [186, 168], [226, 146], [262, 130], [306, 118]], 12, 4, rnd(8))) + 'V216H150Z', '#5b9490'),
    foliage(184, 420, 180, 17, '#2a6f62', 4, { bottom: 216, taper: true }), foliage(216, 420, 168, 20, '#175247', 14, { bottom: 216, taper: true, light: '#27735c' }),
    palm(250, 206, 240, 150, 4, 24, wood, 5), palm(276, 206, 284, 134, 4.4, 29, wood, 9), path('M206 214Q250 204 304 206V220H200Z', '#e9cf9c'),
    // Mar.
    rect(0, 212, 300, 190, '#1b7f93'), path('M0 212H150Q110 222 40 220T0 222Z', '#ffe3ad', 'opacity=".6"'), ripples(20, 24, 150, 214, 250, '#ffe9bd', 4, 1.6, 26), ripples(12, 200, 298, 218, 250, '#7fd0cf', 8, 1.4, 20),
    path('M0 246C40 234 70 252 110 244S200 234 240 246S290 244 300 240V400H0Z', '#136a84'),
    // Cola de otra ballena.
    path('M52 246C53 236 52 230 47 224C38 224 30 219 25 210C36 210 46 213 52.500 220C59 213 69 209 80 208C76 218 68 224 58 225C56 231 57 238 60 246Z', skin), path('M52.500 220C59 213 69 209 80 208C72 214 62 220 55 225Z', lit), foam(38, 247, 36, 6, '#fff'),
    // Yubarta en pleno salto.
    foam(92, 262, 128, 13, '#bfe6e6'),
    g('transform="translate(146 270) rotate(17)"',
      path('M26-84C44-84 66-72 86-48C92-40 90-34 82-38C64-48 44-56 24-58Z', '#b9cad6'),
      path('M-32 16C-42-46-38-104-22-146C-13-170 3-186 14-182C26-178 31-152 33-122C37-70 37-28 33 16Z', skin),
      path('M-32 16C-42-46-38-104-22-146C-15-164-5-177 5-181C-10-160-20-120-20-80C-20-40-18-10-16 16Z', lit),
      path('M15-181.500C26-178 31-152 33-122C37-70 37-28 33 16H0C10-30 9-74 4-104C-1-134 5-164 15-181.500Z', belly),
      stroke('M17-172C10-140 14-90 14-60S12-14 8 16M21-168C16-136 20-92 20-60S18-14 15 16M25-160C22-130 25.500-92 26-60S24-14 22 16M29-146C28-120 31-90 31-60S30-14 28 16', groove, 1.3),
      stroke('M14-181C3-162-2-134 3-106Q0-98-8-97', '#0f1c38', 1.8), circ(-7, -103, 2.2, '#0f1c38'), circ(-7.6, -103.700, 0.7, '#fff'),
      [[-13, -150], [-7, -160], [0, -168], [-16, -138], [-9, -144], [-3, -152], [-6, -132], [6, -174]].map(([x, y]) => circ(x, y, 1.6, '#5f82b0')),
      // Aleta larga, blanca por debajo.
      path('M-22-92C-40-104-62-112-84-128C-94-135-101-132-97-124C-93-114-86-108-80-102C-74-100-72-94-66-92C-60-88-56-84-50-82C-44-76-34-68-20-64Z', belly), path('M-22-92C-40-104-62-112-84-128C-94-135-101-132-97-124C-78-116-50-98-22-84Z', lit), stroke('M-80-112C-62-102-44-90-26-80', groove, 1.2),
      path('M-34-34Q-46-30-50-20Q-42-20-35-22Z', skin),
    ),
    foam(80, 280, 146, 17, '#fff'), drops(46, 150, 262, 92, 74, 0.8, 2), drops(20, 66, 246, 30, 26, 0.6, 1.2),
    path('M0 284C50 268 90 290 150 280S250 270 300 286V400H0Z', '#0e5470'), ripples(18, 24, 296, 274, 300, '#8fdcd8', 14, 1.6, 26),
    path('M0 330C60 316 120 338 190 326S270 320 300 330V400H0Z', '#0a4058'), ripples(14, 24, 296, 334, 398, '#3f9aa6', 24, 1.6, 26),
    birds([[60, 62, 8], [80, 52, 6], [48, 48, 5]], '#1c3a52'),
  ]
}

function amazonas() {
  const r = rnd(131)
  const wood = { trunk: '#5a3f34', ring: '#38282a', dark: '#0c4a3a', light: '#1f8050' }
  const lily = (x, y, w, c = ['#1f8f52', '#7cc95a', '#b23a5e']) => [`<ellipse cx="${x}" cy="${y + w * 0.05}" rx="${w}" ry="${f(w * 0.33)}" fill="${c[2]}"/><ellipse cx="${x}" cy="${y}" rx="${w}" ry="${f(w * 0.31)}" fill="${c[0]}"/><ellipse cx="${x}" cy="${f(y + w * 0.01)}" rx="${f(w * 0.9)}" ry="${f(w * 0.25)}" fill="${c[1]}"/>`, stroke(range(12).map((i) => { const a = (i / 12) * 6.283 + 0.2; return `M${x} ${y}L${f(x + Math.cos(a) * w * 0.86)} ${f(y + Math.sin(a) * w * 0.23)}` }).join(''), c[0], 1), poly([[x, y], [x + w * 0.94, y + w * 0.06], [x + w * 0.86, y + w * 0.16]], '#0f6f78')]
  const flower = (x, y, s) => [path(range(9).map((i) => lens(x, y, -Math.PI + (i / 8) * Math.PI, s, s * 0.24)).join(''), '#ff9cc4'), path(range(6).map((i) => lens(x, y, -2.75 + i * 0.47, s * 0.76, s * 0.2)).join(''), '#fff0f5'), circ(x, y - s * 0.14, s * 0.16, '#ffcf3f')]
  const leaf = (x, y, a, l, c, d) => path(lens(x, y, a, l, l * 0.42), c) + stroke(`M${x} ${y}L${f(x + Math.cos(a) * l * 0.92)} ${f(y + Math.sin(a) * l * 0.92)}` + range(5).map((i) => { const t = 0.2 + i * 0.14, px = x + Math.cos(a) * l * t, py = y + Math.sin(a) * l * t, q = l * 0.17; return [-0.8, 0.8].map((k) => `M${f(px)} ${f(py)}l${f(Math.cos(a + k) * q)} ${f(Math.sin(a + k) * q)}`).join('') }).join(''), d, 1)
  return [
    sky([[0, '#1f7f6f'], [0.2, '#7cc08a'], [0.4, '#ffe08a'], [0.55, '#ffb85c']]),
    circ(152, 142, 70, '#fff3b4', 'opacity=".4"'), circ(152, 142, 44, '#fffbe0'),
    mist(30, 98, 180, 9, '#fff3c4', 'opacity=".7"'), mist(120, 118, 190, 8, '#fff3c4', 'opacity=".6"'),
    // Selva en capas.
    foliage(-4, 306, 178, 15, '#8fbf6a', 3, { bottom: 210 }), mist(-10, 186, 320, 8, '#fff3c4', 'opacity=".6"'),
    foliage(-130, 132, 160, 22, '#3f9460', 13, { bottom: 212, taper: true }), foliage(182, 420, 156, 22, '#3f9460', 17, { bottom: 212, taper: true }),
    // Ceiba.
    path('M252 214C258 196 259 170 257 136H267C266 170 268 196 278 214Z', '#e6cfa8'), path('M263 214V136H267C266 170 268 196 278 214Z', '#a88468'), stroke('M260 142L240 118M264 140L286 114M262 136V110', '#c9ac88', 3.4), foliage(222, 306, 110, 20, '#1c6b48', 33, { bottom: 124, taper: true, light: '#3a9a58' }),
    foliage(-110, 100, 170, 24, '#14573f', 23, { bottom: 216, taper: true, light: '#25805a' }), foliage(208, 400, 176, 22, '#14573f', 27, { bottom: 216, taper: true, light: '#25805a' }),
    palm(60, 212, 76, 136, 4.6, 29, wood, 5), palm(30, 212, 24, 122, 5, 32, wood, 11), palm(226, 212, 212, 154, 4, 24, wood, 21),
    // Río, con el reflejo del sol.
    rect(0, 208, 300, 192, '#168a86'), path('M0 208H300V216Q220 222 150 218T0 218Z', '#0c5a52', 'opacity=".7"'), path('M118 210H188L214 262H92Z', '#ffe08a', 'opacity=".45"'), ripples(26, 96, 208, 212, 268, '#fff6c9', 5, 1.8, 24), ripples(18, 24, 298, 218, 300, '#7fd6bd', 15, 1.4, 20),
    path('M0 262C60 250 130 268 190 258S270 252 300 260V400H0Z', '#0f6f78'),
    // Maloca en la orilla.
    path('M84 212H124V203H84Z', '#7a4a30'), poly([[78, 205], [96, 178], [112, 178], [130, 205]], '#d9a14a'), poly([[104, 178], [112, 178], [130, 205], [110, 205]], '#a8702c'), stroke('M83 200L97 180M91 203L101 180M100 204L104 180M116 203L108 180', '#8a5a24', 0.9), rect(100, 202, 8, 10, '#3a2420'),
    // Canoa.
    path('M206 232Q232 242 266 230Q260 243 236 243T206 232Z', '#5a2f22'), path('M206 232Q232 239 266 230Q262 236 236 237T206 232Z', '#a8623f'), path('M230 234L232 220H240L242 234Z', '#e0312f'), circ(236, 215.5, 3.8, '#8a5538'), path('M231 214Q236 206 241 214Z', '#2a1c20'), stroke('M240 223L250 228M254 214L247 244', '#3a2420', 1.7),
    // Delfín rosado.
    g('transform="translate(140 252)"',
      path('M-46 22C-44-6-22-30 8-31C20-31 30-26 37-18C46-17 56-12 62-6C64-3 61-1 58-2C50-5 43-6 37-5C30-3 25 0 20 3C4 0-12 6-22 24Z', '#f27fa6'),
      path('M37-5C30-3 25 0 20 3C4 0-12 6-22 24L-31 23C-22 0-4-10 14-10C24-10 32-9 39-10C48-9 55-6 60-2.500C50-5 43-6 37-5Z', '#ffd0dc'),
      path('M-8-28C-6-35 1-39 8-38C5-34 6-32 8-31Z', '#d9608c'), path('M12-4C10 6 4 14-6 17C-6 8-2 0 4-4Z', '#d9608c'), circ(31, -15, 1.8, '#4a1c3a'), stroke('M38-10.500Q50-10 60-4', '#c24a78', 1.2)),
    path(range(11).map((i) => { const q = 3 + r() * 5, x = 86 + i * 4.6; return `M${f(x - q)} 276a${f(q)} ${f(q * 0.8)} 0 1 1 ${f(2 * q)} 0a${f(q)} ${f(q * 0.8)} 0 1 1 ${f(-2 * q)} 0Z` }).join(''), '#eafff6'), range(16).map(() => circ(84 + r() * 56, 250 + r() * 20, 0.7 + r() * 1.4, '#fff')),
    // Victorias regias.
    lily(232, 276, 32), lily(52, 284, 30), lily(268, 306, 44), lily(150, 304, 36), lily(34, 326, 46), lily(196, 338, 46), lily(110, 352, 42), lily(270, 368, 44), lily(40, 382, 44), lily(170, 390, 42),
    flower(222, 274, 13), flower(60, 283, 11), flower(142, 303, 12),
    // Follaje cercano y tucán.
    [[306, -6, 2.5, 78], [312, 26, 2.8, 70], [270, -10, 1.9, 60]].map(([x, y, a, l], i) => leaf(x, y, a, l, ['#0f5a42', '#1c7a50', '#176848'][i], '#4fae68')), [[-4, -4, 0.75, 74], [-8, 34, 0.35, 66], [40, -12, 1.2, 56]].map(([x, y, a, l], i) => leaf(x, y, a, l, ['#0f5a42', '#1c7a50', '#176848'][i], '#4fae68')),
    stroke('M304 84Q264 92 224 82', '#5a3f34', 5),
    g('transform="translate(248 60)"', path('M-3 26L6 24L12 52L4 54Z', '#1c2136'), path('M-12 0C-12-13 8-15 12 0C17 14 13 26 2 28C-9 26-13 12-12 0Z', '#1c2136'), path('M-12-2C-11-9-1-10 2-2C4 6-2 13-7 12C-11 8-12 3-12-2Z', '#fff6d6'), path('M-10-7C-24-14-38-8-41 5C-31 0-22 2-11 3Z', '#ff9a2e'), path('M-10-7C-24-14-38-8-41 5C-35-3-24-5-10-3Z', '#ffcf3f'), path('M-41 5C-40 1-38-2-35-4L-33 1.500C-36 2-39 3-41 5Z', '#1c2136'), circ(-4, -5, 3.2, '#3fa9d8'), circ(-4, -5, 1.6, '#1c2136'), path('M-3 26h8l-1 4h-6z', '#e0312f')),
  ]
}

function casanare() {
  const r = rnd(141)
  const dark = '#3a1230'
  const moriche = (id, h, trunk, back, front) => symbol(id, path(`M-2.500 0L-1.700 ${-h}H1.700L2.500 0Z`, trunk),
    path(range(11).map((i) => { const a = -Math.PI - 0.75 + (i / 10) * (Math.PI + 1.5), x = Math.cos(a) * 11, y = -h + Math.sin(a) * 11; return range(7).map((k) => lens(x, y, a - 0.95 + k * 0.32, 11, 1.5)).join('') }).join(''), back), stroke(range(11).map((i) => { const a = -Math.PI - 0.75 + (i / 10) * (Math.PI + 1.5); return `M0 ${-h}L${f(Math.cos(a) * 12)} ${f(-h + Math.sin(a) * 12)}` }).join(''), back, 1.3),
    path(range(6).map((i) => { const a = -Math.PI + 0.1 + (i / 5) * (Math.PI - 0.2), x = Math.cos(a) * 7, y = -h - 1 + Math.sin(a) * 7; return range(6).map((k) => lens(x, y, a - 0.8 + k * 0.32, 9, 1.4)).join('') }).join(''), front))
  const ibis = (x, y, s, up, c = '#e8232f') => g(`transform="translate(${x} ${y}) scale(${s})"`, path(up ? 'M0 0C-4-10-14-18-26-20C-22-10-14 0-4 4Z' : 'M0 0C-8-2-20 2-28 12C-16 12-6 10 0 5Z', '#b8142c'), path('M-14 4C-6-1 4-2 10 0C16-3 20-4 24-2C30-1 34 3 35 8C31 4 27 2 22 3C16 6 6 9-6 7Z', c), path(up ? 'M4 1C6-12 14-22 26-26C25-14 18-2 8 5Z' : 'M2 2C4 12 0 24-10 32C-12 20-8 8-2 2Z', c), path(up ? 'M20-22L26-26C26-22 25-18 23-15Z' : 'M-10 32C-11 28-11 25-11 22L-6 27Z', '#1c1026'), stroke('M-14 5L-24 8', '#ff9a8a', 1.4))
  const cow = (x, y, s, c) => g(`transform="translate(${x} ${y}) scale(${s} ${Math.abs(s)})"`, path('M-15-14C-8-16 2-15 8-16Q11-20 15-18L22-14L20-10L14-10L11-5L10-4V6H7V-3H-7V6H-10V-3L-13-4L-15-8L-17 2L-18 2Z', c), stroke('M15-18Q17-23 13-25M17-17Q22-20 22-24', '#f6e2c4', 1.2))
  const chig = (x, y, s) => g(`transform="translate(${x} ${y}) scale(${s} ${Math.abs(s)})"`, path('M-16 0C-20-10-12-18 0-17C6-17 10-20 15-20Q24-20 25-14Q25-9 18-9C14-6 13-3 12 0V4H8V0H-8V4H-12V1Z', '#a5562c'), path('M-16 0C-20-10-12-18 0-17C-8-14-10-6-8 0V4H-12V1Z', '#7a3a28'), circ(18, -15.500, 1, '#2a1020'), path('M12-19q0-4 3-3t1 3z', '#7a3a28'))
  return [
    `<defs>${moriche('mo', 74, '#5a2038', '#4a1a3c', '#8a2f4a')}${moriche('mf', 40, '#b8465a', '#a83a5a', '#c9586a')}</defs>`,
    sky([[0, '#5a1f6a'], [0.16, '#b8325f'], [0.34, '#f4653c'], [0.52, '#ffc247']]),
    circ(166, 164, 100, '#ffd75e', 'opacity=".28"'), circ(166, 164, 78, '#ffe27a', 'opacity=".5"'), circ(166, 164, 60, '#fff1b0'),
    [[16, 66, 190, 8], [140, 44, 190, 7], [30, 96, 120, 5], [196, 104, 130, 6], [96, 138, 150, 4], [150, 170, 170, 4]].map(([x, y, w, h], i) => mist(x, y, w, h, i < 2 ? '#e0506a' : '#ffa04f', 'opacity=".8"')),
    // Horizonte de la sabana.
    path('M0 208Q150 203 300 208V260H0Z', '#d9583f'), foliage(-4, 74, 206, 7, '#b8405a', 3, { bottom: 212, taper: true }), foliage(214, 306, 206, 8, '#b8405a', 6, { bottom: 212, taper: true }),
    [[84, 210, 0.8], [96, 211, 0.95], [250, 210, 0.9], [264, 211, 1.1], [280, 210, 0.85]].map(([x, y, s]) => use('mf', x, y, s)),
    path('M0 220Q90 210 180 219T300 217V300H0Z', '#a8324a'),
    use('mo', 42, 238, 1.25), use('mo', 64, 236, 0.98), use('mo', 272, 240, 1.4),
    path('M0 238C70 226 150 242 300 232V300H0Z', '#6a1f42'),
    cow(222, 230, 0.8, '#fff0dc'), cow(244, 234, -0.85, '#e9b08a'), cow(206, 235, 0.72, '#8a3a34'),
    // Llanero a caballo.
    g('transform="translate(136 240) scale(1.12)"',
      stroke('M6-62C22-84 50-88 56-76C60-64 34-58 26-66', dark, 1.3),
      path('M-26-30C-35-30-40-20-39-4C-36-10-33-14-31-20Z', dark),
      path('M-27-31C-16-35 0-32 10-33C16-40 20-50 26-56L28-61L31-57C38-54 44-47 48-41C49-37 45-35 42-37L34-42C32-34 28-24 21-17C12-13-10-13-18-16C-26-18-30-26-27-31Z', dark),
      path('M26-56C20-54 14-46 9-34L14-32C16-42 21-48 27-53Z', '#6a1f42'),
      path('M-26-24C-31-16-27-11-31-4L-34 7L-37 13H-31L-27 6L-23-5L-16-15ZM-17-17C-19-10-14-4-17 3L-18 13H-12L-11 2L-9-15ZM10-17C10-8 14-4 11 4L8 13H14L17 4L18-6L21-17ZM17-20C24-14 30-13 31-6L27 3L31 7L36-7C34-16 28-20 23-24Z', dark),
      path('M-8-33L-5-52Q0-58 6-52L9-33Z', '#e8e0e6'), path('M-9-32C-9-48-6-55 1-55S10-46 11-31Q1-26-9-32Z', '#c9243c'), stroke('M-8-38Q1-33 10.500-38', '#ffcf3f', 1.4),
      path('M-3-33C4-33 9-30 9-22L8-14H12V-11H4L3-22L-6-28Z', '#241030'), circ(1.5, -60, 4.6, '#8a4a34'), path('M-10-62Q1.500-66 13-62Q8-60 1.500-60.500T-10-62Z', '#fff0dc'), path('M-4-63Q-4-71 1.500-70T7-63Z', '#fff0dc'), stroke('M-4-64.500Q1.500-66 7-64.500', dark, 1.5), stroke('M6-50L12-56L7-62', '#c9243c', 3), stroke('M8-44Q18-40 36-42', '#f0a35e', 1)),
    // Estero.
    path('M0 256C60 246 120 254 180 250S270 252 300 248V400H0Z', '#f08a4b'), path('M0 256C60 246 120 254 180 250S270 252 300 248V268C220 262 90 270 0 266Z', '#a8324a', 'opacity=".55"'), path('M110 258H224L246 330H88Z', '#ffe9a0', 'opacity=".5"'), ripples(26, 80, 250, 258, 326, '#fff3c4', 5, 1.8, 28), ripples(16, 24, 298, 262, 330, '#ffc27a', 15, 1.5, 24),
    path('M0 268C30 262 60 272 74 284C60 296 30 300 0 298Z', '#4a1a3c'), path('M304 262C270 262 240 272 226 284C246 296 280 298 304 296Z', '#4a1a3c'),
    chig(48, 278, 0.95), chig(24, 284, 0.8), chig(266, 280, -1), chig(288, 286, -0.62),
    // Corocoras.
    ibis(68, 106, 0.8, true), ibis(122, 78, 0.62, false), ibis(230, 78, 0.95, true), ibis(180, 108, 0.55, false), ibis(60, 52, 0.5, true),
    [[104, 288, 1], [206, 290, -0.9]].map(([x, y, s]) => g(`transform="translate(${x} ${y}) scale(${s} ${Math.abs(s)})"`, stroke('M-1-8V6M3-8V6', '#5a1f3a', 1.2), path('M-12-8C-8-17 4-20 9-16C13-20 11-27 15-29Q19-30 20-26C24-24 26-20 26-15C23-20 20-22 17-23C18-16 14-8 4-7Z', '#e8232f'), path('M-12-8C-8-13 0-15 5-13C2-9-6-7-12-8Z', '#b8142c'))),
    path('M0 330C60 316 130 332 190 322S270 318 300 328V400H0Z', '#5a1a3e'), grass(70, 20, 300, 326, 396, 20, '#c9453f', 11, 1.5), grass(36, 20, 300, 332, 396, 16, '#ffa04f', 21, 1.3),
  ]
}

const LUGARES = { cocuy, cartagena, cristo, sumapaz, isabel, ruiz, tayrona, sanandres, cocora, canocristales, guatape, tatacoa, monserrate, villadeleyva, nuqui, amazonas, casanare }
const dir = new URL('../src/ui/lugares/', import.meta.url)
mkdirSync(dir, { recursive: true })
const only = process.argv.slice(2)
for (const [id, draw] of Object.entries(LUGARES)) {
  if (only.length && !only.includes(id)) continue
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 400" width="600" height="800">${draw().flat(9).join('')}</svg>\n`
  writeFileSync(new URL(`${id}.svg`, dir), optimize(svg, { multipass: true, floatPrecision: 1 }).data)
  console.log(id, (svg.length / 1024).toFixed(1) + ' KB')
}
