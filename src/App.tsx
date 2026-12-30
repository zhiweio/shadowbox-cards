import { Component, lazy, type ReactNode, Suspense, useEffect, useLayoutEffect, useState } from 'react';
import { Eye, LoaderCircle } from '@/components/Icons';
import { GlassButton } from '@/components/liquid-glass';
import { SkySurface } from '@/components/SkySurface';
import { GlassToaster, toast } from '@/components/liquid-glass/glass-toast';
import { defaultParallaxFoley as foley } from '@/lib/parallax-cards/audio/packFoleySynth';
import { useParallaxTilt } from '@/lib/parallax-cards/physics/useParallaxTilt';
import { getEnrichedPack } from '@/lib/parallax-cards/presets/packRegistry';
import { PARALLAX_PACK_IDS } from '@/lib/parallax-cards/presets/sevenPacksCatalog';
import type { CardRenderMode, ParallaxCardItem, StudioThemeMode } from '@/lib/parallax-cards/types';
import { initialBeat, initialVfx, readRoute, writeRoute, type Page, type Route } from '@/lib/navigation';
import { runThemeSweep, syncDocumentTheme } from '@/lib/themeSweep';
import { Preferences, SkyHeader } from '@/components/SkyHeader';
import { CardInspectionModal } from '@/components/CardInspectionModal';
import { CommandPackPalette } from '@/components/CommandPackPalette';
import { CelestialSky } from '@/components/CelestialSky';
import { Exhibition } from '@/components/Exhibition';

const PackRoom = lazy(() => import('@/components/PackRoom').then(m => ({ default: m.PackRoom })));
const VaultArchiveView = lazy(() => import('@/components/VaultArchiveView').then(m => ({ default: m.VaultArchiveView })));
const MatchRoom = lazy(() => import('@/components/MatchRoom').then(m => ({ default: m.MatchRoom })));
const CraftAtelierView = lazy(() => import('@/components/CraftAtelierView').then(m => ({ default: m.CraftAtelierView })));

class LazyPage extends Component<{ children: ReactNode; onBack: () => void }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (this.state.failed) {
      return (
        <div className="sky-loading justify-items-center gap-3 px-5 text-center">
          <p role="alert" className="text-lg font-semibold text-[var(--ink-primary)]">暂时无法打开此页</p>
          <div className="flex flex-wrap justify-center gap-2">
            <button type="button" className="glass-cta-primary rounded-full px-5 py-3" onClick={this.props.onBack}>
              返回展厅
            </button>
            <button type="button" className="px-4 py-3 underline" onClick={() => window.location.reload()}>
              重新加载页面
            </button>
          </div>
        </div>
      );
    }

    return (
      <Suspense fallback={<div className="sky-loading" role="status"><LoaderCircle size={28}/>载入中</div>}>
        {this.props.children}
      </Suspense>
    );
  }
}

function saved(key: string) {
  try { return localStorage.getItem('shadowbox.' + key); } catch { return null; }
}

function save(key: string, value: string) {
  try { localStorage.setItem('shadowbox.' + key, value); } catch { /* Session-only settings */ }
}

function preferredTheme(): StudioThemeMode {
  const pref = new URLSearchParams(location.search).get('theme')?.toLowerCase() || saved('theme');
  return pref === 'obsidian' || pref === 'dark' ? 'obsidian' : 'gallery';
}

foley.setMuted(saved('muted') === 'true');
type Preview = { card: ParallaxCardItem; deck: ParallaxCardItem[] };

export default function App() {
  const [route, setRoute] = useState(readRoute);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [panel, setPanel] = useState<'settings' | 'search' | 'browse' | null>(null);
  const [studioTheme, setStudioTheme] = useState(preferredTheme);
  const [renderMode, setRenderMode] = useState<CardRenderMode>(() => saved('mode') === '2d' ? '2d' : '3d');
  const [showTypography, setShowTypography] = useState(() => saved('print') !== 'false');
  const [hideChrome, setHideChrome] = useState(false);
  const [soundMuted, setSoundMuted] = useState(foley.isMuted());
  const [gyroEnabled, setGyroEnabled] = useState(false);
  const { gyroSupported, requestGyroPermission } = useParallaxTilt({ enabled: false });
  const [gyroDenied, setGyroDenied] = useState(false);
  const [ripVfx, setRipVfx] = useState(() => initialVfx(route.pack));
  const [demoRunning, setDemoRunning] = useState(false);
  const { page, pack, layout, index, inspecting } = route;
  const edition = getEnrichedPack(pack);
  const inspection = inspecting ? { card: edition.cards[index], deck: edition.cards } : preview;
  const covered = !!(panel || inspection);
  const canHide = page === 'pack' || page === 'cards';
  const dark = studioTheme === 'obsidian';

  useLayoutEffect(() => {
    syncDocumentTheme(dark);
  }, [dark]);

  useLayoutEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const root = document.documentElement;
    const measure = () => {
      if (viewport.scale !== 1) return;
      const inset = Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop);
      root.style.setProperty('--viewport-height', viewport.height + 'px');
      root.style.setProperty('--viewport-top', viewport.offsetTop + 'px');
      root.style.setProperty('--keyboard-inset', inset + 'px');
    };
    measure();
    viewport.addEventListener('resize', measure);
    viewport.addEventListener('scroll', measure);
    return () => {
      viewport.removeEventListener('resize', measure);
      viewport.removeEventListener('scroll', measure);
    };
  }, []);

  useEffect(() => foley.subscribe(muted => {
    setSoundMuted(muted);
    save('muted', String(muted));
  }), []);

  useEffect(() => {
    const onPop = () => {
      const updated = readRoute();
      setRoute(updated);
      setStudioTheme(preferredTheme());
      setRipVfx(initialVfx(updated.pack));
      setPanel(null);
      setPreview(null);
      setHideChrome(false);
      setDemoRunning(false);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  function navigate(change: Partial<Route>, replace = false) {
    const next = { ...route, ...change };
    if (next.page !== 'vault') next.album = 'all';
    if (next.pack !== pack) {
      next.index = change.index ?? 0;
      setRipVfx(getEnrichedPack(next.pack).theme.defaultRipVfx ?? 'slash');
      foley.playReseal();
    }
    if (next.page !== page || next.pack !== pack) {
      setDemoRunning(false);
      setHideChrome(false);
    }
    setPanel(null);
    setRoute(next);
    writeRoute(next, replace);
  }

  function openPage(next: Page) {
    if (page === next && !(page === 'cards' && layout !== 'carousel')) return;
    navigate({ page: next, layout: 'carousel' });
    foley.playInspectPop();
  }

  function showRewards() {
    navigate({ page: 'vault', album: 'owned' });
    foley.playInspectPop();
  }

  function toggleTheme(anchor?: Element | null) {
    const nextDark = !dark;
    const theme: StudioThemeMode = nextDark ? 'obsidian' : 'gallery';
    const commit = () => {
      setStudioTheme(theme);
      save('theme', theme);
      const url = new URL(location.href);
      url.searchParams.set('theme', theme);
      history.replaceState(history.state, '', url);
    };
    foley.playInspectPop();
    runThemeSweep(nextDark, commit, anchor);
  }

  function toggleSound() {
    if (!foley.toggleMute()) foley.playInspectPop();
  }

  function changeMode(mode: CardRenderMode) {
    setRenderMode(mode);
    save('mode', mode);
  }

  function changePrint(show: boolean) {
    setShowTypography(show);
    save('print', String(show));
  }

  async function toggleGyro() {
    const enable = !gyroEnabled && await requestGyroPermission();
    setGyroEnabled(enable);
    const denied = !gyroEnabled && !enable;
    setGyroDenied(denied);
    if (denied) toast.warning('暂时无法使用陀螺仪', { description: '请在浏览器中允许访问动作与方向。' });
  }

  function closeInspection() {
    if (inspecting) {
      if (history.state?.inspection) history.back();
      else navigate({ inspecting: false }, true);
    } else setPreview(null);
    foley.playDropBack();
  }

  function previewCard(card: ParallaxCardItem, deck: ParallaxCardItem[]) {
    setPreview({ card, deck });
    foley.playInspectPop();
  }

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing || event.altKey) return;
      if (event.target instanceof Element && event.target.closest('[data-glass-popup], [aria-haspopup][aria-expanded=true]')) return;
      const key = event.key.toLowerCase();
      if (event.metaKey || event.ctrlKey) {
        if (key === 'k' && !inspection) {
          event.preventDefault();
          if (event.repeat) return;
          setPanel(panel === 'search' ? null : 'search');
        }
        return;
      }
      if (panel || event.target instanceof HTMLElement && event.target.closest('input,textarea,select,[contenteditable]')) return;
      if (event.repeat && key !== '[' && key !== ']') return;
      if (key === 'm') toggleSound();
      else if (key === 't') toggleTheme();
      else if (key === '2') changeMode(renderMode === '3d' ? '2d' : '3d');
      else if (key === 'x') changePrint(!showTypography);
      else if (inspection) return;
      else if (key === '/') {
        event.preventDefault();
        setPanel('search');
      } else if (key === 'h' && canHide) setHideChrome(!hideChrome);
      else if (key === 'escape') {
        if (hideChrome) setHideChrome(false);
        else if (page === 'cards' && layout === 'grid') navigate({ layout: 'carousel' }, true);
      } else if (key === '[' || key === ']') {
        const count = PARALLAX_PACK_IDS.length;
        const n = PARALLAX_PACK_IDS.indexOf(pack) + (key === '[' ? -1 : 1);
        if (page !== 'match') navigate({ pack: PARALLAX_PACK_IDS[(n + count) % count], page: page === 'vault' ? 'cards' : page }, true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const optical = {
    studioTheme, renderMode, showTypography, gyroEnabled,
    onTypographyChange: changePrint,
    onRenderModeChange: changeMode,
  };
  const choosePack = () => setPanel('browse');
  return (
    <SkySurface>
      <div className="sky-app" data-page={page} data-quiet={hideChrome}>
        <CelestialSky/>
        <div className="stage-shell" inert={covered}>
          {hideChrome
            ? (
              <GlassButton
                size="md"
                aria-label="恢复界面"
                className="sky-recover w-10 !px-0"
                onClick={() => setHideChrome(false)}
              >
                <Eye/>
              </GlassButton>
            )
            : <SkyHeader page={page} viewKey={[page, layout, pack].join('/')} muted={soundMuted} dark={dark} onPage={openPage}
                onSound={toggleSound} onTheme={toggleTheme} onSearch={() => setPanel('search')} onSettings={() => setPanel('settings')}/>}
          <main>
            {page === 'cards' && <Exhibition
              key={pack} pack={edition} index={index} layout={layout}
              stereo={renderMode === '3d'} printed={showTypography} gyro={gyroEnabled}
              hidden={hideChrome} paused={covered}
              onLayout={next => navigate({ layout: next }, true)}
              onSelect={next => navigate({ index: next }, true)}
              onInspect={next => {
                foley.playInspectPop();
                navigate({ index: next, inspecting: true });
              }}
              onUnpack={() => openPage('pack')} onChoosePack={choosePack}
              onHide={() => setHideChrome(true)}
            />}
            <LazyPage key={page} onBack={() => openPage('cards')}>
              {page === 'pack' && <PackRoom
                key={pack} {...optical} packId={pack} cards={edition.cards} packTheme={edition.theme}
                initialBeat={initialBeat()} ripVfx={ripVfx} onRipVfxChange={setRipVfx}
                hideChrome={hideChrome} enableFakeoutUpgrade showPhaseHud soundEnabled={!soundMuted}
                demoRunning={demoRunning} onDemoRunningChange={setDemoRunning}
                onChoosePack={choosePack} onOpenAlbum={showRewards} onInspectCard={previewCard}
              />}
              {page === 'match' && <MatchRoom
                paused={covered} soundEnabled={!soundMuted}
                onOpenAlbum={showRewards} onInspectCard={previewCard}
              />}
              {page === 'vault' && <VaultArchiveView
                activePackId={pack} mode={route.album}
                setMode={album => navigate({ album }, true)}
                onOpenPackInShowcase={id => navigate({ pack: id, page: 'cards', layout: 'carousel', index: 0 })}
                onOpenPackToUnpack={id => navigate({ pack: id, page: 'pack' })}
                onInspectCard={(card, id) => previewCard(card, getEnrichedPack(id).cards)}
              />}
              {page === 'library' && <CraftAtelierView
                key={pack} {...optical} pack={edition} index={index} soundEnabled={!soundMuted}
                onChoosePack={choosePack} onSelect={next => navigate({ index: next }, true)} onSound={toggleSound}
              />}
            </LazyPage>
          </main>
        </div>
        {inspection && <CardInspectionModal
          {...optical} {...inspection} soundMuted={soundMuted} onClose={closeInspection}
          onSelectCard={card => {
            if (inspecting) navigate({ index: edition.cards.indexOf(card) }, true);
            else setPreview({ card, deck: inspection.deck });
          }}
        />}
        <Preferences
          open={panel === 'settings'}
          dark={dark} muted={soundMuted} stereo={renderMode === '3d'} printed={showTypography}
          gyro={gyroEnabled} gyroSupported={gyroSupported} gyroDenied={gyroDenied}
          onTheme={() => toggleTheme()} onSound={toggleSound} onGyro={toggleGyro}
          onStereo={() => changeMode(renderMode === '3d' ? '2d' : '3d')}
          onPrint={() => changePrint(!showTypography)}
          onHide={canHide ? () => { setPanel(null); setHideChrome(true); } : undefined}
          onClose={() => setPanel(null)}
        />
        <CommandPackPalette
          open={panel === 'search' || panel === 'browse'}
          focusSearch={panel === 'search'}
          page={page} activePackId={pack} onClose={() => setPanel(null)}
          onSelectPack={(id, i) => navigate({ pack: id, index: i ?? (id === pack ? index : 0), page: page === 'vault' || page === 'match' ? 'cards' : page })}
          onSelectAndUnpack={id => navigate({ pack: id, page: 'pack' })}
        />
        <GlassToaster
          side="top"
          align="end"
          title="通知"
          labels={{ less: '收起', clear: '清除' }}
          aria-label="通知"
          offset={16}
        />
      </div>
    </SkySurface>
  );
}
