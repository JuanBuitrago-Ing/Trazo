// Piezas de dibujo que comparten las portadas de lugares.
export const f = (n) => String(Math.round(n * 10) / 10)
export const range = (n) => Array.from({ length: n }, (_, i) => i)
export const rnd = (seed) => {
  let s = (seed * 7919) % 2147483647 || 1
  return () => ((s = (s * 16807) % 2147483647) / 2147483647)
}
export const line = (pts) => 'M' + pts.map(([x, y]) => `${f(x)} ${f(y)}`).join('L')
export const path = (d, fill, extra = '') => `<path d="${d}" fill="${fill}"${extra && ' ' + extra}/>`
export const poly = (pts, fill, extra) => path(line(pts) + 'Z', fill, extra)
export const stroke = (d, color, w, extra = '') => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${extra && ' ' + extra}/>`
export const rect = (x, y, w, h, fill, extra = '') => `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" fill="${fill}"${extra && ' ' + extra}/>`
export const circ = (x, y, r, fill, extra = '') => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${fill}"${extra && ' ' + extra}/>`
export const g = (attrs, ...kids) => `<g ${attrs}>${kids.flat(9).join('')}</g>`
export const use = (id, x, y, sx = 1, sy = Math.abs(sx), rot = 0) =>
  `<use href="#${id}" transform="translate(${f(x)} ${f(y)})${rot ? ` rotate(${f(rot)})` : ''}${sx === 1 && sy === 1 ? '' : ` scale(${+sx.toFixed(3)} ${+sy.toFixed(3)})`}"/>`
export const symbol = (id, ...kids) => `<g id="${id}">${kids.flat(9).join('')}</g>`
export const grad = (id, stops, dir = 'x1="0" y1="0" x2="0" y2="1"') =>
  `<linearGradient id="${id}" ${dir}>${stops.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a === undefined ? '' : ` stop-opacity="${a}"`}/>`).join('')}</linearGradient>`
export const glow = (id, stops) =>
  `<radialGradient id="${id}">${stops.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('')}</radialGradient>`

/** Quiebra una línea en tramos irregulares, como el filo de una montaña. */
export function rough(pts, amp, steps, r) {
  let out = pts
  for (let k = 0; k < steps; k++) {
    out = out.flatMap((p, i) => {
      if (!i) return [p]
      const q = out[i - 1]
      const t = 0.35 + r() * 0.3
      return [[q[0] + (p[0] - q[0]) * t, q[1] + (p[1] - q[1]) * t + (r() - 0.5) * amp], p]
    })
    amp *= 0.55
  }
  return out
}

/** Curva suave que pasa por los puntos. */
export function smooth(pts) {
  let d = `M${f(pts[0][0])} ${f(pts[0][1])}`
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] ?? p2
    d += `C${f(p1[0] + (p2[0] - p0[0]) / 6)} ${f(p1[1] + (p2[1] - p0[1]) / 6)} ${f(p2[0] - (p3[0] - p1[0]) / 6)} ${f(p2[1] - (p3[1] - p1[1]) / 6)} ${f(p2[0])} ${f(p2[1])}`
  }
  return d
}
export const hill = (pts, fill, extra) => path(smooth(pts) + 'V400H0Z', fill, extra)

/**
 * Montaña con roca, nieve y una cara en sombra por cada pico.
 * `peaks` son los puntos de la cresta; los marcados con `true` reciben sombra.
 */
export function mountain({ id, ridge, base, rock, rockLit, snow, shade, shadeOpacity = 0.35, snowline, seed, amp = 12, steps = 3, ribs = 16, drip = 26 }) {
  const r = rnd(seed)
  const crest = rough(ridge.map(([x, y]) => [x, y]), amp, steps, r)
  const [x0, x1] = [ridge[0][0], ridge.at(-1)[0]]
  const at = (x) => {
    const i = crest.findIndex((p) => p[0] >= x)
    if (i < 1) return crest[0][1]
    const [a, b] = [crest[i - 1], crest[i]]
    return a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0] || 1)
  }
  const body = line([...crest, [x1, base], [x0, base]]) + 'Z'
  const out = [`<clipPath id="${id}"><path d="${body}"/></clipPath>`]
  const inside = [path(body, rock)]
  // Vetas claras de la roca.
  for (let i = 0; i < ribs; i++) {
    const x = x0 + ((i + r()) / ribs) * (x1 - x0)
    const y = Math.max(at(x), snowline - 20) + r() * 24
    const w = 5 + r() * 12
    inside.push(poly([[x, y], [x - w * 0.4, y + 26 + r() * 20], [x - w * 1.6, y + 60 + r() * 50], [x - w * 2.6, y + 58 + r() * 40], [x - w, y + 20]], rockLit))
  }
  if (snow) {
    const edge = []
    const n = Math.round((x1 - x0) / 9)
    for (let i = 0; i <= n; i++) edge.push([x1 - (i / n) * (x1 - x0) + (r() - 0.5) * 5, snowline + (i % 2 ? r() * drip : -r() * drip * 0.7)])
    inside.push(poly([[x0, -10], [x1, -10], ...edge], snow))
    // Roca que asoma entre la nieve.
    for (let i = 0; i < ribs; i++) {
      const x = x0 + ((i + r()) / ribs) * (x1 - x0)
      const top = at(x)
      const y = top + 8 + r() * Math.max(4, snowline - top - 10)
      const h = 6 + r() * 16
      inside.push(poly([[x, y], [x + 2.5, y + h * 0.5], [x + 1, y + h], [x - 3, y + h * 1.2], [x - 2, y + h * 0.5]], rock))
    }
  }
  ridge.forEach(([x, y, lit], i) => {
    if (!lit) return
    const next = ridge[i + 1] ?? [x + 40, base]
    const spine = rough([[x, y - 4], [x + (r() - 0.6) * 16, y + (base - y) * 0.35], [x + (r() - 0.2) * 22, y + (base - y) * 0.7], [x + (r() - 0.3) * 30, base]], 0, 0, r)
      .flatMap((p, k, all) => k ? [[(p[0] + all[k - 1][0]) / 2 + (k % 2 ? 7 : -6), (p[1] + all[k - 1][1]) / 2], p] : [p])
    inside.push(poly([...spine, [next[0] + 8, base], [next[0] + 2, next[1] - 6]], shade, `opacity="${shadeOpacity}"`))
  })
  out.push(g(`clip-path="url(#${id})"`, inside))
  return out.join('')
}

const lens = (x, y, a, l, w) => {
  const [dx, dy] = [Math.cos(a), Math.sin(a)]
  const m = [x + dx * l * 0.55, y + dy * l * 0.55]
  return `M${f(x)} ${f(y)}Q${f(m[0] - dy * w)} ${f(m[1] + dx * w)} ${f(x + dx * l)} ${f(y + dy * l)}Q${f(m[0] + dy * w)} ${f(m[1] - dx * w)} ${f(x)} ${f(y)}Z`
}
export { lens }

/** Frailejón de unas 100 unidades, con el pie en 0,0. */
export function frailejon(id, { trunk, skirt, back, mid, front, flower, heart }, seed, tall = 58, blooms = 5) {
  const r = rnd(seed)
  const top = -tall
  const out = [path(`M-7 2C-6 ${top * 0.4} -7 ${top * 0.7} -5 ${top}H5C7 ${top * 0.7} 6 ${top * 0.4} 8 2Z`, trunk)]
  // Hojas secas que abrigan el tronco.
  const rows = Math.round(tall / 9)
  for (let k = 0; k < rows; k++) {
    const y = top + tall - 9 - k * 8.6
    const w = 9 + k * 0.9
    const pts = [[-w * 0.6, y - 9]]
    for (let i = 0; i <= 8; i++) pts.push([-w + (i / 8) * w * 2, y + (i % 2 ? 1 : 8 + r() * 4)])
    pts.push([w * 0.6, y - 9])
    out.push(poly(pts, skirt[k % skirt.length]))
  }
  const fan = (n, l, w, a0, a1, y) => range(n).map((i) => lens(0, y, a0 + ((a1 - a0) * i) / (n - 1) + (r() - 0.5) * 0.09, l * (0.9 + r() * 0.18), w)).join('')
  const P = Math.PI
  out.push(path(fan(15, 39, 5, -P - 0.62, 0.62, top), back))
  for (let i = 0; i < blooms; i++) {
    const a = -P / 2 + (i - (blooms - 1) / 2) * 0.4 + (r() - 0.5) * 0.1
    const l = 47 + r() * 9
    const [x, y] = [Math.cos(a) * l, top + Math.sin(a) * l]
    out.push(stroke(`M0 ${f(top)}Q${f(x * 0.3)} ${f(top - l * 0.6)} ${f(x)} ${f(y)}`, mid, 1.6))
    out.push(path(range(9).map((k) => lens(x, y, (k / 9) * P * 2, 5.6, 1.7)).join(''), flower), circ(x, y, 2.1, heart))
  }
  out.push(path(fan(13, 32, 5, -P - 0.4, 0.4, top - 1), mid))
  out.push(path(fan(9, 23, 4.6, -P - 0.1, 0.1, top - 1), front))
  return symbol(id, out)
}

/** Hoja de palma con sus folíolos, en un solo trazo. */
export function frond(x, y, a, len, droop, w = 0.3, n = 13) {
  const at = (t) => [x + Math.cos(a) * len * t, y + Math.sin(a) * len * t + droop * t * t]
  const side = (s) => range(n).map((i) => {
    const t = 0.1 + (i / n) * 0.9
    const [p, q] = [at(t), at(Math.min(1, t + 0.7 / n))]
    const h = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1
    const [tx, ty] = [(q[0] - p[0]) / h, (q[1] - p[1]) / h]
    const l = len * w * Math.sin(Math.PI * (0.16 + 0.78 * t))
    const tip = [p[0] + (-ty * s * 0.8 + tx * 0.75) * l, p[1] + (tx * s * 0.8 + ty * 0.75) * l + l * 0.22]
    return [p, tip, q]
  })
  const up = side(-1).flat()
  const down = side(1).reverse().flatMap((t) => t.reverse())
  return line([[x, y], ...up, at(1), ...down]) + 'Z'
}

/** Copa de palma de coco. */
export function crown(x, y, len, dark, light, seed, nut) {
  const n = len < 34 ? 7 : 11
  const r = rnd(seed)
  const out = []
  const set = (list, fill) => out.push(path(list.map(([a, d]) => frond(x, y, a, len * (0.9 + r() * 0.18), len * d, 0.3, n)).join(''), fill))
  set([[-2.75, 0.75], [-0.4, 0.75], [-1.9, 0.3], [-1.15, 0.3], [-3.3, 0.62], [0.16, 0.62]], dark)
  if (nut) for (const [dx, dy] of [[-3, 3], [3, 4], [0, 6]]) out.push(circ(x + dx, y + dy, len * 0.06, nut))
  out.push(circ(x, y - len * 0.02, len * 0.12, dark))
  set([[-3.02, 0.62], [-0.12, 0.62], [-2.35, 0.48], [-0.8, 0.48], [-1.5, 0.3]], light)
  return out.join('')
}
export function palm(x, y, tx, ty, w, len, { trunk, ring, dark, light, nut }, seed) {
  const bx = x + (tx - x) * 0.15, by = y + (ty - y) * 0.6
  const at = (t) => [(1 - t) ** 2 * x + 2 * t * (1 - t) * bx + t * t * tx, (1 - t) ** 2 * y + 2 * t * (1 - t) * by + t * t * ty]
  const rings = range(16).map((i) => {
    const [px, py] = at(i / 16)
    const hw = w * (0.5 - 0.17 * (i / 16))
    return `M${f(px - hw)} ${f(py)}L${f(px + hw)} ${f(py + 1)}`
  }).join('')
  return path(`M${f(x - w / 2)} ${f(y)}Q${f(bx - w * 0.4)} ${f(by)} ${f(tx - w * 0.3)} ${f(ty)}H${f(tx + w * 0.3)}Q${f(bx + w * 0.45)} ${f(by)} ${f(x + w / 2)} ${f(y)}Z`, trunk)
    + stroke(rings, ring, 0.9) + crown(tx, ty, len, dark, light, seed, nut)
}

/**
 * Follaje: copas redondas agrupadas, con luz arriba a la izquierda.
 * `bottom` es la base; con `taper` las puntas bajan, para islas y matorrales.
 */
export function foliage(x0, x1, y, size, fill, seed, { bottom = 400, taper = false, light, wave = 0.5 } = {}) {
  const r = rnd(seed)
  const ring = (x, cy, q) => `M${f(x - q)} ${f(cy)}a${f(q)} ${f(q)} 0 1 1 ${f(2 * q)} 0a${f(q)} ${f(q)} 0 1 1 ${f(-2 * q)} 0Z`
  let blobs = '', hi = ''
  const top = []
  for (let x = x0; x <= x1; x += size * (0.34 + r() * 0.2)) {
    const env = taper ? Math.sqrt(Math.sin(Math.PI * Math.min(1, Math.max(0, (x - x0) / (x1 - x0))))) : 1
    const q = size * (0.24 + r() * 0.2) * (taper ? 0.45 + 0.55 * env : 1)
    const cy = taper ? bottom - (bottom - y) * env - r() * size * wave * env : y - r() * size * wave
    top.push([x, cy])
    blobs += ring(x, cy, q)
    if (light && r() > 0.25) hi += ring(x - q * 0.2, cy - q * 0.2, q * 0.62) + ring(x + q * 0.5, cy + q * 0.7, q * 0.34)
  }
  return path(blobs + line([[top[0][0], bottom], ...top, [top.at(-1)[0], bottom]]) + 'Z', fill) + (hi ? path(hi, light) : '')
}

export const birds = (list, color, w = 1.6) => stroke(list.map(([x, y, s]) => `M${f(x - s)} ${f(y - s * 0.3)}q${f(s * 0.6)} ${f(-s * 0.4)} ${f(s)} ${f(s * 0.3)}q${f(s * 0.4)} ${f(-s * 0.7)} ${f(s)} ${f(-s * 0.3)}`).join(''), color, w)

/** Nube plana de imprenta, con base recta. */
export const cloud = (x, y, w, fill, extra) => path(`M${f(x)} ${f(y)}c${f(w * 0.02)} ${f(-w * 0.1)} ${f(w * 0.16)} ${f(-w * 0.12)} ${f(w * 0.22)} ${f(-w * 0.07)}c${f(w * 0.05)} ${f(-w * 0.15)} ${f(w * 0.27)} ${f(-w * 0.16)} ${f(w * 0.33)} ${f(-w * 0.03)}c${f(w * 0.09)} ${f(-w * 0.07)} ${f(w * 0.22)} ${f(-w * 0.03)} ${f(w * 0.22)} ${f(w * 0.05)}c${f(w * 0.1)} 0 ${f(w * 0.18)} ${f(w * 0.01)} ${f(w * 0.23)} ${f(w * 0.05)}Z`, fill, extra)
/** Banda de niebla con puntas afiladas. */
export const mist = (x, y, w, h, fill, extra) => path(`M${f(x)} ${f(y)}Q${f(x + w * 0.3)} ${f(y - h)} ${f(x + w * 0.55)} ${f(y - h * 0.4)}T${f(x + w)} ${f(y)}Q${f(x + w * 0.7)} ${f(y + h * 0.7)} ${f(x + w * 0.45)} ${f(y + h * 0.35)}T${f(x)} ${f(y)}Z`, fill, extra)
/** Matas de paja de páramo. */
export function grass(n, x0, x1, y0, y1, h, color, seed, w = 1.3) {
  const r = rnd(seed)
  return stroke(range(n).map(() => {
    const x = x0 + r() * (x1 - x0), y = y0 + r() * (y1 - y0), s = h * (0.6 + r() * 0.7)
    return `M${f(x - s * 0.45)} ${f(y - s * 0.8)}Q${f(x - s * 0.1)} ${f(y - s * 0.5)} ${f(x)} ${f(y)}Q${f(x)} ${f(y - s * 0.6)} ${f(x + s * 0.1)} ${f(y - s)}M${f(x)} ${f(y)}Q${f(x + s * 0.1)} ${f(y - s * 0.5)} ${f(x + s * 0.5)} ${f(y - s * 0.75)}`
  }).join(''), color, w)
}
/** Destellos horizontales del agua. */
export function ripples(n, x0, x1, y0, y1, color, seed, w = 1.6, max = 26) {
  const r = rnd(seed)
  return stroke(range(n).map((i) => {
    const t = (i + r()) / n
    const l = 4 + t * max * (0.4 + r() * 0.6)
    return `M${f(x0 + r() * (x1 - x0 - l))} ${f(y0 + t * (y1 - y0))}h${f(l)}`
  }).join(''), color, w)
}
