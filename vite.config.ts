import { defineConfig, normalizePath, send, type Connect } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { cloudflare } from '@cloudflare/vite-plugin';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { CARD_PREFIX, MANIFEST_CACHE, isActiveLayer, isCardManifest } from './src/lib/activeAssets';

// Run before Cloudflare's run_worker_first middleware. Local R2 starts empty.
function serveCardArt({ middlewares }: { middlewares: Connect.Server }) {
  middlewares.use(async (req, res, next) => {
    const url = req.url?.split('?')[0];
    if (!url || (!url.startsWith(CARD_PREFIX) && !isCardManifest(url))) return next();
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { Allow: 'GET, HEAD' }).end();
      return;
    }

    try {
      if (isCardManifest(url)) {
        const response = await fetch('https://cards.zhiweio.me/api/manifest', {
          method: req.method,
          redirect: 'error',
        });
        if (!response.ok || !response.headers.get('content-type')?.startsWith('application/json')) {
          res.writeHead(response.status === 404 ? 404 : 502).end();
          return;
        }
        res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': MANIFEST_CACHE });
        res.end(req.method === 'HEAD' ? undefined : Buffer.from(await response.arrayBuffer()));
        return;
      }
      if (!isActiveLayer(url)) {
        res.writeHead(404, { 'Cache-Control': 'no-store' }).end();
        return;
      }
      const relative = url.slice(CARD_PREFIX.length);
      const archive = relative.startsWith('miyabi/') ? 'v3-shadowbox' : 'edition12';
      const file = path.join(__dirname, 'assets-local', archive, relative);
      let image = await readFile(file).catch(error => {
        if (error.code !== 'ENOENT') throw error;
      });
      if (!image) {
        const response = await fetch(`https://cards.zhiweio.me${url}`, { redirect: 'error' });
        if (!response.ok || response.headers.get('content-type') !== 'image/webp') {
          res.writeHead(response.status === 404 ? 404 : 502).end();
          return;
        }
        image = Buffer.from(await response.arrayBuffer());
      }
      send(req, res, image, 'image/webp', {});
    } catch (error) {
      next(error);
    }
  });
}

const printIndexPath = normalizePath(path.resolve(__dirname, 'src/lib/printIndex.json'));

export default defineConfig({
  server: {
    watch: { ignored: ['**/assets-local/**', '**/output/playwright/**', '**/production/**'] },
  },
  plugins: [
    {
      name: 'local-card-art',
      apply: 'serve',
      configureServer: serveCardArt,
      configurePreviewServer: serveCardArt,
    },
    {
      name: 'worker-print-index',
      apply: 'build',
      applyToEnvironment: env => env.name === 'worker',
      enforce: 'pre',
      transform(json, id) {
        if (id !== printIndexPath) return;
        // The Worker routes active layers by slot. Only the client renders the catalogue.
        const code = JSON.stringify(JSON.parse(json), ['editions', 'id', 'slots', 'version', 'versions']);
        return { code, map: null };
      },
    },
    react(),
    tailwindcss(),
    cloudflare({ viteEnvironment: { name: 'worker' } }),
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  environments: {
    worker: {
      build: {
        sourcemap: true,
      },
    },
  },
  build: {
    target: 'esnext',
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/three/build/three.core')) return 'three-core';
          if (id.includes('node_modules/three/')) return 'three-renderer';
          if (id.includes('node_modules/react')) return 'react-vendor';
        },
      },
    },
  },
});
