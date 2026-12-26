import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {cragArt} from '../dist/crag-art.js';
import {CRAGS} from '../dist/crag-hunt.js';

const roster=Object.keys(CRAGS);

test('all ridge spirits and leaders have their own deterministic, reusable plate',()=>{
  const plates=new Set();
  for(const key of roster)for(const elite of [false,true]){
    const svg=cragArt(key,elite);
    assert.equal(svg,cragArt(key,elite));
    assert.ok(svg.startsWith('<svg ')&&svg.endsWith('</svg>'));
    assert.ok(svg.includes('crag-art-'+key));
    assert.match(svg,/viewBox="0 0 100 100"/);
    assert.equal(svg.includes('crag-art-elite'),elite);
    assert.doesNotMatch(svg,/\b(?:id|href|style)=|<script|url\(|NaN|undefined|Infinity/i);
    assert.equal(svg.match(/<g /g)?.length,svg.match(/<\/g>/g)?.length);
    plates.add(svg);
  }
  assert.equal(plates.size,roster.length*2);
});

test('the creature key cannot inject markup or read an inherited object property',()=>{
  for(const key of ['constructor','__proto__',null,'"><image/>',{},['star']]){
    assert.equal(cragArt(key),cragArt('moss'));
  }
});

test('animated anatomy has a static pose in the field guide and reduced motion modes',()=>{
  const css=readFileSync(new URL('../dist/crag-art.css',import.meta.url),'utf8');
  for(const key of roster){
    const svg=cragArt(key);
    assert.match(svg,/class="crag-eyes"/);
    for(const [,part] of svg.matchAll(/<g class="(crag-[\w-]+)"/g)){
      assert.ok(css.includes('.crag-art .'+part),key+' '+part);
    }
  }
  assert.match(css,/prefers-reduced-motion:reduce/);
  assert.match(css,/\.reduce-motion/);
  assert.match(css,/\.crag-still/);
});
