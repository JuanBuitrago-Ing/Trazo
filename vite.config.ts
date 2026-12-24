import preact from '@preact/preset-vite'
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import type { Plugin } from 'vite'
import { defineConfig } from 'vitest/config'

const pdfjs = fileURLToPath(new URL('./node_modules/pdfjs-dist/', import.meta.url))
/** Letras estándar y descompresores que pdf.js pide al abrir ciertos PDF. */
const pdfFiles = new Map(
  ([['wasm', 'wasm', /^(jbig2|openjpeg|qcms_bg)\.wasm$/], ['fonts', 'standard_fonts', /\.(pfb|ttf)$/]] as const).flatMap(([to, from, test]) =>
    readdirSync(pdfjs + from).filter((f) => test.test(f)).map((f) => [`pdf/${to}/${f}`, `${pdfjs}${from}/${f}`] as const)),
)

function pdfAssets(): Plugin {
  return {
    name: 'trazo-pdf',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const file = pdfFiles.get((req.url ?? '').slice(1).split('?')[0])
        if (!file) return next()
        if (file.endsWith('.wasm')) res.setHeader('Content-Type', 'application/wasm')
        res.end(readFileSync(file))
      })
    },
    generateBundle() {
      for (const [fileName, path] of pdfFiles) this.emitFile({ type: 'asset', fileName, source: readFileSync(path) })
    },
  }
}

/** Genera `sw.js` con la lista de archivos, para que la app abra sin internet. */
function offline(): Plugin {
  return {
    name: 'trazo-offline',
    apply: 'build',
    generateBundle(_, bundle) {
      const files = ['./', 'manifest.webmanifest', 'icon.svg', 'icon-192.png', ...Object.keys(bundle).filter((f) => f !== 'index.html')]
      const hash = createHash('sha256')
      for (const [name, f] of Object.entries(bundle)) hash.update(name + (f.type === 'chunk' ? f.code : f.source))
      const version = hash.digest('hex').slice(0, 12)
      this.emitFile({
        type: 'asset',
        fileName: 'sw.js',
        source: `const CACHE = 'trazo-${version}'
const FILES = ${JSON.stringify(files)}
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()))
})
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((ks) => Promise.all(ks.filter((k) => k.startsWith('trazo-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()))
})
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url)
  if (e.request.method !== 'GET' || url.origin !== location.origin) return
  if (e.request.mode === 'navigate') {
    // Con internet se abre siempre la versión más nueva.
    e.respondWith(fetch(e.request).catch(() => caches.match('./', { ignoreVary: true })))
    return
  }
  e.respondWith(caches.match(e.request, { ignoreVary: true }).then((r) => r || fetch(e.request)))
})
`,
      })
    },
  }
}

const empty = fileURLToPath(new URL('./src/lib/stubs/empty.ts', import.meta.url))

export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [preact(), pdfAssets(), ...(mode === 'preview' ? [] : [offline()])],
  resolve: { alias: { html2canvas: empty, canvg: empty, dompurify: empty } },
  // El navegador de Huawei suele ir varias versiones detrás de Chrome.
  build: {
    target: 'chrome87', outDir: mode === 'preview' ? 'dist-preview' : 'dist',
    // La vista previa es un solo archivo: las portadas van adentro.
    assetsInlineLimit: mode === 'preview' ? (file) => file.endsWith('.svg') || undefined : undefined,
  },
  test: { include: ['tests/**/*.test.ts'] },
}))
