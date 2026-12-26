import test from 'node:test';
import assert from 'node:assert/strict';
import {MOUNTAINS} from '../dist/engine.js';
import {sampleRoadAt} from '../dist/terrain.js';
import {planMountainRoad} from '../dist/mountain-art.js';

test('the tread contains the actual contact line across every landscape',()=>{
  for(const {theme} of MOUNTAINS){
    const {bank,edge}=planMountainRoad(theme);
    assert(bank[0][0]<0&&bank.at(-1)[0]>1000,theme+' needs bleed past both edges');
    for(let i=1;i<bank.length;i++){
      const x0=bank[i-1][0],x1=bank[i][0];
      for(const t of [0,.25,.5,.75,1]){
        const x=x0+(x1-x0)*t;
        const y=sampleRoadAt(x,theme).y;
        const interpolate=line=>line[i-1][1]*(1-t)+line[i][1]*t;
        assert(interpolate(bank)<y-2&&interpolate(edge)>y+3,theme+' leaves the contact line at '+x);
      }
    }
  }
});
test('the same cliff persists through revisits and different regions have distinct contours',()=>{
  const shapes=new Set();
  for(const {theme} of MOUNTAINS){
    const road=planMountainRoad(theme);
    assert.deepEqual(road,planMountainRoad(theme));
    shapes.add(JSON.stringify(road.patches));
    for(const v of Object.values(road.pigment))assert.match(v,/^#[a-f0-9]{6}$/i);
    if(road.ice||road.stars||road.paper)assert.equal(road.flora,false);
  }
  assert.equal(shapes.size,new Set(MOUNTAINS.map(m=>m.theme)).size);
});
