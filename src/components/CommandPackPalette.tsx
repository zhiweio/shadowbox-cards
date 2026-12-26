import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { Check, ChevronRight, Search, X } from './Icons';
import { cardKey, useCollection } from '@/lib/collection';
import { editionName, searchPacks } from '@/lib/editions';
import type { Page } from '@/lib/navigation';
import type { PackFilterKind } from '@/lib/parallax-cards/presets/packRegistry';
import type { ParallaxPackId } from '@/lib/parallax-cards/presets/sevenPacksCatalog';
import { SurfaceDialog } from './SurfaceDialog';
import '@/styles/palette.css';

interface CommandPackPaletteProps {
  page: Page;
  focusSearch: boolean;
  activePackId: ParallaxPackId;
  onClose: () => void;
  onSelectPack: (packId: ParallaxPackId) => void;
  onSelectAndUnpack: (packId: ParallaxPackId) => void;
}

const filters = [['all', '全部'], ['theme', '主题合集'], ['character', '角色卡包']] as const;

export function CommandPackPalette({
  page, focusSearch, activePackId, onClose, onSelectPack, onSelectAndUnpack,
}: CommandPackPaletteProps) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<PackFilterKind>('all');
  const [cursor, setCursor] = useState(0);
  const activeRow = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const { owned } = useCollection();
  const results = useMemo(() => searchPacks(query, filter, 'latest'), [query, filter]);
  const current = results[cursor];
  const destination = page === 'pack' ? '选择卡包' : page === 'library' ? '进入工艺坊' : '在展厅查看';

  useEffect(() => {
    if (focusSearch || matchMedia('(hover: hover)').matches) input.current?.focus({ preventScroll: true });
  }, [focusSearch]);

  function changeQuery(value: string) {
    setQuery(value);
    setCursor(0);
    input.current?.focus();
  }

  useEffect(() => {
    activeRow.current?.scrollIntoView({ block: 'nearest' });
  }, [cursor, filter, query]);

  function handleKey(event: KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing || !current) return;
    if (event.key === 'Enter') {
      if (event.shiftKey) onSelectAndUnpack(current.id);
      else onSelectPack(current.id);
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      setCursor((cursor + (event.key === 'ArrowDown' ? 1 : -1) + results.length) % results.length);
    } else return;
    event.preventDefault();
  }

  return (
    <SurfaceDialog label="选择卡包" className="pack-palette" onDismiss={onClose}>
      <div className="dialog-heading">
        <h2>选择卡包</h2>
        <button aria-label="关闭选择卡包" className="dialog-x" onClick={onClose}><X size={20}/></button>
      </div>
      <div className="palette-find">
        <Search size={19}/>
        <input ref={input} aria-label="搜索卡包" aria-controls="pack-options" aria-expanded
          aria-activedescendant={current ? 'result-' + current.id : undefined} role="combobox"
          autoComplete="off" enterKeyHint="go" placeholder="搜索角色、卡名或编号" value={query}
          onKeyDown={handleKey} onChange={e => changeQuery(e.target.value)} />
        {query && <button aria-label="清空搜索" onClick={() => changeQuery('')}><X size={18}/></button>}
      </div>
      <div className="palette-filters">
        {filters.map(([id, name]) => (
          <button key={id} aria-pressed={id === filter} onClick={() => {
            setFilter(id);
            setCursor(0);
          }}>{name}</button>
        ))}
        <span role="status">{results.length} 个卡包</span>
      </div>
      <div className="palette-scroll vault-scroll" id="pack-options" role="listbox" aria-label="卡包列表">
        {results.map((pack, i) => {
          const isActive = pack.id === activePackId;
          const count = pack.cards.filter(card => owned.has(cardKey(card))).length;
          const title = editionName(pack.id);
          return (
            <div key={pack.id} ref={i === cursor ? activeRow : undefined} className="pack-result"
              id={'result-' + pack.id} role="option" aria-selected={isActive} data-cursor={i === cursor}>
              <button className="palette-select" data-kubai-trigger onClick={() => onSelectPack(pack.id)} aria-label={destination + ' ' + title}>
                <img src={pack.coverCard.coverImageSrc} alt="" loading="lazy" decoding="async" width="44" height="62"/>
                <span>
                  <strong>{title} {isActive && <Check title="当前卡包" size={16} strokeWidth={2.6}/>}</strong>
                  <small>{pack.meta.collection}　已收集 {count} / {pack.cards.length}</small>
                </span>
                {page === 'pack' && <ChevronRight size={18}/>}
              </button>
              {page !== 'pack' && (
                <button aria-label={'拆包 ' + title} className="palette-open" onClick={() => onSelectAndUnpack(pack.id)}>
                  拆包<ChevronRight size={14}/>
                </button>
              )}
            </div>
          );
        })}
        {!current && <div className="palette-empty">
          <p>没有匹配的卡包</p>
          <button className="sky-glass" onClick={() => { setFilter('all'); changeQuery(''); }}>查看全部卡包</button>
        </div>}
      </div>
      <div className="palette-tip"><span>↑ ↓ 选择</span><span>Enter {destination}</span>
        {page !== 'pack' && <span>Shift + Enter 拆包</span>}
      </div>
    </SurfaceDialog>
  );
}
