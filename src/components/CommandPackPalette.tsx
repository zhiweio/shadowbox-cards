import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { createInputController } from '@ui-sdk/react/input';
import { Check, ChevronRight, Search, X } from './Icons';
import { cardKey, useCollection } from '@/lib/collection';
import { editionName, searchPacks } from '@/lib/editions';
import type { Page } from '@/lib/navigation';
import type { EnrichedPackEntry, PackFilterKind } from '@/lib/parallax-cards/presets/packRegistry';
import type { ParallaxPackId } from '@/lib/parallax-cards/presets/sevenPacksCatalog';
import { GlassScrollArea, GlassTabs } from '@/components/liquid-glass';
import {
  GlassDialog,
  GlassDialogClose,
  GlassDialogContent,
  GlassDialogTitle,
} from '@/components/liquid-glass/glass-dialog';
import { GlassInput } from '@/components/liquid-glass/glass-input';
import '@/styles/palette.css';

interface CommandPackPaletteProps {
  open: boolean;
  page: Page;
  focusSearch: boolean;
  activePackId: ParallaxPackId;
  onClose: () => void;
  onSelectPack: (packId: ParallaxPackId, index?: number) => void;
  onSelectAndUnpack: (packId: ParallaxPackId) => void;
}

const filterOptions = [
  { value: 'all' as PackFilterKind, label: '全部' },
  { value: 'theme' as PackFilterKind, label: '主题合集' },
  { value: 'character' as PackFilterKind, label: '角色卡包' },
];

export function CommandPackPalette({
  open, page, focusSearch, activePackId, onClose, onSelectPack, onSelectAndUnpack,
}: CommandPackPaletteProps) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<PackFilterKind>('all');
  const [cursor, setCursor] = useState<number | null>(null);
  const [inputCtrl] = useState(() => createInputController());
  const activeRow = useRef<HTMLDivElement>(null);
  const { owned } = useCollection();
  const results = useMemo(() => searchPacks(query, filter, 'latest'), [query, filter]);
  const current = cursor === null ? undefined : results[cursor];
  const destination = page === 'pack' ? '选择卡包' : page === 'library' ? '进入工艺坊' : '在展厅查看';

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setFilter('all');
    setCursor(null);
    if (focusSearch || matchMedia('(hover: hover)').matches) {
      const id = requestAnimationFrame(() => inputCtrl.focus());
      return () => cancelAnimationFrame(id);
    }
  }, [open, focusSearch, inputCtrl]);

  function changeQuery(value: string) {
    setQuery(value);
    setCursor(value.trim() ? 0 : null);
  }

  function select(pack: EnrichedPackEntry) {
    const text = query.trim().toLowerCase();
    const i = text ? pack.cards.findIndex(card =>
      [card.code, card.title, card.subtitle].some(value => value?.toLowerCase().includes(text))) : -1;
    onSelectPack(pack.id, i >= 0 ? i : undefined);
  }

  useEffect(() => {
    if (!open) return;
    activeRow.current?.scrollIntoView({ block: 'nearest' });
  }, [open, cursor, filter, query]);

  function handleKey(event: KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing || !results.length) return;
    if (event.key === 'Enter') {
      if (!current || event.repeat) return;
      if (event.shiftKey) onSelectAndUnpack(current.id);
      else select(current);
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      const down = event.key === 'ArrowDown';
      const from = cursor ?? (down ? -1 : 0);
      setCursor((from + (down ? 1 : -1) + results.length) % results.length);
    } else return;
    event.preventDefault();
  }

  return (
    <GlassDialog open={open} onOpenChange={next => { if (!next) onClose(); }}>
      <GlassDialogContent tint={0.8} className="pack-palette-glass w-[min(35rem,calc(100%-1.5rem))] h-[min(45rem,calc(100dvh-2rem))] gap-3">
        <div className="glass-dialog-head">
          <GlassDialogTitle className="text-[19px] font-bold tracking-tight">选择卡包</GlassDialogTitle>
          <a className="print-link ml-auto" href={'/?view=prints' + (query.trim() ? '&q=' + encodeURIComponent(query) : '')}>人物图册 <ChevronRight size={16} /></a>
          <GlassDialogClose aria-label="关闭选择卡包" className="!h-9 !w-9 shrink-0 !p-0">
            <X />
          </GlassDialogClose>
        </div>

        <GlassInput
          controller={inputCtrl}
          size="lg"
          aria-label="搜索卡包"
          aria-controls="pack-options"
          aria-expanded={open}
          aria-autocomplete="list"
          aria-activedescendant={current ? 'result-' + current.id : undefined}
          role="combobox"
          autoComplete="off"
          enterKeyHint="go"
          placeholder="搜索角色、卡名或编号"
          clearLabel="清空搜索"
          start={<Search />}
          value={query}
          onValueChange={v => changeQuery(v)}
          onKeyDown={handleKey}
          className="w-full shrink-0"
        />

        <div className="palette-filters-bar">
          <GlassTabs<PackFilterKind>
            aria-label="卡包分类"
            size="sm"
            value={filter}
            onValueChange={next => {
              setFilter(next);
              setCursor(query.trim() ? 0 : null);
            }}
            options={filterOptions}
            highlightClassName="bg-white/95 text-[#154fc8] shadow-xs dark:bg-white/16 dark:text-[#85ceff]"
          />
          <span className="palette-count max-[421px]:sr-only" role="status">{results.length} 个卡包</span>
        </div>

        <GlassScrollArea
          className="palette-scroll-area min-h-0 flex-1"
          viewportClassName="palette-scroll"
          viewportProps={{ id: 'pack-options', role: 'listbox', 'aria-label': '卡包列表' }}
          insetRight={2}
          insetBlock={6}
        >
          {results.map((pack, i) => {
            const isActive = pack.id === activePackId;
            const count = pack.cards.filter(card => owned.has(cardKey(card))).length;
            const title = editionName(pack.id);
            return (
              <div
                key={pack.id}
                ref={i === (cursor ?? 0) ? activeRow : undefined}
                className="pack-result"
                id={'result-' + pack.id}
                role="option"
                aria-selected={isActive}
                data-cursor={i === cursor}
              >
                <button
                  type="button"
                  className="palette-select"
                  data-kubai-trigger
                  onClick={() => select(pack)}
                  aria-label={destination + ' ' + title}
                >
                  <img src={pack.coverCard.coverImageSrc} alt="" loading="lazy" decoding="async" width="44" height="62" />
                  <span>
                    <strong>
                      {title}
                      {isActive && <Check title="当前卡包" size={16} strokeWidth={2.6} />}
                    </strong>
                    <small>
                      <span>{pack.meta.collection}</span>
                      <span>已收集 {count} / {pack.cards.length}</span>
                    </small>
                  </span>
                  {page === 'pack' && <ChevronRight size={18} className="opacity-60" />}
                </button>
                {page !== 'pack' && (
                  <button
                    type="button"
                    aria-label={'拆包 ' + title}
                    className="palette-open"
                    onClick={() => onSelectAndUnpack(pack.id)}
                  >
                    拆包<ChevronRight size={14} />
                  </button>
                )}
              </div>
            );
          })}
          {!results.length && (
            <div className="palette-empty">
              <p>没有找到匹配的卡包</p>
              <button
                type="button"
                className="palette-reset-btn"
                onClick={() => {
                  setFilter('all');
                  changeQuery('');
                  inputCtrl.focus();
                }}
              >
                查看全部卡包
              </button>
            </div>
          )}
        </GlassScrollArea>

        <div className="palette-tip">
          <span>↑ ↓ 选择</span>
          <span>Enter {destination}</span>
          {page !== 'pack' && <span>Shift + Enter 拆包</span>}
        </div>
      </GlassDialogContent>
    </GlassDialog>
  );
}
