import { cpSync, mkdirSync } from 'node:fs';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

/** `vite build --mode demo` makes the static page used in the portfolio: same app, recorded meeting, no capture. */
export default defineConfig(({ mode }) => ({
  plugins: [react(), {
    // The demo never captures sound, so the speech worker stays out of it.
    name: 'demo-without-workers',
    generateBundle(_, bundle) { if (mode === 'demo') for (const f of Object.keys(bundle)) if (f.startsWith('assets/')) delete bundle[f]; },
    // In the portfolio every demo shares one copy of idioma.js, so only the dictionaries go along.
    transformIndexHtml: { order: 'pre', handler: (html: string) => (mode === 'demo' ? html.replace('"./idioma/idioma.js" data-dic="idioma/"', '"../_idioma/idioma.js"') : html) },
    closeBundle() { if (mode !== 'demo') return; mkdirSync('dist-demo/idioma', { recursive: true }); for (const l of ['en', 'es', 'zh']) cpSync(`public/idioma/${l}.js`, `dist-demo/idioma/${l}.js`); },
  }],
  base: './',
  publicDir: mode === 'demo' ? false : 'public',
  worker: { format: 'es' },
  server: { proxy: { '/api': 'http://127.0.0.1:8787' } },
  optimizeDeps: { exclude: ['@huggingface/transformers'] },
  build: { outDir: mode === 'demo' ? 'dist-demo' : 'dist', assetsInlineLimit: 0, chunkSizeWarningLimit: 3000, rollupOptions: { output: mode === 'demo' ? { entryFileNames: 'app.js', chunkFileNames: '[name].js', assetFileNames: '[name][extname]' } : {} } },
}));
