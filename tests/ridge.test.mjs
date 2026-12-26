import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MOUNTAINS} from '../dist/engine.js';
import {cameraPose} from '../dist/camera.js';
import {sceneArtwork} from '../dist/scenery.js';
import {sampleRoadAt,supportPose} from '../dist/terrain.js';
import {trailLife} from '../dist/living-trail.js';

test('each stage resolves to its own full size local oil plate',()=>{
  const files=new Set();
  for(const {theme} of MOUNTAINS){
    const file=sceneArtwork(theme);
    assert.match(file,/^art[/]oil-.*[.]png$/);
    const image=readFileSync(new URL('../dist/'+file,import.meta.url));
    assert.equal(image.subarray(1,4).toString(),'PNG');
    assert(image.readUInt32BE(16)>=1280&&image.readUInt32BE(20)>=800,theme);
    files.add(file);
  }
  assert.equal(files.size,22);
});
test('camera only advances uphill, independently of the HUD, on every mountain',()=>{
 for(const {theme} of MOUNTAINS)for(const [w,h] of [[375,812],[320,700],[601,320],[844,390],[900,900],[1280,800],[1920,900]]){
   let last;
   for(let step=0;step<=98;step++){
     const p=cameraPose(theme,step/100,w,h);
     if(last)assert(p.x>last.x&&p.y<last.y,theme+' '+w+' / '+step);
     assert(p.angle<0&&Number.isFinite(p.y));
     last=p;
   }
 }
});
test('the two supports land on the actual road in game and companion views',()=>{
 for(const {theme} of MOUNTAINS)for(const [space,scale,start,end] of [['pet',1.08,165,292],['main',1.15,200,860]]){
   for(let x=start;x<=end;x+=12){
     const p=supportPose(x,theme,scale,space),a=p.angle*Math.PI/180;
     for(const d of [26,-70]){
       const footing=sampleRoadAt(x+d*scale*Math.cos(a),theme,space);
       assert(Math.abs(footing.y-(p.y+d*scale*Math.sin(a)))<.02,theme+' '+x);
     }
   }
 }
});
test('theme-specific encounters are pure scenery, with no grass on the polar plateau',()=>{
 assert.equal(trailLife('hill').animal,'hare');
 assert.equal(trailLife('taishan').wood,'pine');
 assert.equal(trailLife('library').animal,'cat');
 assert.equal(trailLife('snow').wood,null);
 for(const k of ['mars','asteroid'])assert.deepEqual(trailLife(k),{wood:null,animal:null});
});
