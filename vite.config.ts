import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

// ONE=1 — усе одним файлом (для перегляду за посиланням); звичайна збірка — для хостингу
const one = Boolean(process.env.ONE);
// адресу для картинки-прев'ю Vercel підставляє сам
const host = process.env.SITE_URL ?? (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : '');
const head: Plugin = { name: 'head', transformIndexHtml: { order: 'pre', handler: (html) => (one ? html.replace(/^<(meta property="og|meta name="twitter|link ).*\n/gm, '') : html.replaceAll('%SITE%', host)) } };

export default defineConfig({
  plugins: [head, react(), ...(one ? [viteSingleFile()] : [])], base: './', publicDir: one ? false : 'public', define: { __ONE__: JSON.stringify(one) },
  build: { target: 'es2022', chunkSizeWarningLimit: 1300, outDir: one ? 'dist-one' : 'dist', assetsInlineLimit: one ? 1e8 : 4096 },
});
