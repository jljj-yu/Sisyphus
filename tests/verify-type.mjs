/** Node-only equivalent of dist/fonts/verify-coverage.py for the two shipped WOFF2 files. */
import { strict as assert } from 'node:assert';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { brotliDecompressSync } from 'node:zlib';

const root = new URL('../dist/', import.meta.url);
const read = file => readFileSync(new URL(file, root));
const source = JSON.parse(read('fonts/source.json'));

// Read the untransformed cmap directly. No decoding of glyf/loca outlines is needed.
function cmap(file) {
  const data = read('fonts/' + file);
  assert.equal(createHash('sha256').update(data).digest('hex'), source.files[file].sha256, 'Font changed: ' + file);
  assert.equal(data.toString('ascii', 0, 4), 'wOF2');
  let cursor = 48, offset = 0, start, length;
  function uintBase128() {
    let n = 0;
    for (let i = 0; i < 5; i++) {
      const byte = data.readUInt8(cursor++);
      n = n * 128 + (byte & 127);
      if (byte < 128) return n;
    }
    throw Error('Invalid WOFF2 table length');
  }
  for (let i = 0; i < data.readUInt16BE(12); i++) {
    const flags = data.readUInt8(cursor++), tag = flags & 63, transform = flags >> 6;
    if (tag === 63) cursor += 4;
    const originalLength = uintBase128();
    // WOFF2 tag indices: 0 cmap, 10 glyf, 11 loca. The latter two invert the null transform.
    const transformed = tag === 10 || tag === 11 ? transform !== 3 : transform !== 0;
    const storedLength = transformed ? uintBase128() : originalLength;
    if (tag === 0) {
      assert.ok(!transformed);
      start = offset;
      length = originalLength;
    }
    offset += storedLength;
  }
  assert.ok(length, 'Missing cmap: ' + file);
  const decoded = brotliDecompressSync(data.subarray(cursor, cursor + data.readUInt32BE(20)));
  assert.equal(decoded.length, offset);
  return decoded.subarray(start, start + length);
}

function unicodePoints(file) {
  const bytes = cmap(file);
  const word = at => bytes.readUInt16BE(at), long = at => bytes.readUInt32BE(at);
  const points = new Set(), seen = new Set();
  for (let i = 0; i < word(2); i++) {
    const row = 4 + i * 8, platform = word(row), encoding = word(row + 2);
    if (platform !== 0 && !(platform === 3 && [1, 10].includes(encoding))) continue;
    const p = long(row + 4);
    if (seen.has(p)) continue;
    seen.add(p);
    if (word(p) === 4) {
      const count = word(p + 6) / 2;
      const ends = p + 14, starts = ends + 2 * count + 2, deltas = starts + count * 2;
      for (let j = 0; j < count * 2; j += 2) {
        const first = word(starts + j), last = word(ends + j), delta = word(deltas + j);
        const address = deltas + 2 * count + j, displacement = word(address);
        for (let cp = first; cp <= last; cp++) {
          const index = displacement ? word(address + displacement + 2 * (cp - first)) : cp;
          if (displacement && index === 0) continue;
          if ((index + delta) & 0xffff) points.add(cp);
        }
      }
    } else if (word(p) === 12) {
      for (let j = 0; j < long(p + 12); j++) {
        const group = p + 16 + j * 12;
        const first = long(group), last = long(group + 4), glyph = long(group + 8);
        for (let cp = first; cp <= last; cp++) if (glyph + cp - first) points.add(cp);
      }
    }
  }
  return points;
}

const primary = unicodePoints('MaShanZheng-game.woff2');
const complete = unicodePoints('MaShanZheng-full.woff2');
assert.equal(primary.size, source.subsetUnicodeGlyphs);
assert.equal(complete.size, source.originalUnicodeGlyphs);
const files = readdirSync(root, { recursive: true }).filter(file => /\.(js|html|css|svg)$/.test(file));
const chinese = new Set();
for (const file of files) {
  for (const c of read(file).toString('utf8').match(/[\u3400-\u9fff]/g) ?? []) chinese.add(c);
}
assert.ok(chinese.size, 'No game text was scanned');
const missing = points => [...chinese].filter(c => !points.has(c.codePointAt(0))).sort();
const absent = missing(complete);
assert.deepEqual(absent, [], 'Missing Chinese glyphs in full local font: ' + absent.join(''));
for (const c of 'GPT DeepSeek') assert.ok(primary.has(c.codePointAt(0)), 'Missing character name glyph: ' + c);
console.log(JSON.stringify({
  runtimeSourceFiles: files.length, runtimeChineseGlyphs: chinese.size,
  primaryUnicodeGlyphs: primary.size, completeUnicodeGlyphs: complete.size,
  localFullFontFallbackGlyphs: missing(primary).length, missingChineseGlyphs: absent,
  latinCharacterNames: 'covered', integrity: 'passed',
}, null, 2));
