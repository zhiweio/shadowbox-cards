import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import { PRINT_INK } from '../src/lib/parallax-cards/tokens/motionTokens.ts';

const root = new URL('../', import.meta.url);
const read = path => readFileSync(new URL(path, root), 'utf8');
const css = read('src/styles/tokens.css');
const manifest = JSON.parse(read('public/manifest.webmanifest'));

function colors(light) {
  const definitions = new Map();
  for (const [, gallery, block] of css.matchAll(/^:root(\[data-theme='gallery'\])?\s*\{([^}]+)\}/gm)) {
    if (gallery && !light) continue;
    for (const [, name, value] of block.matchAll(/--([\w-]+):\s*([^;]+);/g)) definitions.set(name, value);
  }
  function resolve(name) {
    const value = definitions.get(name);
    const alias = value?.match(/^var\(--([\w-]+)\)$/);
    if (alias) return resolve(alias[1]);
    assert.match(value, /^#[a-f0-9]{6}$/i, 'Expected an opaque colour for --' + name);
    return value;
  }
  return resolve;
}

function luminance(hex) {
  const [r, g, b] = hex.slice(1).match(/../g).map(channel => {
    const s = parseInt(channel, 16) / 255;
    return s <= .04045 ? s / 12.92 : ((s + .055) / 1.055) ** 2.4;
  });
  return .2126 * r + .7152 * g + .0722 * b;
}

test('day and night text contrast on the stage, panels and primary actions', () => {
  for (const light of [true, false]) {
    const color = colors(light);
    function check(foreground, background) {
      const a = luminance(color(foreground));
      const b = luminance(color(background));
      const ratio = (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
      assert.ok(ratio >= 4.5, [light ? 'day' : 'night', foreground, background, ratio.toFixed(2)].join(' '));
    }
    for (const surface of ['bg-page', 'sky-blue', 'water', 'surface-1', 'surface-2']) {
      for (const ink of ['ink-primary', 'ink-secondary', 'ink-muted', 'sky-accent', 'gold', 'danger']) {
        check(ink, surface);
      }
    }
    check('on-accent', 'accent-solid');
    check('on-accent', 'accent-hover');
    check('on-gold', 'gold');
    check('print-paper', 'print-sea');
  }
});

test('CSS, print textures and launch colours agree', () => {
  const day = colors(true);
  for (const [material, key] of Object.entries({ sea: 'sea', brass: 'brass', paper: 'paper', vermilion: 'wax' })) {
    assert.equal(PRINT_INK[material], day('print-' + key));
  }
  for (const light of [true, false]) {
    const paper = colors(light)('bg-page');
    assert.ok(read('index.html').includes('media="(prefers-color-scheme: ' + (light ? 'light' : 'dark') + ')" content="' + paper + '"'));
  }
  assert.equal(manifest.theme_color, day('bg-page'));
  assert.equal(manifest.background_color, day('bg-page'));
  assert.ok(manifest.icons.some(icon => icon.purpose === 'maskable'));
  assert.deepEqual(new Set(manifest.screenshots.map(item => item.form_factor)), new Set(['wide', 'narrow']));
  for (const { src } of [...manifest.icons, ...manifest.screenshots]) {
    assert.ok(readFileSync(new URL('public' + src, root)).length > 0, src);
  }
});

test('versioned UI, SVG and Canvas paint use flat colours throughout', () => {
  const paint = /(?:linear|radial|conic)-gradient\s*\(|<(?:linear|radial)Gradient\b|create(?:Radial|Linear|Conic)Gradient\s*\(|\.addColorStop\(/i;
  const folders = ['src', 'public'];
  const files = existsSync(new URL('.git', root))
    ? execFileSync('git', ['ls-files', '-z', '--', ...folders], { cwd: root, encoding: 'utf8' }).split('\0')
    : folders.flatMap(dir => readdirSync(new URL(dir, root), { recursive: true }).map(file => dir + '/' + file));
  assert.ok(files.includes('src/styles/tokens.css'));
  for (const file of files) {
    if (!/\.(?:css|tsx?|svg)$/.test(file) || file.endsWith('.d.ts')) continue;
    if (file.startsWith('src/components/liquid-glass/')) continue;
    assert.doesNotMatch(read(file), paint, file);
  }
});
