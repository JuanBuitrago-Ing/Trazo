// Pasa las portadas de src/ui/lugares/*.svg a imágenes ya pintadas, en tres tamaños, y hace las miniaturas de las láminas.
// Una tablet pinta un SVG de cien trazos cada vez que lo muestra; una imagen se pinta una sola vez.
// Uso: node scripts/portadas.mjs   (necesita Playwright; con PLAYWRIGHT=/ruta si no está en el proyecto)
import { createRequire } from 'node:module'
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT ?? 'playwright')
/** Ancho en píxeles y calidad: para escoger, para la estantería y para el cuaderno que se abre. */
const SIZES = { chica: [200, 0.86], media: [440, 0.88], grande: [960, 0.86] }

const browser = await chromium.launch()
const page = await browser.newPage()

async function paint(folder, target, sizes) {
  const from = new URL(`../src/ui/${folder}/`, import.meta.url)
  const to = new URL(`../src/ui/${target}/`, import.meta.url)
  mkdirSync(to, { recursive: true })
  for (const f of readdirSync(from).filter((f) => f.endsWith('.svg'))) {
    const svg = readFileSync(new URL(f, from), 'utf8')
    const [vw, vh] = svg.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/).slice(1).map(Number)
    for (const [name, [w, q]] of Object.entries(sizes)) {
      const data = await page.evaluate(async ([svg, w, h, q]) => {
        const img = new Image()
        img.src = URL.createObjectURL(new Blob([svg.replace(/<svg [^>]*>/, (t) => t.replace(/ (width|height)="[^"]*"/g, '').replace('<svg', `<svg width="${w}" height="${h}"`))], { type: 'image/svg+xml' }))
        await img.decode()
        const c = document.createElement('canvas')
        c.width = w
        c.height = h
        c.getContext('2d').drawImage(img, 0, 0, w, h)
        return c.toDataURL('image/webp', q).split(',')[1]
      }, [svg, w, Math.round((w * vh) / vw), q])
      writeFileSync(new URL(`${f.slice(0, -4)}${name && `-${name}`}.webp`, to), Buffer.from(data, 'base64'))
    }
  }
}

await paint('lugares', 'portadas', SIZES)
await paint('laminas', 'miniaturas', { '': [360, 0.86] })
await browser.close()
