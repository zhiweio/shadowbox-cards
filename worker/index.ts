/**
 * Shadowbox Holo Cards — Cloudflare Worker Edge Entrypoint
 *
 * Full-Stack Cloudflare Architecture:
 * - Static SPA bundle served via Workers Static Assets (`env.ASSETS`) when deployed
 *   with Wrangler/CI, with automatic edge-cached Cloudflare R2 (`_site/`) delivery fallback.
 * - Published Shadowbox WebP layers streamed from Cloudflare R2 (`env.CARD_ASSETS`).
 * - Global Cloudflare Edge Cache (`caches.default`) with immutable 1-year headers & ETag 304 support.
 * - Structured JSON observability logs & traces configured in `wrangler.jsonc`.
 */

import { CARD_PREFIX, MANIFEST_CACHE, MANIFEST_KEY, isActiveLayer, isCardManifest } from '../src/lib/activeAssets';

const ASSET_PREFIX = '/assets/';
const SITE_R2_PREFIX = '_site/';
const IMMUTABLE_CACHE_CONTROL = 'public, max-age=31536000, immutable';
const HTML_CACHE_CONTROL = 'public, max-age=60, s-maxage=300';

const MIME_BY_EXT: Record<string, string> = {
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.woff2': 'font/woff2',
  '.ico': 'image/x-icon',
};

function sanitizeSubpath(raw: string): string | null {
  let decoded: string;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    return null;
  }
  const normalized = decoded.replace(/^\/+/, '');
  if (normalized.includes('..') || normalized.includes('\\') || normalized.includes('\0')) {
    return null;
  }
  return normalized;
}

function guessContentType(key: string): string {
  const dot = key.lastIndexOf('.');
  if (dot >= 0) {
    const ext = key.slice(dot).toLowerCase();
    if (ext in MIME_BY_EXT) return MIME_BY_EXT[ext];
  }
  return 'application/octet-stream';
}

function securityHeaders(extra?: Record<string, string>): Headers {
  return new Headers({
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    ...extra,
  });
}

async function streamFromR2WithEdgeCache(
  request: Request,
  env: Env,
  ctx: ExecutionContext,
  r2Key: string,
  cacheControl: string,
): Promise<Response | null> {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return new Response('Method Not Allowed', {
      status: 405,
      headers: securityHeaders({ Allow: 'GET, HEAD' }),
    });
  }

  // The mutable manifest has two public URLs. Both must bypass old edge entries.
  const manifest = r2Key === MANIFEST_KEY;
  const cacheUrl = new URL(request.url);
  cacheUrl.search = '';
  const cacheKey = new Request(cacheUrl.toString(), { method: 'GET' });

  // 1. Check Cloudflare Edge Cache first (fast path, zero R2 read cost)
  if (!manifest && request.method === 'GET') {
    const cached = await caches.default.match(cacheKey);
    if (cached) {
      const hitHeaders = new Headers(cached.headers);
      hitHeaders.set('X-Edge-Cache', 'HIT');
      return new Response(cached.body, {
        status: cached.status,
        statusText: cached.statusText,
        headers: hitHeaders,
      });
    }
  }

  // 2. Stream directly from Cloudflare R2 binding (never buffers body in Worker memory)
  const object =
    request.method === 'HEAD'
      ? await env.CARD_ASSETS.head(r2Key)
      : await env.CARD_ASSETS.get(r2Key, { onlyIf: request.headers });

  if (!object) {
    return null;
  }

  const headers = securityHeaders({
    'Content-Type': object.httpMetadata?.contentType ?? guessContentType(r2Key),
    'Cache-Control': manifest ? MANIFEST_CACHE : object.httpMetadata?.cacheControl ?? cacheControl,
    ETag: object.httpEtag,
    'Cross-Origin-Resource-Policy': 'same-origin',
    'X-Asset-Storage': 'cloudflare-r2',
    'X-Edge-Cache': 'MISS',
  });

  if (typeof object.size === 'number') {
    headers.set('Content-Length', String(object.size));
  }

  if (request.method === 'GET' && !('body' in object)) {
    return new Response(null, { status: 304, headers });
  }

  if (request.method === 'HEAD') {
    return new Response(null, { status: 200, headers });
  }

  const response = new Response((object as R2ObjectBody).body, { status: 200, headers });
  if (manifest) return response;

  ctx.waitUntil(
    caches.default.put(cacheKey, response.clone()).catch((err) => {
      console.error(
        JSON.stringify({
          event: 'edge_cache_put_error',
          key: r2Key,
          error: err instanceof Error ? err.message : String(err),
        }),
      );
    }),
  );

  return response;
}

async function handleR2SpaFallback(
  request: Request,
  env: Env,
  ctx: ExecutionContext,
  pathname: string,
): Promise<Response> {
  const cleanPath = sanitizeSubpath(pathname === '/' ? 'index.html' : pathname);
  if (!cleanPath) {
    return new Response('Bad Request', { status: 400, headers: securityHeaders() });
  }

  const isHashedClientAsset = cleanPath.startsWith('assets/') || cleanPath.startsWith('fonts/');
  const cacheControl = isHashedClientAsset ? IMMUTABLE_CACHE_CONTROL : HTML_CACHE_CONTROL;

  const exact = await streamFromR2WithEdgeCache(
    request,
    env,
    ctx,
    `${SITE_R2_PREFIX}${cleanPath}`,
    cacheControl,
  );
  if (exact) return exact;

  // Missing static file with an explicit extension should return 404, not index.html
  if (/\.[a-z0-9]{1,12}$/i.test(cleanPath)) {
    return new Response('Not Found', { status: 404, headers: securityHeaders() });
  }

  // SPA navigation fallback -> _site/index.html
  const indexUrl = new URL('/index.html', request.url);
  const indexReq = new Request(indexUrl.toString(), {
    method: request.method,
    headers: request.headers,
  });
  const spaHtml = await streamFromR2WithEdgeCache(
    indexReq,
    env,
    ctx,
    `${SITE_R2_PREFIX}index.html`,
    HTML_CACHE_CONTROL,
  );
  if (spaHtml) return spaHtml;

  return new Response('Not Found', { status: 404, headers: securityHeaders() });
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    const { pathname } = url;

    try {
      if (isCardManifest(pathname)) {
        const res = await streamFromR2WithEdgeCache(request, env, ctx, MANIFEST_KEY, MANIFEST_CACHE);
        return res ?? new Response('Manifest Not Found', { status: 404, headers: securityHeaders() });
      }

      if (pathname.startsWith(CARD_PREFIX)) {
        if (!isActiveLayer(pathname)) {
          return new Response('Asset Not Found', {
            status: 404,
            headers: securityHeaders({ 'Cache-Control': 'no-store' }),
          });
        }
        const cleanKey = pathname.slice(ASSET_PREFIX.length);
        const assetRes = await streamFromR2WithEdgeCache(
          request,
          env,
          ctx,
          cleanKey,
          IMMUTABLE_CACHE_CONTROL,
        );
        if (assetRes) return assetRes;

        console.log(
          JSON.stringify({
            event: 'r2_asset_miss',
            key: cleanKey,
            colo: request.cf?.colo ?? 'unknown',
          }),
        );
        return new Response('Asset Not Found', {
          status: 404,
          headers: securityHeaders({ 'Cache-Control': 'public, max-age=60' }),
        });
      }

      if (pathname === '/api/health') {
        const manifestHead = await env.CARD_ASSETS.head(MANIFEST_KEY);
        const payload = {
          status: 'ok',
          service: 'shadowbox-cards',
          runtime: 'cloudflare-workers',
          storage: 'cloudflare-r2',
          r2Ready: manifestHead !== null,
          manifestBytes: manifestHead?.size ?? 0,
          edgeColo: request.cf?.colo ?? 'unknown',
          timestamp: new Date().toISOString(),
        };
        return new Response(JSON.stringify(payload), {
          status: 200,
          headers: securityHeaders({
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'no-store',
          }),
        });
      }

      // Static SPA via Workers Static Assets binding (when present) or edge-cached R2 bundle
      if (env.ASSETS && typeof env.ASSETS.fetch === 'function') {
        return await env.ASSETS.fetch(request);
      }

      return await handleR2SpaFallback(request, env, ctx, pathname);
    } catch (err) {
      console.error(
        JSON.stringify({
          event: 'worker_unhandled_error',
          method: request.method,
          pathname,
          colo: request.cf?.colo ?? 'unknown',
          error: err instanceof Error ? err.message : String(err),
        }),
      );
      return new Response(JSON.stringify({ error: 'Internal Server Error' }), {
        status: 500,
        headers: securityHeaders({ 'Content-Type': 'application/json; charset=utf-8' }),
      });
    }
  },
} satisfies ExportedHandler<Env>;
