# r14a Editorial Poster Series Integration Plan (`刊物海报特典`)

This document specifies the exact catalog, UI, and 3D Shadowbox layering contract for the **r14a Editorial Poster Series** (12 flagship characters, authorized Notion POSTER templates, generated with Google Flow `Nano Banana 3` at `2K`, `2:3` vertical aspect).

Machine-readable manifest: [poster-r14a-plan.json](../production/poster-r14a-plan.json)  
Prompt directory: `production/prompts/<packId>/<slot>.txt` (slot `101` for `yor`, slot `19` for the other 11 packs)

---

## 1. Lineup & Authorized Reference Mapping

| # | `packId` | Slot | Character | Title (CN / EN) | Issue Stamp | Notion Ref | Craft (`foilFinish` / `fxProfile`) |
| ---: | --- | :---: | --- | --- | --- | --- | --- |
| 1 | `gi-yelan` | `19` | 夜兰 · Yelan | 星轨手记 · Celestial Diary | `OBSERVATION NO. 001` | `ref_celestial.png` | `starlight` / `star-prism` |
| 2 | `gi-lauma` | `19` | 菈乌玛 · Lauma | 植物档案 · Botanical Archive | `SPECIMEN NO. 002` | `ref_botanical.png` | `etch` / `blossom-parade` |
| 3 | `gi-raiden-shogun` | `19` | 雷电将军 · Raiden Shogun | 静默频率 · Silent Frequency | `FREQUENCY NO. 003` | `ref_frequency.png` | `prism` / `neon-sweep` |
| 4 | `yor` | `101` | 约尔 · Yor Forger | 绯棘标本 · Crimson Herbarium | `SPECIMEN NO. 004` | `ref_botanical.png` | `chase-engraved` / `blossom-parade` |
| 5 | `nami` | `19` | 娜美 · Nami | 潮汐海图 · Pelagic Atlas | `CHART NO. 005` | `ref_celestial.png` | `enamel` / `sky-motes` |
| 6 | `gi-yae-miko` | `19` | 八重神子 · Yae Miko | 绯樱志异 · Sakura Monograph | `ARCHIVE NO. 006` | `ref_botanical.png` | `sparkle` / `blossom-parade` |
| 7 | `gi-mavuika` | `19` | 玛薇卡 · Mavuika | 烈阳子午 · Solar Meridian | `OBSERVATION NO. 007` | `ref_celestial.png` | `brushed-gold` / `golden-foil` |
| 8 | `gi-clorinde` | `19` | 克洛琳德 · Clorinde | 暮影时计 · Chronicle of Dusk | `CHRONO NO. 008` | `ref_frequency.png` | `etch` / `glass-clock` |
| 9 | `evelyn` | `19` | 伊芙琳 · Evelyn Chevalier | 夜曲总谱 · Nocturne Score | `FREQUENCY NO. 009` | `ref_frequency.png` | `qcsr` / `star-prism` |
| 10 | `janedoe` | `19` | 简·杜 · Jane Doe | 暗语密录 · Velvet Cipher | `DOSSIER NO. 010` | `ref_frequency.png` | `chase-engraved` / `vault-sparks` |
| 11 | `zhuyuan` | `19` | 朱鸢 · Zhu Yuan | 晴空测绘 · Horizon Telemetry | `SURVEY NO. 011` | `ref_celestial.png` | `prism` / `sky-motes` |
| 12 | `zzz-yanagi` | `19` | 月城柳 · Tsukishiro Yanagi | 翠茗时录 · Tea & Pendulum | `SPECIMEN NO. 012` | `ref_botanical.png` | `brushed-gold` / `glass-clock` |

---

## 2. Production & Catalog Contract (`category: 'poster'`)

### 2.1 Type System (`src/lib/parallax-cards/types.ts`)
Extend `CardCategory` with `'poster'`:
```ts
export type CardCategory = 'base' | 'editorial' | 'swim' | 'poster';
```

### 2.2 Production Scripts (`scripts/plan-prints.mjs`, `production/specials.json`, `scripts/print-index.mjs`)
1. **`production/specials.json`**: Append each of the 12 slots (`"19"`, or `"101"` for `yor`) as object entries mirroring `poster-r14a-plan.json`:
   ```json
   {
     "titleCn": "星轨手记",
     "titleEn": "Celestial Diary",
     "medium": "Editorial astronomical poster, silverpoint & cyan airbrush bars",
     "category": "poster",
     "styleIndex": 8,
     "foilFinish": "starlight",
     "fxProfile": "star-prism",
     "accentSecondary": "#5cd6f5"
   }
   ```
   *(Every `accent` in `poster-r14a-plan.json` matches the character's canonical roster `c.accent`, preserving `stage-prints.mjs` `validatePack()` parity while `accentSecondary` carries each poster's editorial gradient accent.)*
2. **`scripts/plan-prints.mjs`**:
   - Allow `'poster'` alongside `'editorial'` and `'swim'` in `buildDesigns()`.
   - Treat `category === 'poster'` as `rarity: 'CHASE'` (identical to `swim`).
   - Honor optional per-entry `foilFinish`, `fxProfile`, and `accentSecondary` overrides when present on object entries in `specials.json`, falling back to `styles[styleIdx]` when omitted.
   - `promptFromDesign()` already loads `production/prompts/<packId>/<slot>.txt` directly when present—no prompt template changes required.
3. **`scripts/print-index.mjs`**: Already emits `categories: rows.map((row) => row.category)` into `src/lib/printIndex.json`, so `'poster'` flows cleanly to the frontend with zero schema drift.

---

## 3. Theme Pack Metadata (`poster` · `P14`)

Register the 12-card flagship anthology as a first-class theme pack across the preset registries:

### 3.1 `src/lib/parallax-cards/presets/sevenPacksCatalog.ts`
- Add `'poster'` to `ParallaxPackId` and `PARALLAX_PACK_IDS`.
- Assemble `posterPrints` by selecting `card.category === 'poster'` in canonical editorial order (`gi-yelan`, `gi-lauma`, `gi-raiden-shogun`, `yor`, `nami`, `gi-yae-miko`, `gi-mavuika`, `gi-clorinde`, `evelyn`, `janedoe`, `zhuyuan`, `zzz-yanagi`).
- Add `PARALLAX_PACK_CATALOG.poster`:
  ```ts
  poster: {
    id: 'poster',
    group: 'theme',
    name: '刊物海报',
    shortLabel: '刊物海报',
    subtitle: '从星轨手记到翠茗时录，12 位旗舰角色刊物海报特典',
    cards: posterPrints,
    theme: {
      coverCardIndex: 0,
      coverEditions: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
      seriesCode: 'EDITORIAL POSTER · 12 EDITIONS',
      accentRose: '#357ed9',
      inkColor: '#101828',
      slabSeriesLabel: 'EDITORIAL POSTER',
      sealBadge: 'POSTER',
      hankoChar: '刊',
      cnSeriesLabel: '刊 物 海 报',
      defaultRipVfx: 'crystal',
    },
  }
  ```

### 3.2 `src/lib/parallax-cards/presets/packRegistry.ts`
Add `PACK_META_BY_ID.poster` (highest `dropOrder` to headline the Vault latest-drop shelf):
```ts
poster: {
  dropOrder: 170,
  editionCode: 'P14',
  releasedAt: '2026-12-27',
  subjectCn: '刊物海报',
  subjectEn: 'Editorial Poster',
  collection: '主题合集',
  keywords: [
    '海报', '刊物', '刊物海报', '特典', '标本', '星轨', '频率',
    'poster', 'editorial', 'monograph', 'herbarium', 'celestial', 'botanical', 'frequency',
  ],
  isLatestDrop: true,
}
```

### 3.3 `src/lib/parallax-cards/textures/packEditions.ts` & `src/components/Exhibition.tsx`
- In `PACK_EDITION_BY_ID`, assign `poster: 'ivory-atelier'` (ivory museum foil stock with `atelier-mat` architectural framing—echoing the bright editorial cotton/ivory paper stock of the 12 cards).
- In `Exhibition.tsx` (album deep-link), pass `&series=poster` when `pack.id === 'poster'` (generalizing the existing `pack.id === 'swim' ? '&series=swim' : ''` branch).

---

## 4. `PrintAlbum.tsx` Support for `series=poster`

Refactor the current binary `swim: boolean` state in `src/components/PrintAlbum.tsx` into a typed 3-way series discriminator:

```ts
type AlbumSeries = 'character' | 'swim' | 'poster';
```

1. **Ordered Series List**: Define `posterPackOrder` matching the 12-card editorial sequence (`order` 1..12) and build `posterPrints` by filtering `slotCategory(edition, index) === 'poster'`.
2. **Tabs (`seriesOptions`)**: Show `{ value: 'poster', label: '刊物海报' }` alongside `人物作品` and `泳装特典` whenever `posterPrints.length > 0`.
3. **URL Deep Linking & Sync**:
   - Parse `params.get('series')`: `'swim'` → `swimPrints`, `'poster'` → `posterPrints`, otherwise `'character'`.
   - Support direct links such as `/?view=prints&series=poster` and `/?view=prints&series=poster&pack=gi-yelan&card=19`.
   - On state change, write `url.searchParams.set('series', series)` when `series !== 'character'` and delete `series` when returning to `'character'`.
4. **Search & Navigation**:
   - Add `posterSearch = new Set(['海报', '刊物', '刊物海报', 'poster', 'editorial'])` alongside `swimSearch`.
   - Update heading quick-links (`拆包` / `主展厅`) to target `pack=poster` when `series === 'poster'`.
   - In the thumbnail grid (`edition-thumbs`), display `${e.name} ${e.slots[i]}` in `poster` series view and `'刊物海报'` as the slot caption in `character` view when `slotCategory(e, i) === 'poster'`. Set `data-series={series}` (keeping `data-swim={series === 'swim'}` for backward CSS compatibility in `src/styles/prints.css`).

---

## 5. Google Flow Generation & `process_shadowbox_v3.py` Bright-Paper Layering Tips

### 5.1 Google Flow (`Nano Banana 3`) Generation Rules
- Model: **Nano Banana 3**, resolution **2K**, aspect ratio **2:3** vertical, attaching the exact `notionRef` image (`ref_celestial.png`, `ref_botanical.png`, or `ref_frequency.png`) from `poster-r14a-plan.json`.
- **Zero-overlap safe bands**: Every prompt constrains the handwritten English title + small serif issue stamp into the **14%–32% vertical band from the top**, keeps hair/antlers/hats strictly below **top 13%**, and keeps lower focal silhouette above **bottom 15%**. After `2:3 → 5:7` vertical crop, this lands cleanly between the Shadowbox L5 glass top gold rule (`y = 87 / 1176 = 7.4%`, top scrim fades out by `11.5%`) and bottom gold rule (`y = 1051 / 1176 = 89.4%`, bottom scrim starts at `83.5%`).

### 5.2 Why `fit: "crop"` Beats `fit: "auto"` for Editorial Posters
In [process_shadowbox_v3.py](../scripts/process_shadowbox_v3.py) (`fit_artwork()`):
- A `2:3` raw poster (`ratio = 0.6667`) is narrower than the `5:7` (`840×1176`, `ratio = 0.7143`) Shadowbox canvas.
- Under `fit: "auto"` (the `plan-prints.mjs` root default), the artwork is scaled down to `~784×1176` (or smaller), leaving `~28px+` empty left/right borders that are filled by `cv2.remap` horizontal margin stretching + `inpaint_lama` side bleed. On an editorial poster, that **warps the crisp left/right outer rectangular gradient bars** and **kinks the hairline circular orbital/botanical/acoustic rings** exiting the side edges.
- Under **`fit: "crop"`**, `crop_to_card_aspect()` preserves **100% of the horizontal width untouched** (zero side stretching, zero LaMa border seams) and trims only `~6.67%` vertically. Tuning `topCropDivisor` (`3.4` default = `~1.96%` top / `~4.71%` bottom; `3.8–4.0` for Lauma's antlers, Clorinde's hat, and Zhu Yuan's ponytail = `~1.67%` top trim) keeps both outer bars razor-straight and both L5 typography margins completely clear.
- Set `"fit": "crop"` and per-card `"topCropDivisor"` in `production/frames/<packId>.json` for all 12 poster slots.

### 5.3 Bright-Paper L4 Counter-Parallax (`replaceFore: true` + `foreContours`)
In `extract_extreme_foreground_l4()`:
- Automatic L4 scores outer-frame pixels using `color_pop` (deviation from a `sigma=24` blur) and `chroma_spark = max(S*V, (V - 0.78)/0.22)`.
- Because pure white / warm ivory editorial paper has `V ≈ 0.96–1.0` across the entire outer frame, `chroma_spark` saturates near `1.0` along the high-contrast edge of the **outer rectangular gradient bars** and outer diagram arcs. Left on automatic mode, L4 frequently grabs chunks of the flat outer gradient bars—detaching them to `Z = +0.52` counter-parallax and leaving LaMa holes in L1!
- **Recommended workflow**: Set `"replaceFore": true` with hand-traced `"foreContours"` polygons in `production/frames/<packId>.json` after `preview-frames.py`. Keep the flat editorial graphic architecture (outer gradient bars, circular diagrams, monochrome technical sketches, handwritten title + issue stamp) cleanly anchored on **L1 far / L2 mid**, and lift **only** the small outer-corner floating accents listed in each card's `recommendedFraming.foreTargets` (petals, 4/8-point stars, swallows, butterflies, origami crane, crystal drops, tea leaves—strictly outside the 13px hero guard and face ellipse) into **L4 fore**.

### 5.4 Bright-Paper L3 Hero Mask, L1/L2 Inpainting & 24K Lineart QA
- **L3 (`near`) on White/Ivory Silk**: Start with `heroMask: "balanced"`. If sheer white/ivory silk sleeves or pale organza hems blend into the bright paper ground and drop out of Vision, switch to `heroMask: "union"` paired with `heroExclude` (to drop any grabbed gray diagram arcs) and `heroInclude` (for fine elements such as Lauma's antler forks, Yor's gold headband spikes, Yae Miko's ear ornaments, or Jane Doe's slender rat tail tip).
- **L1/L2 Typography Protection**: Because each prompt places the calligraphic title + issue stamp in open negative space strictly outside the character silhouette, `remove_mask = dilate(hero | fore, 17x17)` never touches the poster lettering—preserving razor-sharp editorial typography on L1/L2 with zero LaMa smudging.
- **24K Gold Foil Lineart & Sampled Palette**: `extract_face_protected_gold_lineart()` masks DoG+Sobel strictly to `hero_alpha` with face protection, so metallic foil catches only the couture folds, ink contours, and fine silver/gold chains—leaving the bright paper background clean and matte. `extract_palette_from_far()` naturally samples luminous white/ivory gallery tones for `bgTop`/`bgMid`/`bgBottom`.
