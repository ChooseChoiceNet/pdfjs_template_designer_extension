/**
 * Build of the VS Code / Cursor extension
 *   dist/extension.cjs        … the extension (Node; everything except vscode is bundled)
 *   dist/webview/webview.js   … the designer (React)
 *   dist/webview/webview.css
 *   dist/pdf.worker.min.mjs   … pdf.js worker for the preview
 *   dist/cmaps/               … pdf.js CMaps (to preview PDFs whose fonts are not embedded)
 *   dist/fonts/               … BIZ UDPGothic / BIZ UDPMincho (SIL OFL 1.1)
 */
import react from '@vitejs/plugin-react'
import { copyFileSync, mkdirSync, readdirSync, rmSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'vite'

const here = dirname(fileURLToPath(import.meta.url))
const root = join(here, '..', '..')
const dist = join(here, 'dist')
const require = createRequire(import.meta.url)

const alias = {
  '@pdfjs-template/core': join(root, 'packages/pdfjs-template/src/index.ts'),
  '@pdfjs-template/designer': join(root, 'packages/pdfjs-template-designer/src/index.ts'),
}

rmSync(dist, { recursive: true, force: true })

// Webview (a single ES module for the browser)
await build({
  configFile: false,
  root: here,
  publicDir: false,
  logLevel: 'warn',
  plugins: [react()],
  resolve: { alias },
  define: { 'process.env.NODE_ENV': JSON.stringify('production') },
  build: {
    outDir: join(dist, 'webview'),
    emptyOutDir: true,
    chunkSizeWarningLimit: 4000,
    lib: { entry: join(here, 'webview/main.tsx'), formats: ['es'], fileName: () => 'webview.js', cssFileName: 'webview' },
    rollupOptions: { output: { codeSplitting: false } },
  },
})

// The extension (Node, CommonJS)
await build({
  configFile: false,
  root: here,
  publicDir: false,
  logLevel: 'warn',
  resolve: { alias },
  ssr: { noExternal: true, target: 'node' },
  build: {
    outDir: dist,
    emptyOutDir: false,
    ssr: join(here, 'src/extension.ts'),
    target: 'node18',
    rollupOptions: {
      external: ['vscode'],
      output: { format: 'cjs', entryFileNames: 'extension.cjs', codeSplitting: false },
    },
  },
})

// pdf.js worker and fonts
copyFileSync(require.resolve('pdfjs-dist/build/pdf.worker.min.mjs', { paths: [root] }), join(dist, 'pdf.worker.min.mjs'))
// CMaps for previewing fonts that are not embedded
const cmaps = join(dirname(require.resolve('pdfjs-dist/package.json', { paths: [root] })), 'cmaps')
mkdirSync(join(dist, 'cmaps'), { recursive: true })
for (const f of readdirSync(cmaps)) copyFileSync(join(cmaps, f), join(dist, 'cmaps', f))
mkdirSync(join(dist, 'fonts'), { recursive: true })
for (const f of readdirSync(join(root, 'public/fonts')).filter((f) => /\.(ttf|otf|txt)$/i.test(f))) copyFileSync(join(root, 'public/fonts', f), join(dist, 'fonts', f))

console.log('built:', readdirSync(dist).join(', '))
