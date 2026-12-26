import { useEffect, useMemo, useRef, useState } from 'react';
import { createInputController } from '@ui-sdk/react/input';
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Expand,
  Moon,
  Search,
  Sun,
  ToggleIcon,
  X,
} from './Icons';
import { GlassButton, GlassScrollArea, GlassSurfaceProvider, GlassTabs } from '@/components/liquid-glass';
import {
  GlassDialog,
  GlassDialogClose,
  GlassDialogContent,
  GlassDialogTitle,
} from '@/components/liquid-glass/glass-dialog';
import { GlassInput } from '@/components/liquid-glass/glass-input';
import { runThemeSweep, syncDocumentTheme } from '@/lib/themeSweep';
import { MIYABI_ELEVEN_DECK } from '../lib/parallax-cards/presets/sevenPacksCatalog';
import { editions as printEditions } from '../lib/printIndex.json';
import { CelestialSky } from './CelestialSky';
import '../styles/prints.css';

const miyabi = {
  id: 'miyabi',
  name: '星见雅',
  en: 'Hoshimi Miyabi',
  collection: '绝区零',
  prefix: 'MY',
  cards: MIYABI_ELEVEN_DECK,
  slots: MIYABI_ELEVEN_DECK.map((card) => String(card.number).padStart(2, '0')),
  titles: MIYABI_ELEVEN_DECK.map((card) => card.title.split(' · ')[0]),
  titlesEn: MIYABI_ELEVEN_DECK.map((card) => card.title.split(' · ')[1]),
  media: ['雪庭和风', '绯月漆皮', '彩墨和风', '青瓷工笔', '赛博霓虹', '巴洛克彩窗'],
  rarities: MIYABI_ELEVEN_DECK.map((card) => card.rarity),
};
const editions = [...printEditions, miyabi];
const printCount = editions.reduce((sum, edition) => sum + edition.slots.length, 0);
type Edition = (typeof editions)[number];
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
const swimPrints = editions
  .filter((e) => e.slots.includes('13'))
  .map((edition) => ({ edition, index: edition.slots.indexOf('13') }));
const seriesOptions = [
  { value: 'character', label: '人物作品' },
  { value: 'swim', label: '泳装特典' },
];

const code = (e: Edition, i: number) =>
  'cards' in e ? e.cards[i].code : e.prefix + '-' + e.slots[i] + (e.rarities[i] === 'CHASE' ? '-EX' : '');
const asset = (e: Edition, i: number, channel: keyof typeof layerSources) =>
  'cards' in e
    ? e.cards[i][layerSources[channel]]
    : '/assets/v3-shadowbox/' + e.id + '/card_' + e.slots[i] + '_' + e.version + '_' + channel + '.webp';

function initialSelection() {
  const params = new URLSearchParams(location.search);
  const e =
    editions.find((e) => e.id === params.get('pack')) ?? editions.find((e) => e.id === 'yor') ?? editions[0];
  const key = params.get('card')?.toUpperCase();
  const index = e.slots.findIndex((slot, i) => key === slot || key === String(Number(slot)) || key === code(e, i));
  if (params.get('series') === 'swim' && e.slots.includes('13'))
    return { edition: e, index: e.slots.indexOf('13'), swim: true };
  const front = !key && !params.has('pack') ? e.slots.indexOf('16') : index;
  return { edition: e, index: Math.max(0, front), swim: false };
}

function initialQuery() {
  const params = new URLSearchParams(location.search);
  const pack = params.get('pack');
  return params.get('q') ?? (pack && !editions.some((e) => e.id === pack) ? pack : '');
}

function Print({ edition, index, plate }: { edition: Edition; index: number; plate: Plate }) {
  return (
    <span className="print-sheet" data-plate={plate}>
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
  const theme = dark ? 'obsidian' : 'gallery';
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

function matchingPrint(edition: Edition, needle: string) {
  if (!needle) return 0;
  if (swimSearch.has(needle)) return edition.slots.indexOf('13');
  return edition.titles.findIndex((title, i) =>
    [title, edition.titlesEn[i], edition.media[i], code(edition, i)].some((value) =>
      clean(value).includes(needle),
    ),
  );
}

export default function PrintAlbum() {
  const [{ edition, index, swim }, select] = useState(initialSelection);
  const prints = swim ? swimPrints : edition.slots.map((_, i) => ({ edition, index: i }));
  const position = swim ? prints.findIndex((p) => p.edition.id === edition.id) : index;
  const [plate, setPlate] = useState<Plate>('print');
  const [query, search] = useState(initialQuery);
  const [collection, filter] = useState('');
  const [pickerOpen, setPickerOpen] = useState(() => !!initialQuery());
  const { dark, theme, toggle } = usePrintTheme();
  const [inputCtrl] = useState(() => createInputController());
  const zoom = useRef<HTMLDialogElement>(null);
  const scroll = useRef<HTMLDivElement>(null);
  const touch = useRef<{ x: number; y: number; swiped: boolean } | null>(null);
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

  const plateOptions = useMemo(() => plates.map(([id, label]) => ({ value: id as Plate, label })), []);

  const collectionOptions = useMemo(
    () => [{ value: '__all__', label: '全部' }, ...collections.map((c) => ({ value: c, label: c }))],
    [],
  );

  function choose(next: Edition) {
    const match = matchingPrint(next, needle);
    select({ edition: next, index: Math.max(0, match), swim: swimSearch.has(needle) });
    setPlate('print');
    setPickerOpen(false);
    scroll.current?.scrollTo(0, 0);
  }

  function move(delta: number) {
    select((previous) => {
      if (previous.swim) {
        const current = swimPrints.findIndex((p) => p.edition.id === previous.edition.id);
        return { ...swimPrints[(current + delta + swimPrints.length) % swimPrints.length], swim: true };
      }
      const count = previous.edition.slots.length;
      return { ...previous, index: (previous.index + delta + count) % count };
    });
  }

  function showCard() {
    if (window.matchMedia('(max-width: 900px)').matches) scroll.current?.scrollTo(0, 0);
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
    if (swim) url.searchParams.set('series', 'swim');
    history.replaceState(history.state, '', url);
    document.title = edition.name + ' · ' + edition.titles[index] + ' | 人物图册 · Shadowbox';
  }, [edition, index, theme, swim]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (pickerOpen || e.defaultPrevented || e.isComposing || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.target instanceof Element && e.target.closest('[role="radiogroup"]') && e.key.startsWith('Arrow'))
        return;
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') move(e.key === 'ArrowRight' ? 1 : -1);
      else if (e.key === '/' && !zoom.current?.open) setPickerOpen(true);
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [pickerOpen]);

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

  return (
    <GlassSurfaceProvider surface="hybrid">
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
              <button
                className="print-open"
                aria-label="放大卡片"
                onPointerDown={(e) => {
                  touch.current =
                    e.pointerType === 'touch' && e.isPrimary
                      ? { x: e.clientX, y: e.clientY, swiped: false }
                      : null;
                }}
                onPointerCancel={() => {
                  touch.current = null;
                }}
                onPointerUp={(e) => {
                  const start = touch.current;
                  if (!start) return;
                  const dx = e.clientX - start.x;
                  if (Math.abs(dx) > Math.max(36, Math.abs(e.clientY - start.y) * 1.5)) {
                    start.swiped = true;
                    move(-Math.sign(dx));
                  }
                }}
                onClick={(e) => {
                  if (e.detail === 0 || !touch.current?.swiped) zoom.current?.showModal();
                  touch.current = null;
                }}
              >
                {subject}
                <span className="print-expand-badge" aria-hidden="true">
                  <Expand size={18} />
                </span>
              </button>
              <div className="print-step" aria-live="polite">
                {prev}
                {caption}
                {next}
              </div>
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
                  <a className="print-link" href={'/?view=cards&pack=' + edition.id + '&card=' + code(edition, index)}>
                    主展厅 <ArrowUpRight size={15} />
                  </a>
                </div>
              </div>

              {swimPrints.length > 0 && (
                <div className="print-series-tabs">
                  <GlassTabs
                    aria-label="选择系列"
                    size="sm"
                    options={seriesOptions}
                    value={swim ? 'swim' : 'character'}
                    onValueChange={(value) => {
                      const isSwim = value === 'swim';
                      const first = swimPrints.find((p) => p.edition === edition) ?? swimPrints[0];
                      select(isSwim ? { ...first, swim: true } : { edition, index, swim: false });
                      showCard();
                    }}
                    highlightClassName="bg-white/95 text-[#154fc8] shadow-xs dark:bg-white/16 dark:text-[#85ceff]"
                  />
                </div>
              )}
              <div className="edition-thumbs" data-extended={prints.length > 15} data-swim={swim} data-count={prints.length}>
                {prints.map(({ edition: e, index: i }, j) => (
                  <button
                    key={code(e, i)}
                    aria-pressed={j === position}
                    aria-label={(swim ? e.name + ' ' : '') + e.titles[i] + ' ' + e.media[i]}
                    onClick={() => {
                      select({ edition: e, index: i, swim });
                      showCard();
                    }}
                  >
                    <img alt="" decoding="async" width="840" height="1176" src={asset(e, i, 'full')} />
                    <span>{swim ? e.name : e.slots[i] === '13' ? '泳装特典' : e.media[i]}</span>
                  </button>
                ))}
              </div>

              <div className="print-plates-wrap">
                <GlassTabs<Plate>
                  aria-label="查看印刷图层"
                  size="sm"
                  value={plate}
                  onValueChange={(nextPlate) => {
                    setPlate(nextPlate);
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
          <GlassDialogContent className="print-lookup-glass w-[min(33rem,calc(100%-1.5rem))] h-[min(44rem,calc(100dvh-2rem))] gap-3">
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
              placeholder="角色、作品、卡名、画法或泳装"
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
            <div className="print-lookup-tabs overflow-x-auto no-scrollbar shrink-0">
              <GlassTabs
                aria-label="按作品筛选"
                size="sm"
                value={collection || '__all__'}
                onValueChange={(val) => filter(val === '__all__' ? '' : val)}
                options={collectionOptions}
                className="w-full !gap-0 [&_button]:flex-auto [&_button]:!px-1"
                highlightClassName="bg-white/95 text-[#154fc8] shadow-xs dark:bg-white/16 dark:text-[#85ceff]"
              />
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

        <dialog
          ref={zoom}
          className="print-zoom"
          aria-label="大图"
          onClick={(e) => {
            if (e.target === zoom.current) zoom.current.close();
          }}
        >
          <div className="print-close-slot">
            <GlassButton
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
    </GlassSurfaceProvider>
  );
}
