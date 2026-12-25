# Shadowbox Holo Cards

5-Plane 3D Shadowbox holographic collectible cards, deformable 3D foil booster packs, and a scalable character archive hosted on Cloudflare Workers and R2.

## Live deployment

- Custom domain: https://cards.zhiweio.me
- Workers subdomain: https://shadowbox-cards.zhiweio.workers.dev
- Edge health endpoint: https://cards.zhiweio.me/api/health

## Architecture

- Static SPA assets are served via Cloudflare Workers Static Assets (`env.ASSETS`) with an R2 fallback (`_site/`).
- 5-plane WebP textures (`far`, `mid`, `near`, `fore`, `lineart`, `text`, `full`) stream same-origin from Cloudflare R2 (`shadowbox-cards-assets`) through `worker/index.ts` with Cloudflare Edge Cache (`caches.default`) and immutable 1-year headers.
- Three main views share one top bar and floating capsule dock:
  - Showcase (`?view=cards`): unified WebGL3 gallery with 120Hz tilt physics, 180-degree flip, and 3D/2D comparison.
  - Unpack (`?view=pack`): 64×52 deformable 3D foil pack, 6 rip VFX schemes, cover carousel, corner edge peek, fake-out upgrade, and GEM MT 10 acrylic slab.
  - Vault (`?view=vault`): searchable, filterable archive of all character packs, curated compilations, and unique master cards built to scale across daily character drops.
- Command palette (`⌘K` or `/`) switches packs from any screen.
- Inspection room opens any card in a dedicated 3D viewer with slab encasing, 2.38× raycast loupe, 9 live foil craft overrides, and deck stepping.

## Adding a daily character pack

1. Upload the new character's 5-plane WebP layers to R2 under `v3-shadowbox/<pack-id>/` using `ASSETS_DIR=/path/to/v3-shadowbox npm run r2:upload`.
2. Register the deck in `src/lib/parallax-cards/presets/sevenPacksCatalog.ts` and add its release metadata (`dropOrder`, `editionCode`, `releasedAt`, `subjectCn`, `subjectEn`, `collection`, `keywords`) in `src/lib/parallax-cards/presets/packRegistry.ts`. The Vault latest-drop spotlight, pack grid, search palette, and unique card archive update automatically.

## Development and build

```bash
npm install
npm run cf-typegen
npm run dev
npm run check
npm run build
```

## Keyboard shortcuts

| Key | Action |
| :--- | :--- |
| `⌘K` or `/` | Open pack search palette |
| `[` / `]` | Step to previous or next pack |
| `T` | Switch between Obsidian dark vault and Alabaster gallery light |
| `2` | Toggle 5-plane 3D shadowbox and flat 2D comparison |
| `X` | Toggle glass surface gold typography |
| `L` | Toggle 2.38× optical loupe in Inspection room |
| `H` | Hide or restore interface chrome |
| `M` | Mute or unmute procedural Web Audio foley |
