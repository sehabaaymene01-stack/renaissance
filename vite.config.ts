import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'

const pkg = JSON.parse(readFileSync('package.json', 'utf8'))
/** Génère sw.js avec la liste exacte des fichiers de l'application : aucune donnée personnelle n'y est mise en cache. */
function serviceWorker(): Plugin {
  return {
    name: 'renaissance-sw', apply: 'build',
    generateBundle(_, bundle) {
      const files = Object.keys(bundle).filter(f => !f.endsWith('.map') && !/\.woff$/.test(f)).concat('index.html', 'manifest.webmanifest', 'icon.svg', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png')
      const h = createHash('sha256'); for (const f of Object.keys(bundle).sort()) { const b = bundle[f]; h.update(f).update(b.type === 'chunk' ? b.code : b.source) }
      const list = [...new Set(files)].sort()
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: readFileSync('src/sw.js', 'utf8').replace('__VERSION__', h.digest('hex').slice(0, 12)).replace('__FILES__', JSON.stringify(list)) })
    },
  }
}
export default defineConfig({
  base: './',
  plugins: [react(), serviceWorker()],
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  server: { port: 5173, strictPort: true, watch: { ignored: ['**/src-tauri/**'] } },
  build: { target: ['es2022', 'safari16.4'], chunkSizeWarningLimit: 700 },
  // @ts-expect-error configuration lue par Vitest
  test: { include: ['tests/**/*.test.ts'], environment: 'node', testTimeout: 60000, hookTimeout: 60000 },
})
