import test from 'node:test';
import assert from 'node:assert/strict';
import {STONE_SKINS,renderStoneSkin} from '../dist/stone-skins.js';
import {STONE} from '../dist/push-motion.js';

test('each stone is self-contained, with identical pigment across the wardrobe, main stage and pet',()=>{
  const allIds=new Set();
  for(const {id} of STONE_SKINS){
    const main=renderStoneSkin(id,'stage');
    const wardrobe=renderStoneSkin(id,'wardrobe');
    assert.equal(main,renderStoneSkin(id,'stage'));
    assert.equal(main.replaceAll('skin-stage-','skin-wardrobe-'),wardrobe);
    // Mirror the namespace rewrite used for the pet's SVG clone.
    const pet=main.replaceAll(' id="',' id="pet-').replaceAll('url(#','url(#pet-');
    for(const markup of [main,wardrobe,pet]){
      assert.doesNotMatch(markup,/NaN|undefined|Infinity|<image|<foreignObject|<animate|<script|href=/i);
      const ids=[...markup.matchAll(/\sid="([^"]+)"/g)].map(m=>m[1]);
      assert(ids.length>0);
      for(const name of ids){
        assert(!allIds.has(name),name);
        allIds.add(name);
      }
      for(const [,ref] of markup.matchAll(/url\(#([^)]+)\)/g))assert(ids.includes(ref),ref);
    }
  }
});

test('all finishes clip to the same contact shape, with no changes to the rolling radius or save fallback',()=>{
  const outlines=STONE_SKINS.map(({id})=>{
    const svg=renderStoneSkin(id);
    const outline=svg.match(/<clipPath[^>]*><path d="([^"]+)"/)?.[1];
    assert(outline);
    assert(outline.includes(' 0 '+STONE.radius+'S'));
    return outline;
  });
  assert.equal(new Set(outlines).size,1);
  assert.equal(renderStoneSkin('missing'),renderStoneSkin('granite'));
});
