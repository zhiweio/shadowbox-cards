import { existsSync, readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { styles } from '../production/styles.mjs'
import { createHash } from 'node:crypto'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const read = (file) => JSON.parse(readFileSync(file, 'utf8'))
const techniques = read('production/techniques.json')
const specials = read('production/specials.json')
const withheld = read('production/withheld.json')
const classic = {
  nami: 'NM',
  yor: 'YC',
  miyabi: 'MY',
  zhuyuan: 'ZY',
  belle: 'BL',
  trigger: 'TG',
  evelyn: 'EV',
  janedoe: 'JD',
}
const tailoring = {
  ...read('production/tailoring-zenless.json'),
  ...read('production/tailoring-genshin.json'),
}
const sets = [
  ['classics', '', ''],
  ['zenless', 'Zenless Zone Zero', '绝区零'],
  ['genshin', 'Genshin Impact', '原神'],
]
export const roster = sets.flatMap(([set, work, collection]) => {
  const ages =
    set === 'classics'
      ? { nami: ['adult'], yor: ['adult'] }
      : read('production/rosters/age-' + set + '.json')
  const list = read('production/rosters/' + set + '.json').characters
  if (list.length !== Object.keys(ages).length) throw Error('Age review missing in ' + set)
  return list.map((c) => {
    const category = ages[c.id]?.[0]
    if (!['standard', 'adult', 'exclude'].includes(category)) throw Error('Check age category of ' + c.id)
    const prefix =
      classic[c.id] ??
      (set === 'genshin' ? 'G' : 'Z') +
        createHash('sha256').update(c.id).digest('hex').slice(0, 4).toUpperCase()
    return { work, collection, ...c, prefix, category }
  })
})
export const deferred = roster.filter((c) => c.category === 'standard')
export const subjects = roster.filter((c) => c.category === 'adult')
export const edition = subjects.filter((c) => specials[c.id])
if (edition.length !== Object.keys(specials).length) throw Error('Unexpected subject in special edition')
function distinct(rows, key) {
  if (new Set(rows.map((c) => c[key])).size !== rows.length) throw Error('Duplicate ' + key)
}
for (const key of ['id', 'prefix', 'cn', 'en', 'seal']) distinct(subjects, key)
const numbered = (i) => String(i + 1).padStart(2, '0')
export const SWIM_STYLE_INDICES = [2, 5, 8, 11]

export function formatSlot(slot) {
  const text = typeof slot === 'number' ? String(slot) : String(slot ?? '').trim()
  if (!/^[1-9]\d{0,2}$|^0[1-9]$/.test(text)) throw Error('Invalid slot ' + JSON.stringify(slot))
  const n = Number(text)
  if (!Number.isSafeInteger(n) || n < 1 || n > 999) throw Error('Invalid slot ' + JSON.stringify(slot))
  return String(n).padStart(2, '0')
}

export function compareSlot(a, b) {
  return Number(a) - Number(b)
}

const fullText = (c, slot) => 'production/prompts/' + c.id + '/' + slot + '.txt'
const series = new Map()
const seriesMap = new Map()

export function buildDesigns(c, dir, extra = {}, hasPromptFile = (slot) => existsSync(fullText(c, slot))) {
  if (Object.keys(dir).length !== styles.length) throw Error(c.id + ' needs twelve designs')
  const baseSlots = styles.map((_, i) => numbered(i))
  const extraKeys = Object.keys(extra)
  for (const key of extraKeys) {
    const normalized = formatSlot(key)
    if (normalized !== key || Number(key) <= styles.length) throw Error('Invalid extra slot ' + c.id + '/' + key)
  }
  const slots = [...baseSlots, ...extraKeys.sort(compareSlot)]
  const cards = slots.map((slot) => {
    const slotNum = Number(slot)
    const isBase = slotNum <= styles.length
    const rawEntry = isBase ? dir[slot] : extra[slot]
    if (!rawEntry) throw Error('Incomplete design ' + c.id + '/' + slot)

    if (!isBase && !Array.isArray(rawEntry) && typeof rawEntry === 'object') {
      const {
        titleCn,
        titleEn,
        medium,
        category,
        styleIndex,
        provenance,
        foilFinish,
        fxProfile,
        accentSecondary,
        typographyTheme,
        parallaxDepth,
      } = rawEntry
      if (!['editorial', 'swim', 'poster'].includes(category))
        throw Error('Invalid category ' + c.id + '/' + slot + ': ' + category)
      if (!titleCn || !titleEn || !medium || !hasPromptFile(slot))
        throw Error('Incomplete design ' + c.id + '/' + slot)
      const isSwim = category === 'swim'
      const isPoster = category === 'poster'
      const styleIdx =
        Number.isInteger(styleIndex)
          ? styleIndex
          : isSwim
            ? SWIM_STYLE_INDICES[slotNum % SWIM_STYLE_INDICES.length]
            : (slotNum - 14 + styles.length * 100) % styles.length
      const s = styles[styleIdx]
      if (!s) throw Error('Invalid styleIndex ' + c.id + '/' + slot)
      const rarity = isSwim || isPoster ? 'CHASE' : s.rarity
      const treatment = isSwim ? styles[SWIM_STYLE_INDICES[slotNum % SWIM_STYLE_INDICES.length]] : s
      const resolvedTypographyTheme = typographyTheme ?? (isPoster ? 'editorial-light' : undefined)
      const resolvedParallaxDepth = parallaxDepth ?? (isPoster ? 1.55 : undefined)
      return {
        slot,
        category,
        medium,
        scene: '',
        process: '',
        titleCn,
        titleEn,
        rarity,
        fx: fxProfile ?? treatment.fx,
        foil: foilFinish ?? (isSwim ? 'chase-engraved' : treatment.foil),
        accent: accentSecondary ?? treatment.accent,
        ...(provenance ? { provenance } : {}),
        ...(resolvedTypographyTheme ? { typographyTheme: resolvedTypographyTheme } : {}),
        ...(resolvedParallaxDepth !== undefined ? { parallaxDepth: resolvedParallaxDepth } : {}),
      }
    }

    const baseStyle = isBase
      ? styles[slotNum - 1]
      : styles[slot === '13' ? 8 : (slotNum - 14 + styles.length * 100) % styles.length]
    const [titleCn, titleEn, key, scene, originalSlot] = rawEntry ?? []
    const originalStyle = originalSlot ? styles[Number(originalSlot) - 1] : baseStyle
    const [medium, process] = key === 'original' ? [originalStyle.medium, ''] : (techniques[key] ?? [])
    if (
      !titleCn ||
      !titleEn ||
      !medium ||
      !((scene?.length >= 95 && process) || hasPromptFile(slot))
    )
      throw Error('Incomplete design ' + c.id + '/' + slot)
    if (scene && hasPromptFile(slot)) throw Error('Conflicting briefs ' + c.id + '/' + slot)
    const treatment = process ? styles[(Number(key) - 1) % styles.length] : originalStyle
    const category = isBase ? 'base' : slot === '13' ? 'swim' : 'editorial'
    return {
      slot,
      category,
      medium,
      scene,
      process,
      titleCn,
      titleEn,
      rarity: baseStyle.rarity,
      fx: treatment.fx,
      foil: treatment.foil,
      accent: treatment.accent,
    }
  })
  for (const key of ['titleCn', 'titleEn', 'medium']) distinct(cards, key)
  return cards
}

export function designs(c) {
  if (!subjects.some((s) => s.id === c.id)) throw Error('Outside print edition: ' + c.id)
  if (series.has(c.id)) return series.get(c.id)
  const dir = read('production/directions/' + c.id + '.json')
  const extra = specials[c.id] ?? {}
  const cards = buildDesigns(c, dir, extra)
  series.set(c.id, cards)
  seriesMap.set(c.id, new Map(cards.map((card) => [card.slot, card])))
  return cards
}

export function findDesign(c, slot) {
  designs(c)
  const key = formatSlot(slot)
  const card = seriesMap.get(c.id)?.get(key)
  if (!card) throw Error('Unknown slot ' + c.id + '/' + key)
  return card
}

export function spec(c) {
  const frameFile = 'production/frames/' + c.id + '.json'
  const frames = existsSync(frameFile) ? read(frameFile) : {}
  const rows = designs(c)
  const validSlots = new Set(rows.map((row) => row.slot))
  if (Object.keys(frames).some((slot) => !validSlots.has(slot)))
    throw Error('Invalid slot ' + frameFile)
  return {
    packId: c.id,
    series: c.en.toUpperCase(),
    seriesCn: c.cn,
    seriesCode: c.work.toUpperCase() + ' · ' + c.en.toUpperCase(),
    slabSeriesLabel: c.en.toUpperCase(),
    sealBadge: c.prefix,
    hankoChar: c.seal[0],
    cnSeriesLabel: [...c.seal].join(' '),
    faction: c.work.toUpperCase() + ' · ' + c.en.toUpperCase(),
    accent: c.accent,
    defaultRipVfx: 'crystal',
    fit: 'auto',
    headBandFrac: [0.05, 0.19],
    cards: rows
      .filter((row) => !withheld[c.id]?.[row.slot])
      .map((s) => ({
        slot: s.slot,
        code: c.prefix + '-' + s.slot + (s.rarity === 'CHASE' ? '-EX' : ''),
        titleCn: s.titleCn,
        titleEn: s.titleEn.toUpperCase(),
        subtitle: c.cn + ' · ' + s.medium + ' · ' + s.titleCn,
        rarity: s.rarity,
        accent: c.accent,
        accentSecondary: s.accent,
        fxProfile: s.fx,
        foilFinish: s.foil,
        ...(s.typographyTheme ? { typographyTheme: s.typographyTheme } : {}),
        ...(s.parallaxDepth !== undefined ? { parallaxDepth: s.parallaxDepth } : {}),
        ...frames[s.slot],
      })),
  }
}

export function promptFromDesign(c, d, readFullText = (slot) => {
  const file = fullText(c, slot)
  return existsSync(file) ? readFileSync(file, 'utf8').trim() : null
}) {
  const external = readFullText(d.slot)
  if (external !== null) return external
  if (Number(d.slot) > 12) {
    const swim = d.category === 'swim'
    return [
      c.cn +
        ' · ' +
        c.en +
        ' / ' +
        c.work +
        ' — ' +
        d.titleCn +
        ' (' +
        d.titleEn +
        '). A single, fully painted vertical illustration for an exceptionally finely printed collector series. No typography. ' +
        d.medium +
        '。画中是她成年后的一个独立瞬间。画幅收住所有人物细节，背景满版延伸。',
      d.scene,
      'Character design. ' +
        c.dna +
        ' Keep her distinctive facial structure, original coloring and individual signature details. The new fashion described in the scene replaces the usual costume, including any outerwear or weapons. ' +
        (c.id === 'trigger'
          ? 'Her opaque visor stays on. Express emotion with the angle of her chin, cheek and lips.'
          : 'Resolve the gaze, brow angle, the small asymmetry in her smile and a handful of flyaway strands with the finest strokes. Her expression should be the most memorable thing about the image.'),
      swim
        ? 'Adult resort couture. A real two-piece string bikini: two sculpted opaque triangular cups, a precise low neckline, fine straps and a matching, high-cut triangular bikini bottom. Fully lined with secure coverage. Bare midriff, long bare legs. Render a flattering full bust, a natural waist, the gentle angle between shoulders and hips, anatomical knees and relaxed feet as parts of one balanced, graceful silhouette. No additional garment across the swimsuit. A polished fashion illustration, no nudity.'
        : 'Intimate, glamorous high fashion, beautifully poised, with an unmistakably adult, youthful face. Follow the exact cut in the brief. Describe the sculpted neckline, graceful waist, fabric tension at the hip and the difference between fine sheer stockings and solid cloth with precise changes in hue and reflected light. Keep materials opaque where needed. The tilt of her hips and placement of both heels should account for her weight.',
      '媒材与执行。' +
        d.process +
        ' 让明暗大关系先成立，再用材质和笔触密度的变化引导眼睛。沿着动势组织轮廓，五官清晰、肢体结构准确，在掌心大小依然能读出故事。不要用过度柔光覆盖细节。',
      'Print composition. Single adult woman, head to toe, portrait 2:3, full bleed. Include the tips of all head ornaments, both feet and fingers within the inner 84% of the frame. Leave calm continuous scenery at top and bottom for trimming to 5:7. Keep the tiny peripheral foreground element apart from her silhouette. Two arms with continuous shoulders, elbows, wrists and hands, two legs in a believable perspective. No duplications, panels, captions, letters, borders, logo, signature or watermark.',
    ].join('\n\n')
  }
  const art =
    c.category === 'adult'
      ? 'This is the adult woman with a mature face and natural grown proportions. A magnetic couture portrait, elegantly sensual. Cut the garment to flatter the curve of her bust with believable support, a precise waist seam and convincing folds at points of tension. Let the pose, silhouette, natural turn of the knees and placement of the shoes draw an elegant long line through her legs. Sophisticated, opaque fashion, never nudity. Balance that confidence with the individual expression described here.'
      : 'Wholesome, entirely nonsexual character illustration. Preserve the original age and natural proportions. Use modest, opaque, practical layers with a covered neckline and comfortable footwear suitable for the occasion. Let the story, expression and skill be the focus. No adult styling, no emphasis on body parts or suggestive framing.'
  const expression =
    c.id === 'trigger'
      ? 'Keep her opaque visor intact. No visible eyes. Use her chin, mouth and the light across the visor to convey feeling.'
      : 'Honor original eye visibility, species and identity. Model the eyelids, individual stray locks, characteristic ornaments and a very particular expression rather than a generic doll face. Use the finest local contrast and reflected light to draw the eye to her gaze.'
  return [
    c.cn +
      ' (' +
      c.en +
      ') · ' +
      c.work +
      ' — 独立竖幅收藏插画，采用' +
      d.medium +
      '。画面内绝无印字。请把下面的小故事画成一个有情绪转折的瞬间，读者第一眼看见人物，第二眼才发现小机关或线索。',
    d.scene,
    'IDENTITY. ' +
      c.dna.replace(/[. ]+$/, '') +
      '. ' +
      expression +
      ' Costume described in the scene takes precedence. Reinterpret signature colors and fastenings in the new outfit; do not add a second outfit or extra props.',
    ...(tailoring[c.id] ? ['Individual details, adapted to this light and medium: ' + tailoring[c.id]] : []),
    art,
    '绘制方法。' +
      d.process +
      ' 用光源的实际方向解释眼、皮肤、织物与饰物的光泽差。把画面缩至掌心，仍要一眼认出人物和动作。留给画面本身一点安静的空间。',
    'COMPOSITION. One full-length figure on a 2:3 portrait canvas, edge-to-edge finished art. Honor the described perspective while keeping the entire head, accessories and both feet in frame. Reserve roughly ten percent of continuous scenery above and below for a 5:7 final print. One readable silhouette. Each hand must connect through a wrist and elbow to a shoulder. Keep weight, grip, joints, shadows and garment physics coherent. Clearly separate foreground accents near the outer edge from the figure, give each prop one precise support and reserve the quietest distance behind the face. No repeated figure, extra limbs, contact sheet, frame, graphics, writing, characters of text, numbers, logos, signature or watermark.',
  ].join('\n\n')
}

export function prompt(c, slot) {
  if (typeof slot !== 'string')
    throw Error('prompt(subject, slot) requires a canonical slot string, got ' + typeof slot)
  return promptFromDesign(c, findDesign(c, slot))
}

export function sourceDigest(c) {
  const sheet = spec(c)
  const prompts = sheet.cards.map((card) => prompt(c, card.slot))
  return createHash('sha256').update(JSON.stringify({ sheet, prompts })).digest('hex')
}

export function plan(only) {
  const entries = edition.filter((c) => !only.length || only.includes(c.id))
  if (only.some((id) => !entries.some((c) => c.id === id))) throw Error('Unknown or excluded subject')
  mkdirSync('assets-local/specs', { recursive: true })
  for (const c of entries) {
    const data = spec(c)
    const dir = 'assets-local/edition12-prompts/' + c.id
    mkdirSync(dir, { recursive: true })
    for (const card of data.cards) {
      const text = prompt(c, card.slot)
      if (text.length < 1000 || text.includes('undefined'))
        throw Error(c.id + ' ' + card.slot + ' incomplete prompt')
      writeFileSync(dir + '/' + card.slot + '.txt', text + '\n')
    }
    writeFileSync('assets-local/specs/' + c.id + '.json', JSON.stringify(data, null, 2) + '\n')
  }
  console.log(entries.length + ' packs, ' + entries.reduce((n, c) => n + spec(c).cards.length, 0) + ' slots')
}

if (resolve(process.argv[1] ?? '') === fileURLToPath(import.meta.url)) plan(process.argv.slice(2))
