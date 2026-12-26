"""Verify shipped font cmaps against game text, without browser font guessing."""
from pathlib import Path
import hashlib
import json
import re

from fontTools.ttLib import TTFont


folder = Path(__file__).resolve().parent
root = folder.parent
files = sorted(path for path in root.rglob('*')
               if path.suffix in {'.js', '.html', '.css', '.svg'})
text = ''.join(path.read_text(encoding='utf-8') for path in files)
characters = set(re.findall(r'[\u3400-\u9fff]', text))
primary = TTFont(folder / 'MaShanZheng-game.woff2').getBestCmap()
complete = TTFont(folder / 'MaShanZheng-full.woff2').getBestCmap()
missing_primary = sorted(c for c in characters if ord(c) not in primary)
missing_complete = sorted(c for c in characters if ord(c) not in complete)
assert not missing_complete, f'Uncovered game Chinese glyphs: {missing_complete}'
assert all(ord(c) in primary for c in 'GPT DeepSeek'), 'Missing character-name Latin glyph'
metadata = json.loads((folder / 'source.json').read_text())
for name, data in metadata['files'].items():
    actual = hashlib.sha256((folder / name).read_bytes()).hexdigest()
    assert actual == data['sha256'], f'Font integrity mismatch: {name}'
print(json.dumps({
    'runtimeSourceFiles': len(files),
    'runtimeChineseGlyphs': len(characters),
    'primaryUnicodeGlyphs': len(primary),
    'completeUnicodeGlyphs': len(complete),
    'localFullFontFallbackGlyphs': missing_primary,
    'missingChineseGlyphs': missing_complete,
    'latinCharacterNames': 'covered',
    'integrity': 'passed',
}, ensure_ascii=False, indent=2))
