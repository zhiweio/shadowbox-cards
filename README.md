# Shadowbox Holo Cards · 5 平面 3D 视差全息闪卡

Interactive **5-Plane 3D Shadowbox Holographic Collectible Cards** & **3D Deformable Foil Booster Pack** experience built with **React 19 + Three.js + Custom GLSL3 + Web Audio Procedural Foley**, architected end-to-end on the **Cloudflare Developer Platform** (**Cloudflare Workers**, **Workers Static Assets**, **Cloudflare R2**, **Edge Cache API**, **Custom Domain**, and **Workers Observability**).

## Live Deployment

- **Primary Custom Domain**: https://cards.zhiweio.me
- **Workers Subdomain**: https://shadowbox-cards.zhiweio.workers.dev
- **Edge Health Endpoint**: https://cards.zhiweio.me/api/health

## Cloudflare Full-Stack Architecture

```text
Browser (WebGL3 Three.js + React 19 SPA)
   │
   ├── GET / & /assets/index-*.js|.css  ──▶ Cloudflare Workers Static Assets (Global Edge SPA)
   │
   ├── GET /assets/v3-shadowbox/*.webp  ──▶ Cloudflare Worker (`worker/index.ts`)
   │                                           ├── 1. Cloudflare Edge Cache (`caches.default`, 1-year immutable + ETag 304)
   │                                           └── 2. Zero-Egress Streaming R2 Binding (`env.CARD_ASSETS` → `shadowbox-cards-assets`)
   │
   └── GET /api/health & /api/manifest  ──▶ Cloudflare Edge JSON API + Workers Logs & Traces
```

- **Zero heavy binary textures in Git**: All 147 WebP 5-plane textures (`21 cards × 7 synchronized channels`) + `manifest.json` live in Cloudflare R2 (`shadowbox-cards-assets`) and stream same-origin through the Worker binding with immutable edge caching.
- **Same-Origin WebGL Textures**: Eliminates cross-origin CORS overhead and WebGL tainted canvas issues while keeping global TTFB ultra-low.

## Optical & Interaction Highlights

- **5-Plane 3D Shadowbox Parallax (`cardShaders.ts`)**:
  - `L1 far` (LaMa-reconstructed atmospheric sky + Voronoi starlight shimmer)
  - `L2 mid` (Depth-separated architectural backdrop)
  - `L3 hero` (100% original artwork pixels + **Face-Protected 24K Gold Foil Lineart Sweep**)
  - `L4 fore` (Extreme near counter-parallax floating petals, ribbons, film strips, prisms, sumi-e ink splashes)
  - `L5 text` (Zero-parallax luxury glass foil typography — toggleable live with `X`)
- **10 Curated Packs (21 Master Cards)**:
  - **3 All-Star 7-Card Packs**: `all-chase` (Sumi-e Ukiyo-e CHASE), `all-noir` (Obsidian Silk & Leather), `all-pure` (Morning White Silk)
  - **7 Character 3-Card Collector Boxes**: Yor Forger, Zhu Yuan, Trigger, Jane Doe, Evelyn, Belle, Hoshimi Miyabi
- **3D Foil Booster Pack + 6 Rip VFX Schemes + GEM MT 10 Slab + 2.38× Optical Loupe + 22-Cue Web Audio Foley**

## Project Structure

```text
shadowbox-cards/
├── worker/
│   └── index.ts                  # Cloudflare Worker (R2 streaming + Edge Cache + API)
├── src/
│   ├── main.tsx                  # Standalone SPA entrypoint
│   ├── App.tsx                   # Gallery / 3D Pack / SDK Playground shell
│   ├── styles/index.css          # Tailwind CSS v4 & typography styles
│   └── lib/parallax-cards/       # Self-contained WebGL3 Shadowbox & Booster Pack SDK
├── scripts/
│   └── upload-r2.mjs             # Reproducible Cloudflare R2 asset sync script
├── public/
│   ├── favicon.svg
│   └── manifest.webmanifest
├── wrangler.jsonc                # Workers + R2 + Static Assets + Observability config
├── vite.config.ts                # Vite + React + Tailwind v4 + @cloudflare/vite-plugin
└── .github/workflows/deploy.yml  # GitHub Actions CI/CD to Cloudflare Workers
```

## Local Development

```bash
npm install
npm run cf-typegen
npm run dev
```

## Deploy & Asset Sync

```bash
# 1. Sync local V3 WebP assets to Cloudflare R2
ASSETS_DIR=/path/to/v3-shadowbox npm run r2:upload

# 2. Build & deploy Worker + Static Assets
npm run deploy
```

## Keyboard Shortcuts

| Key | Action |
| :--- | :--- |
| `T` | Toggle Studio Theme (`暗夜展柜 Obsidian HDR` ↔ `白墙画廊 Gallery`) |
| `X` | Toggle Glass Foil Typography (`✦ 铭文` ↔ `纯画`) |
| `2` | Toggle `3D 全息` ↔ `纯 2D` comparison |
| `L` | Toggle `2.38×` Optical Jeweler's Loupe in 3D Inspect |
| `H` | Clean Recording Mode (hides UI chrome) |
| `M` | Mute / Unmute 22-Cue Procedural Foley Audio |
