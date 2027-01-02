import { Suspense, use, useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentProps, type ReactNode } from 'react';
import type { ParallaxCardViewer as Viewer } from '@/lib/parallax-cards/components/ParallaxCardViewer';
import { createInputController } from '@ui-sdk/react/input';
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Compass,
  Expand,
  Layers,
  Moon,
  Rotate3d,
  ScanSearch,
  Search,
  ShieldCheck,
  Sparkles,
  Sun,
  ToggleIcon,
  Type,
  X,
} from './Icons';
import { SkySurface } from './SkySurface';
import {
  GlassButton,
  GlassButtonGroup,
  GlassButtonGroupItem,
  GlassScrollArea,
  GlassTabs,
} from '@/components/liquid-glass';
import {
  GlassDialog,
  GlassDialogClose,
  GlassDialogContent,
  GlassDialogTitle,
} from '@/components/liquid-glass/glass-dialog';
import { GlassInput } from '@/components/liquid-glass/glass-input';
import { GlassSelect } from '@/components/liquid-glass/glass-select';
import {
  GlassPopover,
  GlassPopoverClose,
  GlassPopoverContent,
  GlassPopoverTitle,
  GlassPopoverTrigger,
} from '@/components/liquid-glass/glass-popover';
import {
  getCardBackOverride,
  saveCardBackOverride,
  useCardBack,
  type CardBackId,
} from '@/lib/cardBacks';
import { foilOptions, foilSamples, getFinish } from '@/lib/foils';
import { defaultParallaxFoley as foley } from '@/lib/parallax-cards/audio/packFoleySynth';
import { useParallaxTilt } from '@/lib/parallax-cards/physics/useParallaxTilt';
import {
  FOIL_CRAFT_OPTIONS,
  type CardCategory,
  type CardFoilFinish,
  type CardRenderMode,
  type ParallaxCardItem,
  type StudioThemeMode,
} from '@/lib/parallax-cards/types';
import { runThemeSweep, syncDocumentTheme } from '@/lib/themeSweep';
import {
  MIYABI_ELEVEN_DECK,
  PARALLAX_PACK_CATALOG,
  type ParallaxPackId,
} from '../lib/parallax-cards/presets/sevenPacksCatalog';
import { editions as printEditions } from '../lib/printIndex.json';
import { CardBackPicker } from './CardBackPicker';
import { CelestialSky } from './CelestialSky';
import { InspectionStage } from './InspectionStage';
import { SurfaceDialog } from './SurfaceDialog';
import '../styles/prints.css';

const miyabi = {
  id: 'miyabi',
  name: '星见雅',
  en: 'Hoshimi Miyabi',
  collection: '绝区零',
  prefix: 'MY',
  version: '',
  versions: MIYABI_ELEVEN_DECK.map((card) => (card.number === 4 ? 'v2' : '')),
  categories: MIYABI_ELEVEN_DECK.map(() => 'base'),
  cards: MIYABI_ELEVEN_DECK,
  slots: MIYABI_ELEVEN_DECK.map((card) => String(card.number).padStart(2, '0')),
  titles: MIYABI_ELEVEN_DECK.map((card) => card.title.split(' · ')[0]),
  titlesEn: MIYABI_ELEVEN_DECK.map((card) => card.title.split(' · ')[1]),
  media: ['雪庭和风', '绯月漆皮', '彩墨和风', '青瓷工笔', '赛博霓虹', '巴洛克彩窗'],
  rarities: MIYABI_ELEVEN_DECK.map((card) => card.rarity),
};
const editions = [...printEditions, miyabi];
const printCount = editions.reduce((sum, edition) => sum + edition.slots.length, 0);
const tapSlop = 7;
type Edition = (typeof editions)[number];
const slotCategory = (e: Edition, i: number) => {
  const categories = (e as { categories?: string[] }).categories;
  return categories ? categories[i] : e.slots[i] === '13' ? 'swim' : 'base';
};
const slotVersion = (e: Edition, i: number) => {
  const versions = (e as { versions?: string[] }).versions;
  return versions ? versions[i] : e.version;
};
const plates = [
  ['print', '闪卡'],
  ['full', '原画'],
  ['far', '远景'],
  ['mid', '中景'],
  ['near', '人物'],
  ['fore', '前景'],
  ['lineart', '金线'],
  ['text', '铭文'],
] as const;
type Plate = (typeof plates)[number][0];
const layerSources = {
  full: 'coverImageSrc',
  far: 'backgroundImageSrc',
  mid: 'midgroundImageSrc',
  near: 'foregroundImageSrc',
  fore: 'extremeForegroundImageSrc',
  lineart: 'lineartImageSrc',
  text: 'typographyImageSrc',
} as const;
type AlbumSeries = 'character' | 'swim' | 'poster';
const swimPackOrder = ['yor', 'nami', 'janedoe', 'trigger', 'zhuyuan', 'evelyn'];
const swimOrderedEditions = [
  ...swimPackOrder.map((id) => editions.find((e) => e.id === id)).filter((e): e is Edition => !!e),
  ...editions.filter((e) => !swimPackOrder.includes(e.id)),
];
const swimPrints = swimOrderedEditions.flatMap((edition) =>
  edition.slots.flatMap((slot, index) =>
    slotCategory(edition, index) === 'swim' ? [{ edition, index, slot }] : [],
  ),
);
const posterPackOrder = [
  'gi-yelan',
  'gi-lauma',
  'gi-raiden-shogun',
  'yor',
  'nami',
  'gi-yae-miko',
  'gi-mavuika',
  'gi-clorinde',
  'evelyn',
  'janedoe',
  'zhuyuan',
  'zzz-yanagi',
];
const posterOrderedEditions = [
  ...posterPackOrder.map((id) => editions.find((e) => e.id === id)).filter((e): e is Edition => !!e),
  ...editions.filter((e) => !posterPackOrder.includes(e.id)),
];
const posterPrints = posterOrderedEditions.flatMap((edition) =>
  edition.slots.flatMap((slot, index) =>
    slotCategory(edition, index) === 'poster' ? [{ edition, index, slot }] : [],
  ),
);
const sameCard = (a: { edition: Edition; index: number }, b: { edition: Edition; index: number }) =>
  a.edition.id === b.edition.id && a.edition.slots[a.index] === b.edition.slots[b.index];
const seriesOptions: Array<{ value: AlbumSeries; label: string }> = [
  { value: 'character', label: '人物作品' },
  ...(swimPrints.length > 0 ? [{ value: 'swim' as const, label: '泳装特典' }] : []),
  ...(posterPrints.length > 0 ? [{ value: 'poster' as const, label: '刊物海报' }] : []),
];
const previewModeOptions = [
  { value: '3d' as const, label: '3D 闪卡', icon: <Sparkles /> },
  { value: '2d' as const, label: '平面', icon: <Layers /> },
];
const faceOptions = [
  { value: 'front' as const, label: '正面' },
  { value: 'collector-back' as const, label: '典藏背' },
  { value: 'closeup' as const, label: '特写背' },
];

const hasCards = (e: Edition): e is typeof miyabi => 'cards' in e;
const code = (e: Edition, i: number) =>
  hasCards(e) ? e.cards[i].code : e.prefix + '-' + e.slots[i] + (e.rarities[i] === 'CHASE' ? '-EX' : '');
const asset = (e: Edition, i: number, channel: keyof typeof layerSources) =>
  hasCards(e)
    ? e.cards[i][layerSources[channel]]
    : '/assets/v3-shadowbox/' + e.id + '/card_' + e.slots[i] + '_' + slotVersion(e, i) + '_' + channel + '.webp';

function cardFor(e: Edition, i: number): ParallaxCardItem {
  if (hasCards(e)) return e.cards[i];
  const catalogPack = PARALLAX_PACK_CATALOG[e.id as ParallaxPackId];
  const slotNum = Number(e.slots[i]);
  const matched = catalogPack?.cards.find((c) => c.number === slotNum);
  if (matched) return matched;
  const isChase = e.rarities[i] === 'CHASE';
  const category = slotCategory(e, i) as CardCategory;
  const isPoster = category === 'poster';
  return {
    id: `${e.id}-${e.slots[i]}`,
    number: Number(e.slots[i]),
    code: code(e, i),
    title: `${e.titles[i]} · ${e.titlesEn[i]}`,
    subtitle: [e.name, e.media[i], e.titles[i]].join(' · '),
    series: `${e.en} · ${e.slots[i]}`,
    rarity: e.rarities[i] as ParallaxCardItem['rarity'],
    category,
    isChase,
    coverImageSrc: asset(e, i, 'full'),
    backgroundImageSrc: asset(e, i, 'far'),
    midgroundImageSrc: asset(e, i, 'mid'),
    foregroundImageSrc: asset(e, i, 'near'),
    extremeForegroundImageSrc: asset(e, i, 'fore'),
    lineartImageSrc: asset(e, i, 'lineart'),
    typographyImageSrc: asset(e, i, 'text'),
    parallaxDepth: isPoster ? 1.55 : 2.25,
    foregroundFit: 'exact',
    fxProfile: isChase ? 'star-prism' : 'golden-foil',
    foilFinish: isChase ? 'chase-engraved' : 'prism',
    closeupCrop: { cx: 0.5, cy: 0.24, span: 0.38 },
    palette: {
      bgTop: '#edf3ff',
      bgMid: '#deebff',
      bgBottom: '#17335b',
      ink: '#17243c',
      accent: '#f0c46c',
      accentSecondary: '#9be2ff',
      foilTint: (i * 0.9) % 6.28,
      foilWeight: isPoster ? 0.86 : isChase ? 1.04 : 0.86,
    },
  };
}

function initialSelection(): { edition: Edition; index: number; series: AlbumSeries } {
  const params = new URLSearchParams(location.search);
  const rawCard = params.get('card')?.trim() ?? '';
  const composite = rawCard.match(/^([a-z][a-z0-9-]*):(\d{1,3})$/i);
  const requestedPack = (composite?.[1] ?? params.get('pack') ?? params.get('role') ?? '').toLowerCase().trim();
  const key = (composite?.[2] ?? rawCard).toUpperCase() || null;
  const explicitEdition = requestedPack ? editions.find((e) => e.id === requestedPack) : undefined;
  const e = explicitEdition ?? editions.find((e) => e.id === 'yor') ?? editions[0];
  const matchesSlot = (ed: Edition, i: number) =>
    key !== null && (key === ed.slots[i] || key === String(Number(ed.slots[i])) || key === code(ed, i));

  const requestedSeries = params.get('series');
  if (requestedSeries === 'swim' || requestedSeries === 'poster') {
    const pool = requestedSeries === 'swim' ? swimPrints : posterPrints;
    if (pool.length > 0) {
      if (explicitEdition && key) {
        const idx = explicitEdition.slots.findIndex((_, i) => matchesSlot(explicitEdition, i));
        if (idx >= 0 && slotCategory(explicitEdition, idx) === requestedSeries) {
          return { edition: explicitEdition, index: idx, series: requestedSeries };
        }
      }
      if (!explicitEdition && key) {
        const hit = pool.find((p) => matchesSlot(p.edition, p.index));
        if (hit) return { edition: hit.edition, index: hit.index, series: requestedSeries };
      }
      if (explicitEdition) {
        const firstInExplicit = explicitEdition.slots.findIndex(
          (_, i) => slotCategory(explicitEdition, i) === requestedSeries,
        );
        if (firstInExplicit >= 0) {
          return { edition: explicitEdition, index: firstInExplicit, series: requestedSeries };
        }
      }
      return { edition: pool[0].edition, index: pool[0].index, series: requestedSeries };
    }
  }
  const index = key ? e.slots.findIndex((_, i) => matchesSlot(e, i)) : -1;
  const front = !key && !params.has('pack') ? e.slots.indexOf('16') : index;
  return { edition: e, index: Math.max(0, front), series: 'character' };
}

function initialViewState(): { plate: Plate; holo3d: boolean } {
  const params = new URLSearchParams(location.search);
  const requestedPlate = params.get('plate') as Plate | null;
  if (requestedPlate && plates.some(([id]) => id === requestedPlate)) {
    return { plate: requestedPlate, holo3d: requestedPlate === 'print' && params.get('mode') !== '2d' };
  }
  return { plate: 'print', holo3d: params.get('mode') !== '2d' };
}

const loadViewer = () => import('@/lib/parallax-cards/components/ParallaxCardViewer').catch(() => null);
const initialView = initialViewState();
let viewerRequest = initialView.holo3d ? loadViewer() : undefined;
const requestViewer = () => (viewerRequest ??= loadViewer());

function AlbumViewer({ fallback, ...props }: ComponentProps<typeof Viewer> & { fallback: ReactNode }) {
  const viewer = use(requestViewer());
  return viewer ? <viewer.ParallaxCardViewer {...props} /> : fallback;
}

function initialQuery() {
  const params = new URLSearchParams(location.search);
  const pack = params.get('pack');
  return params.get('q') ?? (pack && !editions.some((e) => e.id === pack) ? pack : '');
}

function Print({ edition, index, plate }: { edition: Edition; index: number; plate: Plate }) {
  return (
    <span className="print-sheet" data-plate={plate} data-category={slotCategory(edition, index)}>
      <img
        alt={edition.name + ' · ' + edition.titles[index]}
        src={asset(edition, index, plate === 'print' ? 'full' : plate)}
        width="840"
        height="1176"
      />
      {plate === 'print' && (
        <>
          <i aria-hidden style={{ maskImage: 'url("' + asset(edition, index, 'lineart') + '")' }} />
          <img alt="" src={asset(edition, index, 'text')} width="840" height="1176" />
        </>
      )}
    </span>
  );
}

function usePrintTheme() {
  const preferred = new URLSearchParams(location.search).get('theme')?.toLowerCase();
  const [dark, setDark] = useState(() => {
    if (preferred) return ['obsidian', 'dark'].includes(preferred);
    try {
      return localStorage.getItem('shadowbox.theme') === 'obsidian';
    } catch {
      return false;
    }
  });
  const theme: StudioThemeMode = dark ? 'obsidian' : 'gallery';
  useEffect(() => {
    syncDocumentTheme(dark);
  }, [dark]);
  function toggle(anchor?: Element | null) {
    const nextDark = !dark;
    const commit = () => {
      setDark(nextDark);
      try {
        localStorage.setItem('shadowbox.theme', nextDark ? 'obsidian' : 'gallery');
      } catch {
        /* Session-only settings */
      }
    };
    runThemeSweep(nextDark, commit, anchor);
  }
  return { dark, theme, toggle };
}

const collections = [...new Set(editions.map((e) => e.collection))];
const clean = (value: string) => value.toLowerCase().replace(/[ ·&-]/g, '');
const swimSearch = new Set(['泳装', '泳衣', '比基尼', '泳装特典', 'bikini', 'swimwear']);
const posterSearch = new Set(['海报', '刊物', '刊物海报', 'poster', 'editorial']);

function matchingPrint(edition: Edition, needle: string) {
  if (!needle) return 0;
  if (swimSearch.has(needle)) return edition.slots.findIndex((_, i) => slotCategory(edition, i) === 'swim');
  if (posterSearch.has(needle)) return edition.slots.findIndex((_, i) => slotCategory(edition, i) === 'poster');
  return edition.titles.findIndex((title, i) =>
    [title, edition.titlesEn[i], edition.media[i], code(edition, i)].some((value) =>
      clean(value).includes(needle),
    ),
  );
}

export default function PrintAlbum() {
  const [{ edition, index, series }, select] = useState(initialSelection);
  const prints = useMemo(
    () =>
      series === 'swim'
        ? swimPrints
        : series === 'poster'
          ? posterPrints
          : edition.slots.map((_, i) => ({ edition, index: i })),
    [edition, series],
  );
  const position =
    series !== 'character'
      ? Math.max(0, prints.findIndex((p) => sameCard(p, { edition, index })))
      : index;
  const activeCard = useMemo(() => cardFor(edition, index), [edition, index]);
  const currentDeck = useMemo(
    () => prints.map((item) => cardFor(item.edition, item.index)),
    [prints],
  );

  const [plate, setPlate] = useState<Plate>(initialView.plate);
  const [holo3d, setHolo3d] = useState(initialView.holo3d);
  const [flipped, setFlipped] = useState(false);
  const [backMode, setBackMode] = useState<'collector-back' | 'closeup'>('collector-back');
  const [loupe, setLoupe] = useState(false);
  const [encased, setEncased] = useState(false);
  const [showTypography, setShowTypography] = useState(true);
  const [foilOverride, setFoilOverride] = useState<CardFoilFinish | null>(() => getFinish(activeCard));
  const [backOverride, setBackOverride] = useState<CardBackId | null>(() => getCardBackOverride(activeCard));
  const activeBackEdition = useCardBack(activeCard, backOverride);
  const [foilOpen, setFoilOpen] = useState(false);
  const [flatPreview, setFlatPreview] = useState(false);
  const [fullscreen3d, setFullscreen3d] = useState(false);
  const [gyroEnabled, setGyroEnabled] = useState(false);
  const { gyroSupported, requestGyroPermission } = useParallaxTilt({ enabled: false });
  const showGyro =
    gyroSupported &&
    typeof window !== 'undefined' &&
    window.matchMedia('(pointer: coarse)').matches;

  const [soundMuted] = useState(() => {
    try {
      const muted = localStorage.getItem('shadowbox.muted') === 'true';
      foley.setMuted(muted);
      return muted;
    } catch {
      return false;
    }
  });

  const [query, search] = useState(initialQuery);
  const [collection, filter] = useState('');
  const [pickerOpen, setPickerOpen] = useState(() => !!initialQuery());
  const { dark, theme, toggle } = usePrintTheme();
  const [inputCtrl] = useState(() => createInputController());
  const zoom = useRef<HTMLDialogElement>(null);
  const zoomClose = useRef<HTMLButtonElement>(null);
  const stageButton = useRef<HTMLButtonElement>(null);
  const returnToStage = useRef(false);
  const scroll = useRef<HTMLDivElement>(null);
  const press = useRef<{ id: number; x: number; y: number; moved: boolean } | null>(null);
  const tapped = useRef(false);
  const needle = clean(query);
  const exact = (e: Edition) => [e.name, e.en, e.prefix, e.id].some((word) => clean(word) === needle);
  const result = editions
    .filter(
      (e) =>
        (!collection || e.collection === collection) &&
        ([e.name, e.en, e.collection, e.prefix, e.id].some((word) => clean(word).includes(needle)) ||
          matchingPrint(e, needle) >= 0),
    )
    .sort((a, b) => Number(exact(b)) - Number(exact(a)));

  const [viewerReady, setViewerReady] = useState<boolean>();
  const unavailable = viewerReady === false;
  const is3D = plate === 'print' && holo3d && !unavailable;

  // Switching between flat and 3D replaces the dialog's original trigger.
  useLayoutEffect(() => {
    if (fullscreen3d || !returnToStage.current) return;
    returnToStage.current = false;
    if (document.activeElement !== document.body) return;
    const target = zoom.current?.open ? zoomClose.current : stageButton.current;
    target?.focus({ preventScroll: true });
  }, [fullscreen3d, unavailable]);

  useEffect(() => {
    if (!is3D || viewerReady) return;
    requestViewer().then(module => {
      setViewerReady(!!module);
      if (!module) {
        const focused = document.activeElement;
        if (focused?.matches(':focus-visible') && (
          focused === stageButton.current || focused.closest('.print-holo-bar, .print-foil-popover, .print-zoom[open]')
        )) returnToStage.current = true;
        setFullscreen3d(false);
        setFoilOpen(false);
      }
    });
  }, [is3D, viewerReady]);

  const activeFoilId = foilOverride ?? activeCard.foilFinish ?? (activeCard.isChase ? 'chase-engraved' : 'enamel');
  const activeFoilLabel =
    FOIL_CRAFT_OPTIONS.find((item) => item.id === activeFoilId)?.label ?? '原卡工艺';
  const activePlateLabel = plates.find(([id]) => id === plate)?.[1] ?? '平面';

  const plateOptions = useMemo(() => plates.map(([id, label]) => ({ value: id as Plate, label })), []);

  const collectionOptions = useMemo(
    () => [{ value: '__all__', label: '全部作品' }, ...collections.map((c) => ({ value: c, label: c }))],
    [],
  );

  // Sync per-card interactive state cleanly when switching cards
  useEffect(() => {
    setFlipped(false);
    setLoupe(false);
    setFoilOverride(getFinish(activeCard));
    setBackOverride(getCardBackOverride(activeCard));
    setFoilOpen(false);
  }, [activeCard]);

  function choose(next: Edition) {
    const match = matchingPrint(next, needle);
    const nextSeries: AlbumSeries = swimSearch.has(needle)
      ? 'swim'
      : posterSearch.has(needle) && posterPrints.length > 0
        ? 'poster'
        : 'character';
    select({ edition: next, index: Math.max(0, match), series: nextSeries });
    setPlate('print');
    setHolo3d(true);
    setPickerOpen(false);
    scroll.current?.scrollTo(0, 0);
  }

  function move(delta: number) {
    select((previous) => {
      if (previous.series !== 'character') {
        const pool = previous.series === 'swim' ? swimPrints : posterPrints;
        if (pool.length > 0) {
          const current = Math.max(0, pool.findIndex((p) => sameCard(p, previous)));
          const nextItem = pool[(current + delta + pool.length) % pool.length];
          return { edition: nextItem.edition, index: nextItem.index, series: previous.series };
        }
      }
      const count = previous.edition.slots.length;
      return { ...previous, index: (previous.index + delta + count) % count };
    });
    if (!soundMuted) foley.playCardSwipe(0.42, Math.sign(delta) * 0.3);
  }

  function showCard() {
    if (window.matchMedia('(max-width: 900px)').matches) scroll.current?.scrollTo(0, 0);
  }

  function enter3D() {
    setPlate('print');
    setHolo3d(true);
    if (!soundMuted) foley.playInspectPop();
  }

  function enterFlat() {
    setHolo3d(false);
    setLoupe(false);
    setFoilOpen(false);
    if (!soundMuted) foley.playDropBack();
  }

  function toggleFlip() {
    setFlipped((v) => !v);
    if (!soundMuted) foley.playInspectPop();
  }

  function toggleLoupe() {
    setLoupe((v) => !v);
    if (!soundMuted) foley.playInspectPop();
  }

  function toggleEncased() {
    setEncased((v) => !v);
    if (!soundMuted) foley.playSlabLock();
  }

  function toggleTypography() {
    setShowTypography((v) => !v);
    if (flipped) setFlipped(false);
    if (!soundMuted) foley.playInspectPop();
  }

  async function toggleGyro() {
    const enable = !gyroEnabled && (await requestGyroPermission());
    setGyroEnabled(enable);
    if (!soundMuted) foley.playInspectPop();
  }

  function openFullscreen3D(keyboard: boolean) {
    returnToStage.current = keyboard;
    if (zoom.current?.open) {
      zoom.current.close();
      setPlate('print');
      setHolo3d(true);
    }
    // Start the shared stylesheet first so both views observe its load result.
    void requestViewer();
    setFoilOpen(false);
    setFullscreen3d(true);
    if (!soundMuted) foley.playInspectPop();
  }

  function closeFullscreen3D() {
    setFullscreen3d(false);
    if (!soundMuted) foley.playDropBack();
  }

  function selectDeckCard(nextCard: ParallaxCardItem) {
    const pos = currentDeck.findIndex((item) => item.id === nextCard.id);
    if (pos < 0) return;
    const target = prints[pos];
    select({ edition: target.edition, index: target.index, series });
  }

  useEffect(() => {
    if (!pickerOpen) return;
    const id = requestAnimationFrame(() => inputCtrl.focus());
    return () => cancelAnimationFrame(id);
  }, [pickerOpen, inputCtrl]);

  useEffect(() => {
    const url = new URL(location.href);
    url.search = new URLSearchParams({
      view: 'prints',
      pack: edition.id,
      card: code(edition, index),
      theme,
    }).toString();
    if (series !== 'character') url.searchParams.set('series', series);
    if (plate !== 'print') url.searchParams.set('plate', plate);
    else if (!holo3d) url.searchParams.set('mode', '2d');
    history.replaceState(history.state, '', url);
    document.title = edition.name + ' · ' + edition.titles[index] + ' | 人物图册 · Shadowbox';
  }, [edition, index, theme, series, plate, holo3d]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (pickerOpen || foilOpen || fullscreen3d || e.defaultPrevented || e.isComposing || e.metaKey || e.ctrlKey || e.altKey)
        return;
      if (e.target instanceof HTMLElement && e.target.closest('input,textarea,select,[contenteditable]')) return;
      if (e.target instanceof Element && e.target.closest('[role="radiogroup"],[role="toolbar"]') && e.key.startsWith('Arrow'))
        return;
      const key = e.key.toLowerCase();
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') move(e.key === 'ArrowRight' ? 1 : -1);
      else if (e.repeat) return;
      else if (key === '/' && !zoom.current?.open) setPickerOpen(true);
      else if (!unavailable && (key === '2' || key === '3')) {
        if (zoom.current?.open) {
          openFullscreen3D(true);
        } else if (is3D) {
          enterFlat();
        } else {
          enter3D();
        }
      } else if (is3D && key === 'f') toggleFlip();
      else if (is3D && key === 'l') toggleLoupe();
      else if (is3D && key === 'x') toggleTypography();
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [pickerOpen, foilOpen, fullscreen3d, is3D, unavailable, flipped, soundMuted]);

  const prev = (
    <GlassButton size="md" className="w-10 !px-0" aria-label="上一张" onClick={() => move(-1)}>
      <ChevronLeft />
    </GlassButton>
  );
  const next = (
    <GlassButton size="md" className="w-10 !px-0" aria-label="下一张" onClick={() => move(1)}>
      <ChevronRight />
    </GlassButton>
  );
  const subject = <Print key={edition.id + index + plate} edition={edition} index={index} plate={plate} />;
  const caption = (
    <span>
      {edition.titles[index]}{' '}
      <small>
        {edition.media[index]} · {String(position + 1).padStart(2, '0')} / {prints.length}
      </small>
    </span>
  );
  const stageHint = is3D
    ? loupe
      ? '移动 2.38× 放大镜细赏金线与微蚀刻'
      : flatPreview
        ? '平面镀膜预览 · 拖动微倾，点击翻面'
        : <><span className="print-hover-hint">悬停感受视差 · </span>拖动旋转 · 轻点翻面</>
    : `${activePlateLabel}图层 · 左右滑动切卡 · 轻点放大`;

  return (
    <SkySurface>
      <div className="sky-app print-app">
        <CelestialSky />
        <div className="print-scroll glass-scroll" ref={scroll}>
          <header className="print-bar">
            <GlassButton asChild size="lg" icon={<ArrowLeft />} iconPosition="start">
              <a href={'/?view=vault&theme=' + theme}>我的卡册</a>
            </GlassButton>
            <div className="print-bar-right">
              <GlassButton
                size="lg"
                icon={<ChevronDown />}
                iconPosition="end"
                onClick={() => setPickerOpen(true)}
                aria-haspopup="dialog"
              >
                <Search className="mr-0.5" />
                查找角色
              </GlassButton>
              <GlassButton
                size="lg"
                className="w-12 !px-0"
                onClick={(e) => toggle(e.currentTarget)}
                aria-label={dark ? '切换日景' : '切换夜景'}
              >
                <ToggleIcon active={dark} on={Sun} off={Moon} />
              </GlassButton>
            </div>
          </header>

          <main className="print-layout">
            <div className="print-focus">
              <div className="print-stage-frame" data-mode={is3D ? '3d' : 'flat'}>
                {is3D ? (
                  <div className="print-stage-3d" data-loupe={loupe} data-encased={encased}>
                    {!fullscreen3d ? (
                      <Suspense fallback={subject}>
                        <AlbumViewer
                          fallback={subject}
                          card={activeCard}
                          deckSize={prints.length}
                          studioTheme={theme}
                          renderMode="3d"
                          showTypography={showTypography}
                          foilOverride={foilOverride}
                          backOverride={backOverride}
                          flipped={flipped}
                          onFlippedChange={setFlipped}
                          backMode={backMode}
                          encased={encased}
                          loupeEnabled={loupe}
                          framing="album"
                          centerOffsetY={0.02}
                          enableZoom={false}
                          soundEnabled={!soundMuted}
                          gyroEnabled={gyroEnabled}
                          onFlatPreviewChange={setFlatPreview}
                        />
                      </Suspense>
                    ) : (
                      <Print edition={edition} index={index} plate="print" />
                    )}
                    <div className="print-stage-overlay">
                      <GlassButton
                        ref={stageButton}
                        size="sm"
                        className="print-expand-glass w-9 !px-0"
                        aria-label="全屏精赏 3D 闪卡"
                        title="全屏精赏（支持缩放、平移与镀膜工坊）"
                        onClick={e => openFullscreen3D(e.detail === 0)}
                      >
                        <Expand size={16} />
                      </GlassButton>
                    </div>
                  </div>
                ) : (
                  <button
                    ref={stageButton}
                    type="button"
                    className="print-open"
                    aria-label="放大卡片"
                    aria-haspopup="dialog"
                    aria-describedby="print-stage-hint"
                    onPointerDown={(e) => {
                      tapped.current = false;
                      if (!e.isPrimary || e.button !== 0) {
                        press.current = null;
                        return;
                      }
                      e.currentTarget.setPointerCapture(e.pointerId);
                      press.current = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false };
                    }}
                    onPointerMove={(e) => {
                      const start = press.current;
                      if (!start || start.id !== e.pointerId || start.moved) return;
                      start.moved = Math.hypot(e.clientX - start.x, e.clientY - start.y) >= tapSlop;
                    }}
                    onPointerCancel={() => { press.current = null; }}
                    onPointerUp={(e) => {
                      const start = press.current;
                      if (!start || start.id !== e.pointerId) return;
                      press.current = null;
                      const dx = e.clientX - start.x;
                      const dy = e.clientY - start.y;
                      tapped.current = !start.moved && Math.hypot(dx, dy) < tapSlop;
                      if (Math.abs(dx) > Math.max(36, Math.abs(dy) * 1.5)) move(-Math.sign(dx));
                    }}
                    onClick={(e) => {
                      if (e.detail === 0 || tapped.current) zoom.current?.showModal();
                      tapped.current = false;
                    }}
                  >
                    {subject}
                    <span className="print-expand-badge" aria-hidden="true">
                      <Expand size={18} />
                    </span>
                  </button>
                )}
              </div>

              <div className="print-holo-bar">
                {unavailable ? (
                  <div className="flex items-center gap-2 text-sm">
                    <span role="alert">3D 暂不可用，已切换到平面</span>
                    <button type="button" className="px-2 py-3 underline" onClick={() => window.location.reload()}>
                      重新加载
                    </button>
                  </div>
                ) : (
                  <GlassTabs<'3d' | '2d'>
                    aria-label="卡片预览模式"
                    size="sm"
                    value={is3D ? '3d' : '2d'}
                    onValueChange={(mode) => {
                      if (mode === '3d') enter3D();
                      else enterFlat();
                    }}
                    options={previewModeOptions}
                    highlightClassName="bg-white/95 text-[#154fc8] shadow-xs dark:bg-white/16 dark:text-[#85ceff]"
                  />
                )}

                {is3D && (
                  <div className="print-holo-actions">
                    <GlassPopover open={foilOpen} onOpenChange={setFoilOpen} from="top" tempo="quick">
                      <GlassPopoverTrigger
                        aria-label={
                          flipped && backMode === 'collector-back'
                            ? '切换卡背样式，当前为' + activeBackEdition.labelCn
                            : '切换镀膜工艺，当前为' + activeFoilLabel
                        }
                        title={
                          flipped && backMode === 'collector-back'
                            ? '切换 12 款典藏卡背（当前：' + activeBackEdition.labelCn + '）'
                            : '切换 11 种全息镀膜工艺（当前：' + activeFoilLabel + '）'
                        }
                        className={`print-foil-trigger !h-9 !gap-1.5 !px-3 !text-xs !font-semibold ${
                          foilOverride || backOverride ? 'glass-pill-active' : ''
                        }`}
                      >
                        <Sparkles size={14} />
                        <span>
                          {flipped && backMode === 'collector-back'
                            ? activeBackEdition.labelCn
                            : activeFoilLabel}
                        </span>
                      </GlassPopoverTrigger>
                      <GlassPopoverContent
                        over="edge"
                        side="bottom"
                        align="center"
                        className="print-foil-popover w-[min(22rem,calc(100vw-1.5rem))] !p-3.5"
                      >
                        <div className="print-foil-head">
                          <GlassPopoverTitle className="!text-sm">
                            {flipped && backMode === 'collector-back' ? '典藏卡背与观赏面' : '全息镀膜与观赏面'}
                          </GlassPopoverTitle>
                          <span className="print-foil-current">
                            {flipped && backMode === 'collector-back' ? activeBackEdition.labelCn : activeFoilLabel}
                          </span>
                          <GlassPopoverClose
                            aria-label="关闭工艺面板"
                            className="!h-9 !w-9 shrink-0 !p-0"
                          >
                            <X size={14} />
                          </GlassPopoverClose>
                        </div>
                        <GlassTabs<'front' | 'collector-back' | 'closeup'>
                          aria-label="观赏面"
                          size="sm"
                          className="w-full"
                          value={flipped ? backMode : 'front'}
                          onValueChange={(face) => {
                            if (face !== 'front') setBackMode(face);
                            if ((face === 'front') === flipped) toggleFlip();
                          }}
                          options={faceOptions}
                          highlightClassName="bg-white/95 text-[#154fc8] shadow-xs dark:bg-white/16 dark:text-[#85ceff]"
                        />
                        {flipped && backMode === 'collector-back' ? (
                          <div className="max-h-[min(46dvh,320px)] overflow-auto pr-0.5 glass-scroll">
                            <CardBackPicker
                              card={activeCard}
                              value={backOverride}
                              density="compact"
                              onChange={(nextId, edition) => {
                                saveCardBackOverride(activeCard, nextId);
                                setBackOverride(nextId);
                                if (!soundMuted) foley.playShimmer(edition.tier === 'collector-rare');
                              }}
                            />
                          </div>
                        ) : (
                          <div role="group" aria-label="镀膜工艺" className="print-foil-grid glass-scroll">
                            {foilOptions.map((option) => (
                              <button
                                type="button"
                                key={option.id ?? 'original'}
                                aria-pressed={foilOverride === option.id}
                                onClick={() => {
                                  setFoilOverride(option.id);
                                  if (flipped && backMode === 'collector-back') setFlipped(false);
                                  if (!soundMuted) foley.playInspectPop();
                                }}
                              >
                                <i
                                  aria-hidden="true"
                                  style={{ background: option.id ? foilSamples[option.id] : undefined }}
                                >
                                  {!option.id && <img src={activeCard.coverImageSrc} alt="" />}
                                </i>
                                <span>{option.label}</span>
                              </button>
                            ))}
                          </div>
                        )}
                      </GlassPopoverContent>
                    </GlassPopover>

                    <GlassButtonGroup aria-label="3D 闪卡工具" size="sm" className="print-holo-tools !p-1">
                      <GlassButtonGroupItem
                        aria-label={flipped ? '翻回正面' : '翻看卡背'}
                        aria-pressed={flipped}
                        title={flipped ? '翻回正面 (F)' : '翻看卡背 (F)'}
                        className={`px-0 ${flipped ? 'glass-pill-active' : ''}`}
                        onClick={toggleFlip}
                      >
                        <Rotate3d />
                      </GlassButtonGroupItem>
                      <GlassButtonGroupItem
                        aria-label={loupe ? '关闭放大镜' : '2.38× 放大镜'}
                        aria-pressed={loupe}
                        title="2.38× 光学放大镜 (L)"
                        className={`px-0 ${loupe ? 'glass-pill-active' : ''}`}
                        onClick={toggleLoupe}
                      >
                        <ScanSearch />
                      </GlassButtonGroupItem>
                      <GlassButtonGroupItem
                        aria-label={showTypography ? '隐藏表层铭文' : '显示表层铭文'}
                        aria-pressed={showTypography}
                        title="切换表层铭文 (X)"
                        className={`px-0 ${showTypography ? 'glass-pill-active' : ''}`}
                        onClick={toggleTypography}
                      >
                        <Type />
                      </GlassButtonGroupItem>
                      <GlassButtonGroupItem
                        aria-label={encased ? '取出评级壳' : '装入评级壳'}
                        aria-pressed={encased}
                        title={encased ? '取出评级壳' : '装入 3D 评级壳'}
                        className={`px-0 ${encased ? 'glass-pill-active' : ''}`}
                        onClick={toggleEncased}
                      >
                        <ShieldCheck />
                      </GlassButtonGroupItem>
                      {showGyro && (
                        <GlassButtonGroupItem
                          aria-label={gyroEnabled ? '关闭陀螺仪' : '开启陀螺仪全息视差'}
                          aria-pressed={gyroEnabled}
                          title="陀螺仪视差"
                          className={`px-0 ${gyroEnabled ? 'glass-pill-active' : ''}`}
                          onClick={toggleGyro}
                        >
                          <Compass />
                        </GlassButtonGroupItem>
                      )}
                    </GlassButtonGroup>
                  </div>
                )}
              </div>

              <div className="print-step" aria-live="polite">
                {prev}
                {caption}
                {next}
              </div>
              <p className="print-stage-hint" id="print-stage-hint">{stageHint}</p>
            </div>

            <section className="print-series" aria-label="人物图册">
              <div className="print-heading">
                <div>
                  <p>
                    {edition.collection}　/　{code(edition, index)}
                  </p>
                  <h1>
                    {edition.name} <span lang="en">{edition.en}</span>
                  </h1>
                </div>
                <div className="print-heading-actions">
                  <b>{edition.rarities[index]}</b>
                  <div className="print-heading-links">
                    <a
                      className="print-link"
                      href={'/?view=pack&pack=' + (series === 'character' ? edition.id : series)}
                    >
                      拆包 <ArrowUpRight size={15} />
                    </a>
                    <a
                      className="print-link"
                      href={
                        '/?view=cards&pack=' +
                        (series === 'character' ? edition.id : series) +
                        '&card=' +
                        code(edition, index)
                      }
                    >
                      主展厅 <ArrowUpRight size={15} />
                    </a>
                  </div>
                </div>
              </div>

              {seriesOptions.length > 1 && (
                <div className="print-series-tabs">
                  <GlassTabs<AlbumSeries>
                    aria-label="选择系列"
                    size="sm"
                    options={seriesOptions}
                    value={series}
                    onValueChange={(value) => {
                      if (value === 'character') {
                        select({ edition, index, series: 'character' });
                      } else {
                        const pool = value === 'swim' ? swimPrints : posterPrints;
                        const first =
                          pool.find((p) => sameCard(p, { edition, index })) ??
                          pool.find((p) => p.edition.id === edition.id) ??
                          pool[0];
                        if (first) select({ edition: first.edition, index: first.index, series: value });
                      }
                      showCard();
                    }}
                    highlightClassName="bg-white/95 text-[#154fc8] shadow-xs dark:bg-white/16 dark:text-[#85ceff]"
                  />
                </div>
              )}
              <div
                className="edition-thumbs glass-scroll"
                data-extended={prints.length > 15}
                data-large={prints.length > 24}
                data-series={series}
                data-swim={series === 'swim'}
                data-count={prints.length}
              >
                {prints.map(({ edition: e, index: i }, j) => {
                  const category = slotCategory(e, i);
                  return (
                    <button
                      key={code(e, i)}
                      aria-pressed={j === position}
                      aria-label={(series !== 'character' ? e.name + ' ' : '') + e.titles[i] + ' ' + e.media[i]}
                      onClick={() => {
                        select({ edition: e, index: i, series });
                        showCard();
                      }}
                    >
                      <img alt="" decoding="async" loading="lazy" width="840" height="1176" src={asset(e, i, 'full')} />
                      <span>
                        {series !== 'character'
                          ? `${e.name} ${e.slots[i]}`
                          : category === 'swim'
                            ? '泳装特典'
                            : category === 'poster'
                              ? '刊物海报'
                              : e.media[i]}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="print-plates-wrap">
                <GlassTabs<Plate>
                  aria-label="查看印刷图层"
                  size="sm"
                  value={plate}
                  onValueChange={(nextPlate) => {
                    setPlate(nextPlate);
                    if (nextPlate === 'print') {
                      setHolo3d(true);
                    } else {
                      setLoupe(false);
                      setFoilOpen(false);
                    }
                    showCard();
                  }}
                  options={plateOptions}
                  className="w-full max-w-[27rem] !gap-0 [&_button]:flex-1 [&_button]:!px-0"
                  highlightClassName="bg-white/95 text-[#154fc8] shadow-xs dark:bg-white/16 dark:text-[#85ceff]"
                />
              </div>
            </section>
          </main>
        </div>

        <GlassDialog open={pickerOpen} onOpenChange={setPickerOpen}>
          <GlassDialogContent tint={0.8} className="print-lookup-glass w-[min(33rem,calc(100%-1.5rem))] h-[min(44rem,calc(100dvh-2rem))] gap-3">
            <div className="glass-dialog-head">
              <GlassDialogTitle className="text-[19px] font-bold">查找角色</GlassDialogTitle>
              <span className="mr-auto text-sm text-[var(--ink-secondary)]">
                {editions.length} 人 · {printCount} 张
              </span>
              <GlassDialogClose aria-label="关闭搜索" className="!h-9 !w-9 shrink-0 !p-0">
                <X />
              </GlassDialogClose>
            </div>
            <GlassInput
              controller={inputCtrl}
              size="lg"
              type="search"
              placeholder="搜索角色、作品或卡名"
              aria-description="也可以搜索画法、泳装或刊物海报"
              aria-label="搜索人物图册"
              clearLabel="清空搜索"
              start={<Search />}
              value={query}
              onValueChange={search}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.nativeEvent.isComposing && result.length) {
                  e.preventDefault();
                  choose(result[0]);
                }
              }}
              className="w-full shrink-0"
            />
            <div className="print-lookup-tabs flex shrink-0 items-center justify-between gap-2">
              <GlassSelect
                label="按作品筛选"
                value={collection || '__all__'}
                onValueChange={(val) => filter(!val || val === '__all__' ? '' : val)}
                options={collectionOptions}
                className="!w-40 gap-0 [&>:first-child]:sr-only"
              />
              <span role="status" className="shrink-0 whitespace-nowrap text-sm text-[var(--ink-secondary)]">{result.length} 位角色</span>
            </div>
            <GlassScrollArea className="print-results-area min-h-0 flex-1" viewportClassName="print-results" insetRight={2} insetBlock={6}>
              {result.map((e) => {
                const match = matchingPrint(e, needle);
                const detail =
                  needle && match >= 0 ? e.titles[match] + ' · ' + e.media[match] : e.en + ' · ' + e.collection;
                return (
                  <button key={e.id} type="button" onClick={() => choose(e)}>
                    <img alt="" loading="lazy" width="40" height="56" src={asset(e, Math.max(0, match), 'full')} />
                    <span>
                      {e.name}
                      <small>{detail}</small>
                    </span>
                    {e.id === edition.id && <Check size={18} className="text-[var(--sky-accent)]" />}
                  </button>
                );
              })}
              {!result.length && (
                <p role="status">
                  没找到这个角色。
                  <button
                    type="button"
                    onClick={() => {
                      filter('');
                      search('');
                      inputCtrl.focus();
                    }}
                  >
                    查看全部
                  </button>
                </p>
              )}
            </GlassScrollArea>
          </GlassDialogContent>
        </GlassDialog>

        {fullscreen3d && (
          <SurfaceDialog
            className="inspection-dialog"
            label={'精赏 ' + edition.name + ' · ' + edition.titles[index]}
            onDismiss={closeFullscreen3D}
          >
            <InspectionStage
              waitingForViewer={!viewerReady}
              card={activeCard}
              deck={currentDeck}
              studioTheme={theme}
              renderMode={holo3d ? '3d' : '2d'}
              showTypography={showTypography}
              soundMuted={soundMuted}
              gyroEnabled={gyroEnabled}
              encased={encased}
              flipped={flipped}
              loupeEnabled={loupe}
              foilOverride={foilOverride}
              backOverride={backOverride}
              backMode={backMode}
              presentation="modal"
              showLayersLink={false}
              onEncasedChange={setEncased}
              onFlippedChange={setFlipped}
              onLoupeChange={setLoupe}
              onFoilChange={setFoilOverride}
              onBackOverrideChange={setBackOverride}
              onBackModeChange={setBackMode}
              onRenderModeChange={(mode: CardRenderMode) => setHolo3d(mode === '3d')}
              onTypographyChange={setShowTypography}
              onSelectCard={selectDeckCard}
              onClose={closeFullscreen3D}
            />
          </SurfaceDialog>
        )}

        <dialog
          ref={zoom}
          className="print-zoom"
          aria-label="大图"
          onClick={(e) => {
            if (e.target === zoom.current) zoom.current.close();
          }}
        >
          <div className="print-close-slot">
            {!unavailable && (
              <GlassButton
                size="md"
                material="tinted"
                className="bg-[#2462eb] text-white dark:bg-[#ffcf58] dark:text-[#132d5a]"
                icon={<Sparkles />}
                iconPosition="start"
                onClick={e => openFullscreen3D(e.detail === 0)}
              >
                切换 3D 闪卡
              </GlassButton>
            )}
            <GlassButton
              ref={zoomClose}
              size="md"
              className="w-10 !px-0"
              aria-label="退出放大"
              onClick={() => zoom.current?.close()}
            >
              <X />
            </GlassButton>
          </div>
          {subject}
          <div className="print-step">
            {prev}
            {caption}
            {next}
          </div>
        </dialog>
      </div>
    </SkySurface>
  );
}
