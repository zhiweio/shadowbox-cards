import { flushSync } from 'react-dom';
import { sweepFrom, sweepPage } from '@/components/liquid-glass/glass-sweep';

const THEME_TURN = {
  look: 'band' as const,
  gather: 110,
  hold: 1,
  strike: 1,
  snap: 100,
  rippleRun: 420,
  release: 130,
  run: 560,
  tight: 26,
  curve: 0.14,
  alpha: 1.05,
  brightness: 1.15,
  dim: 1.15,
  swell: 0.16,
  tones: 0,
  soft: 1.2,
  dusk: 0.08,
};

const DAY_WAVE = ['#1650be', '#2462eb', '#78c6ff', '#eaf5ff'];
const NIGHT_WAVE = ['#0c1e43', '#1d4ed8', '#85ceff', '#ffcf58'];

export function syncDocumentTheme(dark: boolean) {
  const root = document.documentElement;
  root.dataset.theme = dark ? 'obsidian' : 'gallery';
  root.classList.toggle('dark', dark);
  root.style.removeProperty('background-color');
  const color = getComputedStyle(root).getPropertyValue('--bg-page').trim();
  if (color) {
    document.querySelectorAll('meta[name="theme-color"]').forEach(tag => tag.setAttribute('content', color));
  }
}

export function runThemeSweep(nextDark: boolean, apply: () => void, anchor?: Element | null) {
  const change = () => {
    flushSync(() => {
      syncDocumentTheme(nextDark);
      apply();
    });
  };
  if (!anchor) {
    change();
    return;
  }
  const played = sweepPage({
    ...sweepFrom(anchor, 'top'),
    colors: nextDark ? NIGHT_WAVE : DAY_WAVE,
    tune: THEME_TURN,
    work: Promise.resolve(),
    change,
  });
  if (!played) change();
}
