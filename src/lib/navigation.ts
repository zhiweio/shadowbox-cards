import { PARALLAX_PACK_CATALOG, type ParallaxPackId } from './parallax-cards/presets/sevenPacksCatalog.ts';
import { RIP_VFX_OPTIONS, type PackBeat, type RipVfxArchetype } from './parallax-cards/types.ts';

export type Page = 'cards' | 'pack' | 'match' | 'vault' | 'library';
export type Layout = 'carousel' | 'grid';
export type AlbumFilter = 'all' | 'owned' | 'favorites' | 'packs';
export interface Route {
  album: AlbumFilter;
  page: Page;
  pack: ParallaxPackId;
  layout: Layout;
  index: number;
  inspecting: boolean;
}

const aliases: Record<string, ParallaxPackId> = {
  leg:'leg-couture', legs:'leg-couture', silk:'leg-couture', hosiery:'leg-couture', stockings:'leg-couture',
  '21':'all-new-21', new21:'all-new-21', 'all-new':'all-new-21', 'new-chase':'all-new-chase',
  latest:'latest-duo', new:'latest-duo', duo:'latest-duo', 'nami-shizuka':'latest-duo',
  onepiece:'nami', 'one-piece':'nami', doraemon:'shizuka', chase:'all-chase', noir:'all-noir', pure:'all-pure',
  'zhu-yuan':'zhuyuan', jane:'janedoe', 'jane-doe':'janedoe', hoshimi:'miyabi', 'hoshimi-miyabi':'miyabi',
};

export function readRoute(): Route {
  const params = new URLSearchParams(location.search);
  const value = (params.get('view') || location.hash.slice(1)).toLowerCase();
  const page: Page = value === 'pack' || value === 'match' || value === 'vault' || value === 'library' ? value : 'cards';
  const requested = params.get('pack')?.toLowerCase().trim() ?? '';
  const pack = Object.hasOwn(aliases, requested) ? aliases[requested]
    : Object.hasOwn(PARALLAX_PACK_CATALOG, requested) ? requested as ParallaxPackId : 'celestial';
  const entry = PARALLAX_PACK_CATALOG[pack];
  const mode = params.get('mode')?.toLowerCase() ?? '';
  const layout = mode === 'grid' || params.get('layout') === 'grid' ? 'grid' : 'carousel';
  const inspecting = page === 'cards' && ['spotlight', 'single', 'focus'].includes(mode);
  const card = params.get('card')?.trim() ?? null;
  const roleParam = (params.get('role') ?? params.get('character') ?? '').toLowerCase().trim();
  const composite = card?.match(/^([a-z][a-z0-9-]*):(\d{1,3})$/i);
  const targetRole = composite ? composite[1].toLowerCase() : roleParam || null;
  const cardToken = composite ? composite[2] : card;
  const upper = cardToken?.toUpperCase() ?? null;
  const numeric = cardToken && /^\d{1,3}$/.test(cardToken) ? Number(cardToken) : null;
  const cardRole = (id: string) => id.replace(/-v\d+-\d{1,3}$/, '').toLowerCase();
  const index = Math.max(0, entry.cards.findIndex(c => {
    if (targetRole && cardRole(c.id) !== targetRole) return false;
    return c.id === card || (upper && c.code.toUpperCase() === upper) || (numeric !== null && numeric === c.number);
  }));
  const filter = page === 'vault' ? params.get('filter') : null;
  const album = filter === 'owned' || filter === 'favorites' || filter === 'packs' ? filter : 'all';
  return { page, pack, layout, inspecting, index, album };
}

export function writeRoute(route: Route, replace: boolean) {
  const url = new URL(location.href);
  url.hash = '';
  const params = url.searchParams;
  const { page, pack, layout, index, inspecting } = route;
  params.set('view', page);
  params.set('pack', pack);
  params.delete('mode');
  params.delete('layout');
  params.delete('card');
  params.delete('role');
  params.delete('character');
  params.delete('beat');
  params.delete('vfx');
  if (page !== 'match') params.delete('daily');
  params.delete('filter');
  if (page === 'vault' && route.album !== 'all') params.set('filter', route.album);
  if (page === 'cards' || page === 'library') {
    if (inspecting) params.set('mode', 'spotlight');
    if (page === 'cards' && layout === 'grid') params.set(inspecting ? 'layout' : 'mode', 'grid');
    if (index || inspecting) params.set('card', PARALLAX_PACK_CATALOG[pack].cards[index].code);
  }
  const inspection = inspecting && (!replace || !!history.state?.inspection);
  window.history[replace ? 'replaceState' : 'pushState']({ inspection }, '', url);
}

export function initialBeat(): PackBeat {
  const b = new URLSearchParams(location.search).get('beat')?.toLowerCase();
  if (b === 'silver-mouth' || b === '2') return 'silver-mouth';
  if (b === 'stack' || b === '3') return 'stack';
  if (b === 'inspect' || b === 'i') return 'inspect';
  if (b === 'slab' || b === '4') return 'slab';
  return 'sealed';
}

export function initialVfx(pack: ParallaxPackId): RipVfxArchetype {
  const vfx = new URLSearchParams(location.search).get('vfx');
  return RIP_VFX_OPTIONS.find(option => option.id === vfx)?.id ??
    PARALLAX_PACK_CATALOG[pack].theme.defaultRipVfx ?? 'slash';
}
