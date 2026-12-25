/**
 * Shadowbox Holo Cards — Cloudflare Worker Edge Entrypoint
 *
 * Full-Stack Cloudflare Architecture:
 * - Static SPA bundle served via Workers Static Assets (`env.ASSETS`) when deployed
 *   with Wrangler/CI, with automatic edge-cached Cloudflare R2 (`_site/`) delivery fallback.
 * - 147 5-Plane Shadowbox WebP layers streamed zero-egress from Cloudflare R2 (`env.CARD_ASSETS`).
 * - Global Cloudflare Edge Cache (`caches.default`) with immutable 1-year headers & ETag 304 support.
 * - Structured JSON observability logs & traces configured in `wrangler.jsonc`.
 */

const ASSET_PREFIX = '/assets/';
const ALLOWED_R2_PREFIX = 'v3-shadowbox/';
const SITE_R2_PREFIX = '_site/';
const IMMUTABLE_CACHE_CONTROL = 'public, max-age=31536000, immutable';
const HTML_CACHE_CONTROL = 'public, max-age=60, s-maxage=300';
const MANIFEST_CACHE_CONTROL = 'public, max-age=300, s-maxage=3600';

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

  const cache = caches.default;
  const cacheUrl = new URL(request.url);
  cacheUrl.search = '';
  const cacheKey = new Request(cacheUrl.toString(), { method: 'GET' });

  // 1. Check Cloudflare Edge Cache first (fast path, zero R2 read cost)
  if (request.method === 'GET') {
    const cached = await cache.match(cacheKey);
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
    'Cache-Control': object.httpMetadata?.cacheControl ?? cacheControl,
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

  ctx.waitUntil(
    cache.put(cacheKey, response.clone()).catch((err) => {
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
      // 1. Cloudflare R2-backed 5-Plane Shadowbox WebP layers
      if (pathname.startsWith(`${ASSET_PREFIX}${ALLOWED_R2_PREFIX}`)) {
        const cleanKey = sanitizeSubpath(pathname.slice(ASSET_PREFIX.length));
        if (!cleanKey || !cleanKey.startsWith(ALLOWED_R2_PREFIX)) {
          return new Response('Invalid Asset Path', { status: 400, headers: securityHeaders() });
        }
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

      // 2. Edge JSON API: manifest straight from R2
      if (pathname === '/api/manifest') {
        const res = await streamFromR2WithEdgeCache(
          request,
          env,
          ctx,
          'v3-shadowbox/manifest.json',
          MANIFEST_CACHE_CONTROL,
        );
        return res ?? new Response('Manifest Not Found', { status: 404, headers: securityHeaders() });
      }

      // 3. Edge JSON API: health & Cloudflare edge diagnostics
      if (pathname === '/api/health') {
        const manifestHead = await env.CARD_ASSETS.head('v3-shadowbox/manifest.json');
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

      // 4. Static SPA via Workers Static Assets binding (when present) or edge-cached R2 bundle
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
