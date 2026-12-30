import { useMemo, useRef, useSyncExternalStore, type ReactNode } from 'react';
import {
  BookOpen, ChevronRight, Compass, EyeOff, GalleryHorizontal, Gamepad, Gem, Layers,
  Moon, Package, Search, Settings, Sun, ToggleIcon, Type, Volume2, VolumeX, X,
} from './Icons';
import type { Page } from '@/lib/navigation';
import {
  GlassButtonGroup,
  GlassButtonGroupItem,
  GlassButtonGroupSeparator,
  GlassScrollArea,
  GlassTabs,
} from '@/components/liquid-glass';
import { GlassTabBar } from '@/components/liquid-glass/glass-tab-bar';
import {
  GlassDialog,
  GlassDialogClose,
  GlassDialogContent,
  GlassDialogTitle,
} from '@/components/liquid-glass/glass-dialog';
import {
  GlassAccordion,
  GlassAccordionContent,
  GlassAccordionItem,
  GlassAccordionTrigger,
} from '@/components/liquid-glass/glass-accordion';
import { Switch } from '@/components/liquid-glass/controls/Switch';
import { Tooltip } from './Tooltip';

const sections = [
  ['cards', '卡牌展厅', GalleryHorizontal],
  ['pack', '拆卡包', Package],
  ['match', '翻牌挑战', Gamepad],
  ['vault', '我的卡册', BookOpen],
  ['library', '工艺坊', Gem],
] as const;

interface HeaderProps {
  page: Page;
  viewKey: string;
  dark: boolean;
  muted: boolean;
  onPage: (page: Page) => void;
  onSearch: () => void;
  onTheme: (anchor?: Element | null) => void;
  onSound: () => void;
  onSettings: () => void;
}

const MOBILE_DOCK_QUERY = '(max-width: 800px) and (min-height: 531px), (max-width: 800px) and (orientation: portrait)';
const COMPACT_HEADER_QUERY = '(max-width: 1120px), ((max-height: 530px) and (orientation: landscape))';
const scrollAreas = '.album-scroll, .exhibition-scroll, .atelier, .atelier-editor, .pack-room, .match-room';

function useMedia(query: string) {
  return useSyncExternalStore(
    onStoreChange => {
      const mql = matchMedia(query);
      mql.addEventListener('change', onStoreChange);
      return () => mql.removeEventListener('change', onStoreChange);
    },
    () => matchMedia(query).matches,
    () => false,
  );
}

function scrollCurrentTop() {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  for (const area of document.querySelectorAll(scrollAreas)) {
    if (area.scrollTop) area.scrollTo({ top: 0, behavior: reduced ? 'instant' : 'smooth' });
  }
}

function PageNav({ className, children }: { className: string; children: ReactNode }) {
  const tap = useRef<{ id: number; x: number; y: number; item: Element } | null>(null);
  const selected = '[role="radio"][aria-checked="true"], [role="tab"][aria-selected="true"]';
  const cancel = () => { tap.current = null; };

  return (
    <nav className={className} aria-label="主导航"
      onPointerDownCapture={event => {
        const item = (event.target as Element).closest(selected);
        tap.current = item && event.isPrimary && event.button === 0
          ? { item, id: event.pointerId, x: event.clientX, y: event.clientY }
          : null;
      }}
      onPointerMoveCapture={event => {
        const start = tap.current;
        if (start && start.id === event.pointerId && Math.hypot(event.clientX - start.x, event.clientY - start.y) > 8) cancel();
      }}
      onPointerCancelCapture={cancel}
      onPointerLeave={event => { if (event.buttons) cancel(); }}
      onClickCapture={event => {
        // The glass controls synthesize clicks when dragging to a new item.
        if (!event.isTrusted) return;
        const item = (event.target as Element).closest(selected);
        if (item && (event.detail === 0 || tap.current?.item === item)) scrollCurrentTop();
        cancel();
      }}
    >
      {children}
    </nav>
  );
}

export function SkyHeader({ page, dark, muted, onPage, onSearch, onTheme, onSound, onSettings }: HeaderProps) {
  const mobileDock = useMedia(MOBILE_DOCK_QUERY);
  const compact = useMedia(COMPACT_HEADER_QUERY);
  const barSize = mobileDock || compact ? 'md' : 'lg';

  const navOptions = useMemo(
    () =>
      sections.map(([id, label, Icon]) => ({
        value: id as Page,
        label,
        icon: <Icon variant="line-duo" strokeWidth={1.9} />,
      })),
    [],
  );

  const tabBarItems = useMemo(
    () =>
      sections.map(([id, label, Icon]) => ({
        value: id as Page,
        label,
        icon: (
          <span className="grid size-full place-items-center">
            <Icon size={21} variant="line-duo" strokeWidth={1.9} />
          </span>
        ),
      })),
    [],
  );

  function select(id: Page) {
    if (page === id) {
      scrollCurrentTop();
      return;
    }
    onPage(id);
  }

  const theme = dark ? '切换日景' : '切换夜景';
  const sound = muted ? '开启音效' : '关闭音效';

  return (
    <>
      <header className="sky-header">
        <button className="brand" onClick={() => select('cards')} aria-label="Shadowbox 首页">
          <img alt="" width="40" height="40" src="/favicon.svg" />
          <span lang="en">Shadowbox</span>
        </button>

        {!mobileDock && (
          <PageNav className="primary-nav-glass">
            <GlassTabs<Page>
              aria-label="主导航"
              size={barSize}
              value={page}
              onValueChange={select}
              options={navOptions}
              highlightClassName="bg-white/95 text-[#154fc8] shadow-xs dark:bg-white/16 dark:text-[#85ceff]"
            />
          </PageNav>
        )}

        <div className="sky-tools-glass">
          <GlassButtonGroup aria-label="快捷操作" size={barSize}>
            <Tooltip label="搜索卡包" shortcut="/">
              <GlassButtonGroupItem aria-label="搜索卡包" aria-haspopup="dialog" className="px-0" onClick={onSearch}>
                <Search />
              </GlassButtonGroupItem>
            </Tooltip>
            <GlassButtonGroupSeparator />
            <Tooltip label={sound} shortcut="M">
              <GlassButtonGroupItem aria-label={sound} className="px-0" onClick={onSound}>
                <ToggleIcon active={muted} on={VolumeX} off={Volume2} />
              </GlassButtonGroupItem>
            </Tooltip>
            <Tooltip label={theme} shortcut="T">
              <GlassButtonGroupItem aria-label={theme} className="px-0" onClick={e => onTheme(e.currentTarget)}>
                <ToggleIcon active={dark} on={Sun} off={Moon} />
              </GlassButtonGroupItem>
            </Tooltip>
            <Tooltip label="设置与玩法">
              <GlassButtonGroupItem aria-label="设置与玩法" aria-haspopup="dialog" className="px-0" onClick={onSettings}>
                <Settings />
              </GlassButtonGroupItem>
            </Tooltip>
          </GlassButtonGroup>
        </div>
      </header>

      {mobileDock && (
        <PageNav className="mobile-tab-dock">
          <GlassTabBar<Page>
            aria-label="主导航"
            items={tabBarItems}
            value={page}
            onValueChange={select}
            className="w-[min(460px,calc(100vw-24px))]"
          />
        </PageNav>
      )}
    </>
  );
}

interface SettingsProps {
  open: boolean;
  dark: boolean;
  muted: boolean;
  stereo: boolean;
  printed: boolean;
  gyro: boolean;
  gyroSupported: boolean;
  gyroDenied: boolean;
  onTheme: () => void;
  onSound: () => void;
  onStereo: () => void;
  onPrint: () => void;
  onGyro: () => void;
  onHide?: () => void;
  onClose: () => void;
}

export function Preferences(props: SettingsProps) {
  const switchColor = props.dark ? '#ffcf58' : '#2462eb';
  const switches = [
    ['夜景', Moon, props.dark, props.onTheme, 'T'],
    ['交互音效', Volume2, !props.muted, props.onSound, 'M'],
    ['立体视差', Layers, props.stereo, props.onStereo, '2'],
    ['卡面铭文', Type, props.printed, props.onPrint, 'X'],
    ['随设备倾斜', Compass, props.gyro, props.onGyro, ''],
  ] as const;

  return (
    <GlassDialog open={props.open} onOpenChange={next => { if (!next) props.onClose(); }}>
      <GlassDialogContent className="settings-glass-dialog w-[min(29rem,calc(100%-1.5rem))] gap-3">
        <div className="glass-dialog-head">
          <GlassDialogTitle className="text-[19px] font-bold tracking-tight">设置与玩法</GlassDialogTitle>
          <GlassDialogClose aria-label="关闭设置" className="!h-9 !w-9 shrink-0 !p-0">
            <X />
          </GlassDialogClose>
        </div>

        <GlassScrollArea className="preferences-scroll-area min-h-0 flex-1" viewportClassName="preferences-scroll" insetRight={4} insetBlock={6}>
          <div className="preferences-list">
            {switches.map(([label, Icon, checked, toggle, key]) => {
              if (!key && !props.gyroSupported) return null;
              return (
                <div key={label} className="preference-row">
                  <div className="preference-lead">
                    <span className="preference-icon" aria-hidden="true"><Icon size={18} /></span>
                    <span className="preference-name">{label}</span>
                    {key && <kbd className="preference-kbd">{key}</kbd>}
                  </div>
                  <Switch
                    label=""
                    size="sm"
                    checked={checked}
                    onChange={() => toggle()}
                    color={switchColor}
                    theme={props.dark ? 'dark' : 'light'}
                  />
                </div>
              );
            })}

            {props.gyroDenied && (
              <p className="preference-warn" role="status">
                暂时无法使用陀螺仪，请在浏览器中允许访问动作与方向。
              </p>
            )}

            {props.onHide && (
              <button type="button" className="preference-action-row" data-kubai-trigger onClick={props.onHide}>
                <span className="preference-lead">
                  <span className="preference-icon" aria-hidden="true"><EyeOff size={18} /></span>
                  <span className="preference-name">隐藏界面</span>
                  <kbd className="preference-kbd">H</kbd>
                </span>
                <ChevronRight size={17} className="opacity-60" />
              </button>
            )}
          </div>

          <div className="preferences-guide">
            <GlassAccordion variant="tiles" className="w-full">
              <GlassAccordionItem value="collect" className="px-4">
                <GlassAccordionTrigger className="py-3.5 text-[14px]">怎么集齐卡牌？</GlassAccordionTrigger>
                <GlassAccordionContent className="pb-4 text-[13px] leading-relaxed opacity-85">
                  <p className="mb-2">每次免费拆出三张不同的卡。只要当前卡包还没集齐，就至少有一张新卡。点爱心许愿，未获得的心愿卡在抽取时有三倍权重。</p>
                  <p className="mb-2">翻牌挑战中，记住位置并找出所有配对。通关会优先送出一张还未获得的心愿卡。</p>
                  <p>相同画面在不同卡包中只计一张。进度、心愿、镀膜和最佳步数保存在当前浏览器，清除网站数据会清空记录。</p>
                </GlassAccordionContent>
              </GlassAccordionItem>
              <GlassAccordionItem value="shortcuts" className="px-4">
                <GlassAccordionTrigger className="py-3.5 text-[14px]">手势与快捷键</GlassAccordionTrigger>
                <GlassAccordionContent className="pb-4 text-[13px] leading-relaxed opacity-85">
                  <p className="mb-2">左右拖动或按方向键切卡，点击中央卡牌放大。精赏时双击或双指缩放，按 F 翻面，L 打开放大镜，0 重置缩放。</p>
                  <p>按 [ 和 ] 切换卡包，按 / 或 ⌘ K 搜索。按 G 切换展墙，按 H 隐藏或恢复界面，Esc 返回。</p>
                </GlassAccordionContent>
              </GlassAccordionItem>
            </GlassAccordion>
          </div>
        </GlassScrollArea>
      </GlassDialogContent>
    </GlassDialog>
  );
}
