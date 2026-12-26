#!/usr/bin/env node
/**
 * Reproducible Cloudflare R2 Asset Uploader
 * Upload approved WebP layers only. Publish the manifest with publish-prints.mjs.
 *
 * Usage:
 *   ASSETS_DIR=./assets-local/edition12 npm run r2:upload
 */

import { readdir } from 'node:fs/promises';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { CARD_PREFIX, isActiveLayer } from '../src/lib/activeAssets.ts';

const execFileAsync = promisify(execFile);

const BUCKET = process.env.R2_BUCKET || 'shadowbox-cards-assets';
const CONCURRENCY = Number(process.env.R2_CONCURRENCY || 8);

async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await walk(full)));
    } else if (entry.isFile() && /\.webp$/i.test(entry.name)) {
      files.push(full);
    } else if (entry.name.toLowerCase() === 'manifest.json') {
      throw Error('Use scripts/publish-prints.mjs to publish a manifest.');
    }
  }
  return files.sort();
}

export async function planUploads(directory) {
  if (!directory) throw Error('Set ASSETS_DIR to a directory of reviewed card layers.');
  const root = path.resolve(directory);
  const uploads = [];
  for (const file of await walk(root)) {
    const pathname = CARD_PREFIX + path.relative(root, file).split(path.sep).join('/');
    if (isActiveLayer(pathname)) uploads.push({ file, key: pathname.slice('/assets/'.length) });
  }
  if (!uploads.length) throw Error('No published WebP layers found.');
  return uploads;
}

async function main() {
  if (!Number.isSafeInteger(CONCURRENCY) || CONCURRENCY < 1) {
    throw Error('R2_CONCURRENCY must be a positive integer.');
  }
  const files = await planUploads(process.env.ASSETS_DIR);
  console.log(`Uploading ${files.length} layers to R2 bucket "${BUCKET}"...`);

  let completed = 0;
  let idx = 0;

  async function worker() {
    while (idx < files.length) {
      const { file, key } = files[idx++];

      await execFileAsync('npx', [
        'wrangler',
        'r2',
        'object',
        'put',
        `${BUCKET}/${key}`,
        '--remote',
        '--file',
        file,
        '--content-type',
        'image/webp',
        '--cache-control',
        'public, max-age=31536000, immutable',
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

if (path.resolve(process.argv[1] ?? '') === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(err);
    process.exitCode = 1;
  });
}
