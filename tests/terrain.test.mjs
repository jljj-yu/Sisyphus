import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleRoad,sampleRoadAt,roadSVGPath,roadPalette} from '../dist/terrain.js';

test('road tangents agree with the surface, preventing pose/road divergence',()=>{
  for(const space of ['main','pet'])for(const theme of ['hill','taishan','snow','mars','cosmos'])for(const x of [60,165,250,292,400,750]){
    const sample=sampleRoadAt(x,theme,space),delta=.001;
    const numeric=(sampleRoadAt(x+delta,theme,space).y-sampleRoadAt(x-delta,theme,space).y)/(2*delta);
    assert(Math.abs(sample.slope-numeric)<1e-7);
    assert(Math.abs(Math.tan(sample.angle*Math.PI/180)-numeric)<1e-7);
  }
});
test('pet travel is visible, bounded, and actually varies with the next mountain',()=>{
  for(const theme of ['hill','taishan','mars','cosmos']){
    const start=sampleRoad(0,theme,'pet'),end=sampleRoad(.98,theme,'pet');
    assert(end.x-start.x>120);assert(end.y<start.y);assert(start.x>150&&end.x<300);
    for(let p=0;p<=1;p+=.05){const r=sampleRoad(p,theme,'pet');assert(r.y>100&&r.y<165);assert(r.angle>-25&&r.angle<-10);}
  }
  assert.notEqual(roadSVGPath('hill','pet').surface,roadSVGPath('taishan','pet').surface);
  assert.notDeepEqual(roadPalette('hill'),roadPalette('taishan'));
});
test('drawing geometry is deterministic and invalid progress remains finite',()=>{
  for(const space of ['main','pet']){
    assert.deepEqual(roadSVGPath('taishan',space),roadSVGPath('taishan',space));
    for(const p of [NaN,Infinity,-100,100])assert(Number.isFinite(sampleRoad(p,'hill',space).y));
    const road=roadSVGPath('hill',space);assert(road.surface.startsWith('M'));assert(road.body.endsWith('Z'));assert(!JSON.stringify(road).includes('NaN'));
  }
});
