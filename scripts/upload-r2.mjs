#!/usr/bin/env node
/**
 * Reproducible Cloudflare R2 Asset Uploader
 * Uploads all generated V3 5-Plane Shadowbox WebP layers and manifest.json to the
 * `shadowbox-cards-assets` Cloudflare R2 bucket via Wrangler CLI.
 *
 * Usage:
 *   ASSETS_DIR=./assets-local/v3-shadowbox npm run r2:upload
 */

import { readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

const BUCKET = process.env.R2_BUCKET || 'shadowbox-cards-assets';
const SOURCE_DIR = path.resolve(process.env.ASSETS_DIR || './assets-local/v3-shadowbox');
const R2_PREFIX = 'v3-shadowbox';
const CONCURRENCY = Number(process.env.R2_CONCURRENCY || 8);

async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await walk(full)));
    } else if (entry.isFile() && /\.(webp|json)$/i.test(entry.name)) {
      files.push(full);
    }
  }
  return files.sort();
}

function contentTypeFor(filePath) {
  if (filePath.endsWith('.webp')) return 'image/webp';
  if (filePath.endsWith('.json')) return 'application/json; charset=utf-8';
  return 'application/octet-stream';
}

async function main() {
  const dirStat = await stat(SOURCE_DIR).catch(() => null);
  if (!dirStat || !dirStat.isDirectory()) {
    console.error(`Source directory not found: ${SOURCE_DIR}`);
    console.error('Set ASSETS_DIR=/path/to/v3-shadowbox and re-run.');
    process.exit(1);
  }

  const files = await walk(SOURCE_DIR);
  console.log(`Uploading ${files.length} files from ${SOURCE_DIR} to R2 bucket "${BUCKET}"...`);

  let completed = 0;
  let idx = 0;

  async function worker() {
    while (idx < files.length) {
      const current = files[idx++];
      const rel = path.relative(SOURCE_DIR, current).split(path.sep).join('/');
      const key = `${R2_PREFIX}/${rel}`;
      const ct = contentTypeFor(current);
      const cacheControl = current.endsWith('.json')
        ? 'public, max-age=300, s-maxage=3600'
        : 'public, max-age=31536000, immutable';

      await execFileAsync('npx', [
        'wrangler',
        'r2',
        'object',
        'put',
        `${BUCKET}/${key}`,
        '--remote',
        '--file',
        current,
        '--content-type',
        ct,
        '--cache-control',
        cacheControl,
      ]);
      completed += 1;
      if (completed % 15 === 0 || completed === files.length) {
        console.log(`[${completed}/${files.length}] uploaded ${key}`);
      }
    }
  }

  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, files.length) }, () => worker()));
  console.log('Done! All R2 assets uploaded.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
