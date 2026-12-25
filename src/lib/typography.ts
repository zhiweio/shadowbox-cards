/**
 * Micro-Typography & Audit Utilities (better-typography + typography-audit)
 *
 * Ensures consistent CJK/Latin punctuation hygiene, non-breaking unit pairs,
 * smart corner brackets / curly quotes, true ellipses, and modular scale metadata.
 */

const CJK_RE = /[\u3400-\u9FFF\uF900-\uFAFF]/;

/**
 * Normalizes dynamic UI/editorial copy according to `better-typography`:
 * - `...` -> `…` (true horizontal ellipsis)
 * - `--`  -> `—` (em dash)
 * - `"x"` -> `「x」` in Chinese copy, `“x”` in Latin copy
 * - `2.38x` -> `2.38×` (true multiplication sign)
 * - Glues numbers and short CJK/Latin units with U+00A0 so lines never orphan units
 */
export function formatMicroCopy(raw: string): string {
  if (!raw) return raw;
  const hasCjk = CJK_RE.test(raw);
  let out = raw
    .replace(/\.\.\./g, '…')
    .replace(/--/g, '—')
    .replace(/(\d+(?:\.\d+)?)x\b/gi, '$1×');

  if (hasCjk) {
    out = out.replace(/"([^"]+)"/g, '「$1」');
  } else {
    out = out.replace(/"([^"]+)"/g, '“$1”');
  }

  // Non-breaking glue between numbers and short units / counters
  out = out
    .replace(/(\d)\s+(Hz|px|ms|张|套|组|平面|面|卡|连|层)/g, '$1\u00A0$2')
    .replace(/\b(NO\.)\s*(\d+)/gi, '$1$2');

  return out;
}

/**
 * Splits a card title of the form `主标题 · 副标题` cleanly without orphan separators.
 */
export function splitCardTitle(title: string): { primary: string; secondary: string } {
  const parts = title.split('·');
  const primary = formatMicroCopy((parts[0] ?? title).trim());
  const secondary = formatMicroCopy(parts.slice(1).join(' · ').trim());
  return { primary, secondary };
}

/**
 * Minor Third (1.200) Modular Scale specification (shared by tokens.css & Craft Atelier audit card).
 */
export const MODULAR_TYPE_SCALE = [
  { token: '--type-4', label: 'Hero Display', ratioStep: '+5/+6', size: '32–44px', role: '展馆主标题 · 切片衬线' },
  { token: '--type-3', label: 'Spotlight Title', ratioStep: '+3/+4', size: '24–30px', role: '焦点卡包 / 单卡标题' },
  { token: '--type-2', label: 'Placard / Brand', ratioStep: '+2', size: '20px', role: '品牌字标 / 展签衬线' },
  { token: '--type-1', label: 'Section Heading', ratioStep: '+1', size: '17px', role: '卡片与模块小标题' },
  { token: '--type-0', label: 'Base Body / UI', ratioStep: '0 (1.0×)', size: '14px', role: '正文阅读与核心控件' },
  { token: '--type--1', label: 'Meta / Caption', ratioStep: '−1', size: '12px', role: '编号、参数与胶囊标签' },
  { token: '--type--2', label: 'Micro / Vernier', ratioStep: '−2', size: '11px', role: '快捷键、光学刻度与印记' },
] as const;

export const COMPOSITE_FONT_RECIPES = [
  {
    family: 'Shadowbox Display',
    cnName: '合成典藏衬线体',
    cssVar: 'var(--font-display)',
    layers: [
      { range: 'Latin A–Z / 0–9', source: 'Bodoni Moda Variable (opsz 6–96)', adjust: 'size-adjust 103%' },
      { range: 'Symbols & · × — “” …', source: 'Cormorant Garamond Italic', adjust: 'size-adjust 110%' },
      { range: 'CJK 汉字', source: 'Noto Serif SC / Songti SC', adjust: '光学基线对齐' },
    ],
  },
  {
    family: 'Shadowbox Sans',
    cnName: '合成展馆无衬线体',
    cssVar: 'var(--font-sans)',
    layers: [
      { range: 'Latin UI / Prose', source: 'Instrument Sans Variable', adjust: 'size-adjust 100%' },
      { range: 'Numerals 0–9 % ×', source: 'Inter Variable (tnum)', adjust: 'size-adjust 98%' },
      { range: 'CJK 正文', source: 'Noto Sans SC / PingFang SC', adjust: 'autospace + trim-start' },
    ],
  },
  {
    family: 'Shadowbox Mono',
    cnName: '合成光学刻度等宽体',
    cssVar: 'var(--font-mono)',
    layers: [
      { range: 'Serials / Zoom / Kbd', source: 'JetBrains Mono Variable', adjust: 'size-adjust 94% · zero' },
    ],
  },
] as const;
