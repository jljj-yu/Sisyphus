import test from 'node:test';
import assert from 'node:assert/strict';
import {MOUNTAINS} from '../dist/engine.js';
import {CHARACTER_SKINS} from '../dist/appearance-data.js';
import {SKIN_RIGS} from '../dist/skin-rig-config.js';
import {cameraPose} from '../dist/camera.js';
import {sampleRoad,supportPose} from '../dist/terrain.js';
import {samplePusher,soleProfile} from '../dist/push-motion.js';
import {sampleNaiwa} from '../dist/naiwa-motion.js';
import {sampleSkinMotion} from '../dist/skin-motion.js';
import {fallingStone} from '../dist/stone-motion.js';
import {sampleFallReaction} from '../dist/fall-reaction.js';

const near=(a,b,tolerance=1e-6)=>assert(Math.abs(a-b)<tolerance,a+' vs '+b);
const length=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
function* scenes(){
  for(const {theme} of MOUNTAINS){
    const x=sampleRoad(.98,theme,'pet').x;
    const petPose={...supportPose(x,theme,1.08,'pet'),rigScale:1.08};
    for(const pose of [cameraPose(theme,.98,1280,800),cameraPose(theme,.98,375,812),petPose]){
      for(const {id} of CHARACTER_SKINS)yield {theme,id,pose,pet:pose===petPose};
    }
  }
}

test('the traveller turns behind the rolling stone, then reaches downhill and settles',()=>{
  for(const {id,theme,pose,pet} of scenes()){
    const sample=t=>sampleFallReaction(id,t,.31,theme,pet,pose);
    const start=sample(0);
    assert.equal(start.release,0);
    assert.equal(start.gait,.31);
    near(start.x,start.center);
    let x=start.x,turned=false,reach=0,surprise=0;
    for(let i=0;i<=60;i++){
      const t=i/60,r=sample(t),stone=fallingStone(t,0,theme,pet,pose);
      assert.equal(r.turned,stone.x<=r.center);
      if(!turned&&r.turned){
        assert(Math.abs(r.center-stone.x)<18);
        assert(r.hop>.85);
      }
      assert(r.x<=x);
      assert.doesNotMatch(r.shadow+r.transform,/NaN|undefined|Infinity/);
      x=r.x;turned=r.turned;
      surprise=Math.max(surprise,r.surprise);
      reach=Math.max(reach,r.reach);
    }
    assert(turned&&reach>.95&&surprise>.95);
    const end=sample(1);
    assert(end.x<end.center-20);
    near(end.drop,1);near(end.hop,0);near(end.signal,0);near(end.reach,0);
  }
});

test('mirrored foot support follows each curved road in the correct viewport',()=>{
  for(const {id,theme,pose,pet} of scenes()){
    const surface=soleProfile(theme,pose,pet?'pet':'main');
    for(const t of [0,.21,.45,.63,.78,.94,1]){
      const r=sampleFallReaction(id,t,.78,theme,pet,pose);
      const dir=r.turned?-1:1;
      for(const ankle of [r.center-13,r.center+14]){
        const sole=r.ground(ankle,2,4.5);
        const expected=surface(r.x+dir*(ankle-r.center),dir*2,4.5);
        near(sole.offset+r.level,expected.offset);
        near(sole.angle,dir*expected.angle);
      }
    }
  }
});

test('all four rigs take alternating steps, articulate the arms and finish on both feet',()=>{
  for(const {id} of CHARACTER_SKINS){
    const theme='taishan',pose=cameraPose(theme,.98,1280,800),rig=SKIN_RIGS[id];
    const lifted=new Set();
    for(let i=0;i<=120;i++){
      const r=sampleFallReaction(id,i/120,.91,theme,false,pose);
      const p=rig?sampleSkinMotion(r.gait,rig,{ground:r.ground,fall:r}):
        id==='naiwa'?sampleNaiwa(r.gait,0,r.ground,-1,false,false,r.gait,r):samplePusher(r.gait,0,r.ground,r);
      const legs=p.legs||p.limbs;
      assert(legs.some(leg=>leg.planted));
      for(const leg of legs){
        assert([...leg.hip,...leg.knee,...leg.ankle].every(Number.isFinite));
        if(!leg.planted&&r.turned)lifted.add(leg.id);
        if(i===120)assert(leg.planted);
      }
      for(const arm of p.arms||p.limbs||[p.front,p.back]){
        assert([...arm.wrist,...arm.elbow,...arm.shoulder].every(Number.isFinite));
        if(id==='naiwa')continue;
        near(length(arm.shoulder,arm.elbow)*(rig?.scale||1),arm.upper);
        near(length(arm.elbow,arm.wrist)*(rig?.scale||1),arm.lower);
      }
    }
    assert.equal(lifted.size,2,id);
  }
});
