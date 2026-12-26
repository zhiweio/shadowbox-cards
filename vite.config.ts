import { defineConfig, send, type Connect } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { cloudflare } from '@cloudflare/vite-plugin';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

// Run before Cloudflare's run_worker_first middleware. Local R2 starts empty.
function serveCardArt({ middlewares }: { middlewares: Connect.Server }) {
  middlewares.use(async (req, res, next) => {
    const url = req.url?.split('?')[0];
    if (!url || !/^\/assets\/v3-shadowbox\/[\w-]+\/[\w-]+\.webp$/.test(url)) return next();
    if (req.method !== 'GET' && req.method !== 'HEAD') return next();

    try {
      const file = url.includes('_r12')
        ? path.join(__dirname, 'assets-local/edition12', url.slice('/assets/v3-shadowbox/'.length))
        : path.join(__dirname, 'assets-local', url.slice('/assets/'.length));
      let image = await readFile(file).catch(error => {
        if (error.code !== 'ENOENT') throw error;
      });
      if (!image) {
        const response = await fetch(`https://cards.zhiweio.me${url}`);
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
