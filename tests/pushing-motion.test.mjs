import test from 'node:test';
import assert from 'node:assert/strict';
import {samplePusher,STONE,turnPoint,soleProfile} from '../dist/push-motion.js';
import {sampleSkinMotion} from '../dist/skin-motion.js';
import {MOUNTAINS} from '../dist/engine.js';
import {supportPose,sampleRoadAt} from '../dist/terrain.js';
import {SKIN_RIGS} from '../dist/skin-rig-config.js';

const d=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const center=[STONE.x,STONE.y];
const rigs={sisyphus:null,...SKIN_RIGS};
function sample(r,phase,extra=0){
  if(!r){
    const pose=samplePusher(phase,extra);
    return [pose.back,pose.front];
  }
  const point=([x,y])=>[r.contact[0]+(x-r.hand[0])*r.scale,(y-r.groundY)*r.scale];
  return sampleSkinMotion(phase,r,{extra}).arms.map(arm=>({
    shoulder:point(arm.shoulder),elbow:point(arm.elbow),wrist:point(arm.wrist),
    contact:point(arm.contact),angle:arm.angle+r.arm.palmTilt,upper:arm.upper,lower:arm.lower
  }));
}
test('both palms align to the rolling rim, with two fixed arm lengths even during click impulses',()=>{
  for(const [id,r] of Object.entries(rigs)){
    for(const extra of [0,.5,1])for(let i=0;i<600;i++){
      const pair=sample(r,i/600,extra);
      assert(pair[0].contact[1]<pair[1].contact[1]-7,id+' grip spacing');
      for(const arm of pair){
        const {contact,elbow,wrist,shoulder,upper,lower,angle}=arm;
        assert(Math.abs(d(center,contact)-STONE.radius)<1e-7,id+' touches stone');
        const rotated=turnPoint(contact,center,-angle);
        assert(Math.abs(rotated[1]-center[1])<1e-7,id+' tangent');
        assert(Math.abs(d(elbow,wrist)-lower)<1e-7,id+' forearm');
        assert(Math.abs(d(elbow,shoulder)-upper)<1e-7,id+' upper arm');
        assert(d(wrist,center)>STONE.radius,id+' wrist never enters the rock');
      }
    }
  }
});
test('grips, shoulders and elbows articulate, loop without jumping and respond to manual input',()=>{
  for(const [id,r] of Object.entries(rigs))for(const hand of [0,1]){
    const frames=Array.from({length:241},(_,i)=>sample(r,i/240)[hand]);
    for(const joint of ['shoulder','elbow','contact']){
      const track=frames.map(f=>f[joint]);
      const extent=Math.max(...track.map(a=>d(track[0],a)));
      assert(extent>1.4,id+' '+joint+' moves');
      assert(d(track[0],track.at(-1))<1e-7,id+' loop');
      for(let i=1;i<track.length;i++)assert(d(track[i-1],track[i])<.8,id+' continuous '+joint);
    }
    const active=sample(r,0,1)[hand];
    assert(d(active.shoulder,frames[0].shoulder)>.55,id+' manual effort');
  }
});
test('Sisyphus shifts his weight without stretching either leg, falling through the road or hopping',()=>{
  for(let i=0;i<=600;i++){
    const phase=i/600;
    const {legs}=samplePusher(phase,.9);
    assert(legs.some(l=>l.planted));
    if(i%300===0)assert(legs.every(l=>l.planted));
    for(const {hip,knee,ankle,planted} of legs){
      assert(Math.abs(d(hip,knee)-23)<1e-7);
      assert(Math.abs(d(knee,ankle)-24)<1e-7);
      assert(ankle[1]<=-2.65 && (!planted || ankle[1]===-2.65));
    }
  }
});


test('each planted shoe follows the true slope through hummocks and dips on all 22 hills',()=>{
  for(const {theme} of MOUNTAINS)for(const rigScale of [1,1.15])for(const x of [250,310,325,420,540,650,775]){
    const {y,angle}=supportPose(x,theme,rigScale);
    const profile=soleProfile(theme,{x,y,angle,rigScale});
    for(const [id,r] of Object.entries(rigs))for(const phase of [0,.12,.32,.51,.74,.95]){
      const pose=r?sampleSkinMotion(phase,r,{ground:profile}):samplePusher(phase,0,profile);
      for(const {ankle,tilt,planted} of pose.legs){
        if(!planted)continue;
        const shoe=r?.legs[0].footSource;
        const sole=r?[ankle[0]+(shoe.toe[0]+shoe.heel[0])/2-shoe.ankle[0],ankle[1]+r.groundY-shoe.ankle[1]]:[ankle[0]+2.5,ankle[1]+2.65];
        const center=turnPoint(sole,ankle,tilt);
        const local=r?[r.contact[0]+(center[0]-r.hand[0])*r.scale,(center[1]-r.groundY)*r.scale]:center;
        const [u,v]=turnPoint(local,[0,0],angle);
        const road=sampleRoadAt(x+u*rigScale,theme);
        assert(Math.abs(v*rigScale+y-road.y)<.08,id+' planted foot at '+theme);
        assert(Math.abs(tilt+angle-road.angle)<.4,id+' slope orientation at '+theme);
      }
    }
  }
});
