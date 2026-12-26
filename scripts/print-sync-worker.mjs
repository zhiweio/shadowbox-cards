// Ephemeral uploader. Deploy on its own workers.dev hostname only for the duration
// of the transfer. It has no public reads, delete operation or arbitrary key writes.
const manifest = 'v3-shadowbox/manifest.json'
const path =
  /^v3-shadowbox\/([a-z0-9-]+)\/card_(0[1-9]|[1-9][0-9]|[1-9][0-9]{2})_([a-z0-9]+)_(?:full|far|mid|near|fore|lineart|text)\.webp$/
const hex = (bytes) => Array.from(new Uint8Array(bytes), (n) => n.toString(16).padStart(2, '0')).join('')
const fail = (status) => new Response(null, { status })
const success = (object) => Response.json({ size: object.size, sha256: hex(object.checksums.sha256) })

export default {
  async fetch(request, env) {
    const token = request.headers.get('Authorization')
    if (!token || !env.EXPIRES || !(Date.now() < Number(env.EXPIRES))) return fail(403)
    const fingerprint = hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token)))
    if (fingerprint !== env.TOKEN_DIGEST) return fail(403)
    const key = new URL(request.url).pathname.slice(1)
    const bucket = env.CARD_ASSETS
    const isManifest = key === manifest
    if (isManifest && request.method === 'GET') {
      const current = await bucket.get(manifest)
      return current
        ? new Response(current.body, {
            headers: {
              ETag: current.httpEtag,
              'Content-Type': 'application/json',
              'Cache-Control': 'no-store',
            },
          })
        : fail(404)
    }
    if (request.method !== 'PUT') return fail(405)
    const digest = request.headers.get('X-Content-SHA256')
    const size = Number(request.headers.get('Content-Length'))
    if (!/^[a-f0-9]{64}$/.test(digest) || !(size > 0 && size < 8000000)) return fail(400)
    if (isManifest) {
      const etag = request.headers.get('If-Match')
      if (!etag || !/^"[0-9a-f-]+"$/.test(etag) || digest !== env.MANIFEST_DIGEST) return fail(412)
      const updated = await bucket.put(key, request.body, {
        onlyIf: { etagMatches: etag.slice(1, -1) },
        sha256: digest,
        httpMetadata: { contentType: 'application/json', cacheControl: 'public, max-age=300, s-maxage=3600' },
      })
      return updated ? success(updated) : fail(412)
    }
    const match = key.match(path)
    if (!match || match[3] !== env.VERSION) return fail(404)
    const slots = JSON.parse(env.SLOTS)[match[1]]
    if (!Array.isArray(slots) || !slots.includes(match[2])) return fail(404)
    if (request.headers.get('Content-Type') !== 'image/webp') return fail(415)
    const stored =
      (await bucket.head(key)) ??
      (await bucket.put(key, request.body, {
        onlyIf: new Headers({ 'If-None-Match': '*' }),
        sha256: digest,
        httpMetadata: { contentType: 'image/webp', cacheControl: 'public, max-age=31536000, immutable' },
      })) ??
      (await bucket.head(key))
    if (!stored?.checksums.sha256 || hex(stored.checksums.sha256) !== digest || size !== stored.size)
      return fail(409)
    return success(stored)
  },
}
