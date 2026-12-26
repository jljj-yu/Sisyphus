import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MOUNTAINS, getMountain } from '../dist/engine.js';
import { getSceneTheme } from '../dist/scene-theme.js';

const COLOR_KEYS = ['surface', 'raised', 'ink', 'muted', 'accent', 'onAccent', 'edge', 'chrome', 'chromeInk'];
const FAMILIES = ['woodland', 'stone', 'snow', 'desert', 'celestial', 'archive', 'metal'];
const luminance = hex => {
  const rgb = hex.slice(1).match(/../g).map(value => parseInt(value, 16) / 255)
    .map(value => value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4);
  return .2126 * rgb[0] + .7152 * rgb[1] + .0722 * rgb[2];
};
const contrast = (a, b) => {
  const values = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (values[0] + .05) / (values[1] + .05);
};

test('every real mountain has an explicit, complete scene palette', () => {
  for (const { theme } of MOUNTAINS) {
    const colors = getSceneTheme(theme);
    assert.equal(colors.id, theme, `${theme} must not silently fall back to the first hill`);
    assert(FAMILIES.includes(colors.family));
    assert.equal(typeof colors.motif, 'string');
    assert(colors.motif.length > 0);
    assert.deepEqual(Object.keys(colors).sort(), ['id', 'family', 'motif', ...COLOR_KEYS].sort());
    for (const key of COLOR_KEYS) assert.match(colors[key], /^#[\da-f]{6}$/i, `${theme}.${key}`);
  }
});

test('normal and secondary text remain readable on both surfaces and action colors', () => {
  for (const { theme } of MOUNTAINS) {
    const colors = getSceneTheme(theme);
    for (const [foreground, background] of [
      ['ink', 'surface'], ['ink', 'raised'], ['muted', 'surface'], ['muted', 'raised'],
      ['onAccent', 'accent'], ['chromeInk', 'chrome'],
    ]) {
      const ratio = contrast(colors[foreground], colors[background]);
      assert(ratio >= 4.5, `${theme}: ${foreground} on ${background} is only ${ratio.toFixed(2)}:1`);
    }
  }
});

test('theme continuity covers legacy and indefinitely generated mountains', () => {
  const legacy = getMountain({ cycle: 4, legacyMountain: 'olympus' });
  assert.equal(getSceneTheme(legacy.theme).id, legacy.theme);
  for (const cycle of [22, 23, 24, 25, 100, 1000, 1000000]) {
    const mountain = getMountain({ cycle });
    assert.equal(getSceneTheme(mountain.theme).id, mountain.theme);
  }
});

test('upgrade text remains legible over the worst-case scenery at the lightest wash', () => {
  // Mirror folio-finish.css. Test dark terrain behind light paper and
  // bright stars behind dark paper, including the backdrop filter limits.
  const mix = (a, b, t) => {
    const channels = hex => hex.slice(1).match(/../g).map(n => parseInt(n, 16));
    const other = channels(b);
    return '#' + channels(a).map((value, i) =>
      Math.round(t * value + (1 - t) * other[i]).toString(16).padStart(2, '0')).join('');
  };
  for (const { theme } of MOUNTAINS) {
    const p = getSceneTheme(theme), dark = p.family === 'celestial';
    const paper = dark ? mix(p.surface, '#8c8c8c', .66) : mix(p.raised, '#303030', .66);
    const ink = dark ? mix(p.ink, '#ffffff', .65) : mix(p.ink, '#000000', .55);
    const muted = dark ? mix(p.muted, '#ffffff', .48) : mix(p.muted, '#000000', .55);
    for (const color of [ink, muted, mix(ink, p.accent, .76)]) {
      assert(contrast(color, paper) >= 4.5, theme + ' upgrade text ' + color);
    }
  }
});

test('palettes retain scene-specific accents and distinctive material families', () => {
  assert.equal(getSceneTheme('taishan').family, 'woodland');
  assert.equal(getSceneTheme('snow').family, 'snow');
  assert.equal(getSceneTheme('mars').family, 'desert');
  assert.equal(getSceneTheme('city').family, 'metal');
  assert.equal(getSceneTheme('library').family, 'archive');
  assert.equal(getSceneTheme('cosmos').family, 'celestial');
  const accents = MOUNTAINS.map(({ theme }) => getSceneTheme(theme).accent);
  assert.equal(new Set(accents).size, MOUNTAINS.length, 'every stage has an authored accent');
  assert(luminance(getSceneTheme('cosmos').surface) < .06);
  assert(luminance(getSceneTheme('library').surface) > .6);
});

test('every scene selects its own engraving at the correct height in the border artwork', () => {
  const asset = file => readFileSync(new URL('../dist/' + file, import.meta.url), 'utf8');
  const art = asset('art/folio-landmarks.svg');
  const css = asset('folio-finish.css');
  const offsets = new Map([...art.matchAll(/<g id="([\w-]+)"(?: transform="translate\(0 (\d+)\)")?>/g)]
    .map(([,theme,y]) => [theme, Number(y || 0)]));
  const rows = new Map([...css.matchAll(/\[data-ui-theme="([\w-]+)"\]\s*\{\s*--engraving:\s*(\d+)/g)]
    .map(([,theme,n]) => [theme, Number(n)]));
  assert.equal(new Set(rows.values()).size, MOUNTAINS.length);
  for (const { theme } of MOUNTAINS) {
    assert.equal(offsets.get(theme), rows.get(theme) * 20, theme);
  }
});

test('palette lookup is immutable and unknown scenes fall back safely', () => {
  const hill = getSceneTheme('hill');
  for (const value of [undefined, null, '', 'missing-mountain', '__proto__', 'constructor']) {
    assert.strictEqual(getSceneTheme(value), hill);
  }
  assert.strictEqual(getSceneTheme('mars'), getSceneTheme('mars'));
  assert(Object.isFrozen(getSceneTheme('mars')));
  assert.throws(() => { getSceneTheme('mars').ink = '#000000'; }, TypeError);
});
