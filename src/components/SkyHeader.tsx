import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import Gallery from 'kubai-icons-react/line/icons/gallery-horizontal';
import Cards from 'kubai-icons-react/line/icons/gamepad';
import Book from 'kubai-icons-react/line/icons/book-open';
import Gem from 'kubai-icons-react/line/icons/gem';
import {
  ChevronRight, Compass, EyeOff, Layers3,
  Moon, Search, Settings, Sun, Type, Volume2, VolumeX, X,
} from 'lucide-react';
import type { Page } from '@/lib/navigation';
import { Tooltip } from './Tooltip';
import { SurfaceDialog } from './SurfaceDialog';

const sections = [
  ['cards', '卡牌展厅', Gallery],
  ['pack', '拆卡包', PackMark],
  ['match', '翻牌挑战', Cards],
  ['vault', '我的卡册', Book],
  ['library', '工艺坊', Gem],
] as const;

export function PackMark({ size = 21 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" strokeWidth="1.7" stroke="currentColor" strokeLinejoin="round" aria-hidden>
      <path d="M4.5 2h15l-.55 3.5v13l.55 3.5h-15l.55-3.5v-13ZM5 5.5h14m-14 13h14" />
      <path d="M12 7.4c.75 3.1 1.4 3.8 4.3 4.6-2.9.8-3.55 1.5-4.3 4.6-.75-3.1-1.4-3.8-4.3-4.6 2.9-.8 3.55-1.5 4.3-4.6Z" fill="currentColor" strokeWidth=".55"/>
    </svg>
  );
}

interface HeaderProps {
  page: Page;
  viewKey: string;
  dark: boolean;
  muted: boolean;
  onPage: (page: Page) => void;
  onSearch: () => void;
  onTheme: () => void;
  onSound: () => void;
  onSettings: () => void;
}

const scrollAreas = '.album-scroll, .exhibition-scroll, .atelier-editor, .pack-room, .match-room';

function useDock(viewKey: string) {
  const nav = useRef<HTMLElement>(null);
  const [folded, setFolded] = useState(false);
  const expand = useRef(() => {});

  useLayoutEffect(() => {
    const mobile = matchMedia('(max-width: 800px) and (min-height: 531px), (max-width: 800px) and (orientation: portrait)');
    let last = 0;
    let distance = 0;
    let closed = false;
    let until = 0;
    let timer = 0;

    function change(next: boolean, immediate = false) {
      clearTimeout(timer);
      if (next === closed) return;
      const wait = until - performance.now();
      if (!immediate && wait > 0) {
        timer = window.setTimeout(() => change(next), wait);
        return;
      }
      closed = next;
      setFolded(next);
      until = performance.now() + 320;
    }

    expand.current = () => change(false, true);
    const reset = () => {
      last = document.querySelector(scrollAreas)?.scrollTop ?? 0;
      distance = 0;
      until = 0;
      closed = false;
      clearTimeout(timer);
      setFolded(false);
    };

    function scroll(event: Event) {
      const area = event.target;
      if (!mobile.matches || !(area instanceof HTMLElement) || !area.matches(scrollAreas)) return;
      const y = Math.max(0, Math.min(area.scrollTop, area.scrollHeight - area.clientHeight));
      const delta = y - last;
      last = y;
      if (y <= 48 || nav.current?.querySelector(':focus-visible')) {
        distance = 0;
        expand.current();
        return;
      }
      if (Math.abs(delta) > area.clientHeight) {
        distance = 0;
        return;
      }
      distance = distance * delta < 0 ? delta : distance + delta;
      if (Math.abs(distance) >= 8) {
        change(distance > 0);
        distance = 0;
      }
    }

    reset();
    mobile.addEventListener('change', reset);
    document.addEventListener('scroll', scroll, { capture: true, passive: true });
    return () => {
      clearTimeout(timer);
      mobile.removeEventListener('change', reset);
      document.removeEventListener('scroll', scroll, true);
    };
  }, [viewKey]);

  return { nav, folded, expand: () => expand.current() };
}

export function SkyHeader({ page, viewKey, dark, muted, onPage, onSearch, onTheme, onSound, onSettings }: HeaderProps) {
  const dock = useDock(viewKey);
  const tabIndex = sections.findIndex(([id]) => id === page);
  function select(id: Page) {
    if (dock.folded) {
      dock.expand();
      return;
    }
    if (page === id) {
      const area = document.querySelector(scrollAreas);
      area?.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
      return;
    }
    onPage(id);
  }
  const theme = dark ? '切换日景' : '切换夜景';
  const sound = muted ? '开启音效' : '关闭音效';
  return (
    <header className="sky-header">
      <button className="brand" onClick={() => onPage('cards')} aria-label="Shadowbox 首页">
        <img alt="" width="40" height="40" src="/favicon.svg" /><span lang="en">Shadowbox</span>
      </button>
      <nav className="primary-nav" aria-label="主导航" ref={dock.nav} data-folded={dock.folded}
        style={{ '--tab': tabIndex } as CSSProperties}
        onFocusCapture={event => { if (event.target.matches(':focus-visible')) dock.expand(); }}>
        {sections.map(([id, label, Icon]) => (
          <button key={id} aria-current={page === id ? 'page' : undefined} onClick={() => select(id)}>
            {Icon === PackMark ? <PackMark size={20}/> : <Icon size={20} variant="line-duo" strokeWidth={2} trigger="none" aria-hidden/>}
            <span>{label}</span>
          </button>
        ))}
      </nav>
      <div className="sky-tools">
        <Tooltip label="搜索卡包" shortcut="/">
          <button aria-label="搜索卡包" onClick={onSearch} aria-haspopup="dialog"><Search size={21}/></button>
        </Tooltip>
        <i aria-hidden/>
        <Tooltip label={sound} shortcut="M">
          <button aria-label={sound} onClick={onSound}>{muted ? <VolumeX size={21}/> : <Volume2 size={21}/>}</button>
        </Tooltip>
        <Tooltip label={theme} shortcut="T">
          <button aria-label={theme} onClick={onTheme}>{dark ? <Sun size={21}/> : <Moon size={21}/>}</button>
        </Tooltip>
        <Tooltip label="设置与玩法">
          <button aria-label="设置与玩法" onClick={onSettings} aria-haspopup="dialog"><Settings size={21}/></button>
        </Tooltip>
      </div>
    </header>
  );
}

interface SettingsProps {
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
  const switches = [
    ['夜景', Moon, props.dark, props.onTheme, 'T'],
    ['交互音效', Volume2, !props.muted, props.onSound, 'M'],
    ['立体视差', Layers3, props.stereo, props.onStereo, '2'],
    ['卡面铭文', Type, props.printed, props.onPrint, 'X'],
    ['随设备倾斜', Compass, props.gyro, props.onGyro, ''],
  ] as const;
  return (
    <SurfaceDialog label="设置与玩法" className="settings-dialog" onDismiss={props.onClose}>
      <div className="dialog-heading">
        <h2>设置与玩法</h2>
        <button className="dialog-x" aria-label="关闭设置" onClick={props.onClose}><X size={19}/></button>
      </div>
      <div className="preferences">
        {switches.map(([label, Icon, checked, toggle, key]) => {
          if (!key && !props.gyroSupported) return null;
          return (
            <button key={label} className="preference-item" role="switch" aria-checked={checked} onClick={toggle}>
              <span><Icon/>{label}</span><span><kbd>{key}</kbd><i/></span>
            </button>
          );
        })}
        {props.gyroDenied && <p role="status">暂时无法使用陀螺仪，请在浏览器中允许访问动作与方向。</p>}
        {props.onHide && <button className="preference-item" onClick={props.onHide}>
          <span><EyeOff/>隐藏界面</span><span><kbd>H</kbd><ChevronRight/></span>
        </button>}
        <details>
          <summary>怎么集齐卡牌？</summary>
          <p>每次免费拆出三张不同的卡。只要当前卡包还没集齐，就至少有一张新卡。点爱心许愿，未获得的心愿卡在抽取时有三倍权重。</p>
          <p>翻牌挑战中，记住位置并找出所有配对。通关会优先送出一张还未获得的心愿卡。</p>
          <p>相同画面在不同卡包中只计一张。进度、心愿、镀膜和最佳步数保存在当前浏览器，清除网站数据会清空记录。</p>
        </details>
        <details>
          <summary>手势与快捷键</summary>
          <p>左右拖动或按方向键切卡，点击中央卡牌放大。精赏时双击或双指缩放，按 F 翻面，L 打开放大镜，0 重置缩放。</p>
          <p>按 [ 和 ] 切换卡包，按 / 或 ⌘ K 搜索。按 G 切换展墙，按 H 隐藏或恢复界面，Esc 返回。</p>
        </details>
      </div>
    </SurfaceDialog>
  );
}
