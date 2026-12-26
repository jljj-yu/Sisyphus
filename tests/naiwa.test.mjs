import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleNaiwa,LAUGH_MS,chuckles} from '../dist/naiwa-motion.js';
import {naiwaMarkup,createNaiwaAnimator} from '../dist/naiwa.js';
import {STONE,soleProfile,turnPoint} from '../dist/push-motion.js';
import {MOUNTAINS} from '../dist/engine.js';
import {cameraPose} from '../dist/camera.js';
import {normalizeAppearance,characterById} from '../dist/appearance-data.js';
import {STONE_SKINS,renderStoneSkin} from '../dist/stone-skins.js';

test('Naiwa can carry any stone. Classic and unknown appearances retain their fallback',()=>{
  assert.equal(characterById('naiwa').defaultStone,'amber');
  assert.equal(characterById('unknown').id,'sisyphus');
  assert.deepEqual(normalizeAppearance({}),{character:'sisyphus',stone:'granite'});
  for(const {id} of STONE_SKINS){
    const choice={character:'naiwa',stone:id};
    assert.deepEqual(normalizeAppearance(choice),choice);
  }
  const art=naiwaMarkup('skin')+naiwaMarkup('outfit')+renderStoneSkin('amber','stone');
  const ids=[...art.matchAll(/ id="([^"]+)"/g)].map(m=>m[1]);
  assert.equal(new Set(ids).size,ids.length);
  for(const [,ref] of art.matchAll(/url\(#([^)]+)\)/g))assert(ids.includes(ref),ref);
});

test('both palms stay on the stone, both feet take turns bearing weight on every road',()=>{
  for(const {theme} of MOUNTAINS){
    const ground=soleProfile(theme,cameraPose(theme,.48,1280,800));
    const lifted=new Set();
    for(let n=0;n<100;n++){
      const {limbs}=sampleNaiwa(n/100,n%2,ground);
      assert(limbs.some(l=>l.planted));
      for(const {id,point:[x,y],ankle,planted,tilt} of limbs){
        assert(Math.abs(Math.hypot(x-STONE.x,y-STONE.y)-STONE.radius)<1e-8);
        assert(ankle.every(Number.isFinite)&&Number.isFinite(tilt));
        if(!planted)lifted.add(id);
        else assert(Math.abs(ankle[1]+4.5-ground(ankle[0],1.6,4.5).offset)<1e-7);
      }
    }
    assert.equal(lifted.size,2);
  }
});

test('laughing brings both hands to the belly, then releases to the live pushing pose',()=>{
  const idle=sampleNaiwa(.12),laugh=sampleNaiwa(.12,0,null,520);
  const [a,b]=laugh.limbs;
  assert(laugh.grin===1&&laugh.wrap===1);
  assert(Math.hypot(a.point[0]-b.point[0],a.point[1]-b.point[1])<6);
  for(const [i,arm] of laugh.limbs.entries()){
    assert.deepEqual(arm.ankle,idle.limbs[i].ankle);
    assert(arm.point[0]<-43&&arm.point[1]>-50&&arm.point[1]<-22);
  }
  assert.deepEqual(sampleNaiwa(.87,1,null,LAUGH_MS),sampleNaiwa(.87,1));
  for(const s of chuckles)assert(sampleNaiwa(.12,0,null,s*1000).beat>.6);
  assert.deepEqual(sampleNaiwa(.12,0,null,230,true),sampleNaiwa(.12,0,null,995,true));
});

test('hands cup the lower belly through each bend, with elbows clear of the boulder on entry and release',()=>{
  const clearance=([x,y])=>Math.hypot(x-STONE.x,y-STONE.y)-STONE.radius;
  for(let n=0;n<20;n++){
    for(let ms=0;ms<=LAUGH_MS;ms+=5){
      const {limbs,base,angle,sx,sy,bellyCenter,hug}=sampleNaiwa(n/20,n%2,null,ms);
      for(const arm of limbs){
        assert(clearance(arm.point)>=-1e-7);
        assert(clearance(arm.elbow)>7.75); // include half the painted outline
        assert(clearance(arm.wrist)>7.5);
        if(hug===1){
          const [x,y]=turnPoint(arm.point,base,-angle);
          const dx=(x-base[0])/sx-bellyCenter[0];
          const dy=(y-base[1])/sy-bellyCenter[1];
          assert(Math.abs(dx)<1&&dy>2&&dy<5);
        }
      }
    }
  }
  const upright=sampleNaiwa(.2,0,null,295);
  const bowed=sampleNaiwa(.2,0,null,685);
  assert(bowed.crown[0]<upright.crown[0]-14);
  assert(bowed.crown[1]>upright.crown[1]+5);
  assert.deepEqual(bowed.limbs.map(l=>l.ankle),upright.limbs.map(l=>l.ankle));
});

test('the SVG animator draws a full laugh, holds both soles, then resumes the live step',()=>{
  for(const portrait of [false,true]){
    const prefix=portrait?'wardrobe-1-naiwa':'skin';
    const svg=naiwaMarkup(prefix);
    const elements=new Map();
    const root={querySelector(selector){
      const id=selector.slice(1);
      assert(svg.includes('id="'+id+'"'),id);
      if(!elements.has(id))elements.set(id,{dataset:{},setAttribute(key,value){
        assert.doesNotMatch(String(value),/NaN|undefined|Infinity/,id+'.'+key);
        this[key]=String(value);
      }});
      return elements.get(id);
    }};
    const paint=createNaiwaAnimator(root,prefix);
    const get=id=>elements.get(prefix+'-'+id);
    const feet=()=>['front','back'].map(side=>get(side+'-foot').transform);
    paint(.26,0,null,-1,false,portrait);
    const start=get('front-hand').transform;
    let planted;
    for(let ms=0;ms<=LAUGH_MS;ms+=10){
      paint((.26+ms/900)%1,0,null,ms,false,portrait);
      assert.equal(get('naiwa').dataset.laughing,String(ms<LAUGH_MS));
      if(ms>=290&&ms<=1360){
        planted??=feet();
        assert.deepEqual(feet(),planted);
        assert.notEqual(get('front-hand').transform,start);
        assert.equal(get('joy').opacity,'1');
      }
    }
    assert.equal(get('joy').opacity,'0');
    assert.equal(get('chuckle').opacity,'0');
    const released=get('front-hand').transform;
    paint((.26+LAUGH_MS/900)%1,0,null,-1,false,portrait);
    assert.equal(get('front-hand').transform,released);
    paint(.12,0,null,295,true,portrait);
    assert.equal(get('chuckle').opacity,'0');
    const still=get('body').transform;
    paint(.92,0,null,685,true,portrait);
    assert.equal(get('body').transform,still);
  }
});
