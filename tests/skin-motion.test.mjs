import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleSkinMotion} from '../dist/skin-motion.js';
import {SKIN_RIGS} from '../dist/skin-rig-config.js';
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const points=pose=>pose.legs.flatMap(l=>[l.hip,l.knee,l.ankle,l.toe]).flat();

test('both anatomical feet pass each other and exchange front/back positions every half-cycle',()=>{
 for(const[name,rig]of Object.entries(SKIN_RIGS)){
  const start=sampleSkinMotion(0,rig),half=sampleSkinMotion(.5,rig);
  const separation=p=>(p.legs[0].ankle[0]-p.legs[1].ankle[0])*rig.scale;
  assert(separation(start)>18,`${name}: far leg starts visibly in front`);
  assert(separation(half)<-18,`${name}: near leg must pass and take the front position`);
  for(let i=0;i<2;i++){
   const x=Array.from({length:1000},(_,n)=>sampleSkinMotion(n/1000,rig).legs[i].ankle[0]);
   assert((Math.max(...x)-Math.min(...x))*rig.scale>28,`${name}: each foot travels the full shared track, not a tiny wobble around its original position`);
   assert(dist(start.legs[i].ankle,half.legs[1-i].ankle)<1e-8,'half-cycle swaps foot locations');
  }
 }
});

test('every full cycle contains alternating swings, continuous support and flat grounded soles',()=>{
 for(const[name,rig]of Object.entries(SKIN_RIGS)){
  const swings=[0,0];
  for(let i=0;i<1000;i++){
   const pose=sampleSkinMotion(i/1000,rig);assert(points(pose).every(Number.isFinite));
   assert(pose.legs.some(l=>l.planted),`${name}: never hop with both feet in the air`);
   for(let j=0;j<2;j++){
    const l=pose.legs[j],foot=rig.legs[j].footSource;
    if(!l.planted)swings[j]++;
    assert(l.toe[1]<=foot.toe[1]+1e-8);assert(l.heel[1]<=foot.heel[1]+1e-8);
    if(l.planted){assert(Math.abs(l.toe[1]-foot.toe[1])<1e-8);assert(Math.abs(l.heel[1]-foot.heel[1])<1e-8);}
    assert((foot.toe[1]-l.toe[1])*rig.scale<=5+1e-8);
   }
  }
  assert.equal(swings[0],swings[1]);assert(swings[0]>=279&&swings[0]<=281);
  assert(sampleSkinMotion(0,rig).legs.every(l=>l.planted));assert(sampleSkinMotion(.5,rig).legs.every(l=>l.planted),'manual half-steps end on two supporting feet');
 }
});

test('joint lengths stay constant and both knees flex forward throughout the crossover',()=>{
 for(const[name,rig]of Object.entries(SKIN_RIGS))for(let i=0;i<1000;i++){
  const pose=sampleSkinMotion(i/1000,rig);assert(Math.abs(pose.bodyAngle)<=.42+1e-9);
  pose.legs.forEach((l,j)=>{
   const source=rig.legs[j];assert(Math.abs(dist(l.hip,l.knee)-source.lengths[0])<1e-7,`${name}: thigh never stretches`);assert(Math.abs(dist(l.knee,l.ankle)-source.lengths[1])<1e-7,`${name}: calf never stretches`);
   assert((l.ankle[0]-l.hip[0])*(l.knee[1]-l.hip[1])-(l.ankle[1]-l.hip[1])*(l.knee[0]-l.hip[0])<0,'no inverted rear knee');
  });
 }
});

test('lift-off, touchdown and loop boundaries have continuous position and velocity',()=>{
 const eps=1e-6;
 for(const rig of Object.values(SKIN_RIGS))for(const boundary of [0,.16,.44,.66,.94,1]){
  const a=points(sampleSkinMotion(boundary-eps,rig)),b=points(sampleSkinMotion(boundary,rig)),c=points(sampleSkinMotion(boundary+eps,rig));
  for(let i=0;i<a.length;i++){
   assert(Math.abs(a[i]-c[i])*rig.scale<.001);
   assert(Math.abs((b[i]-a[i])-(c[i]-b[i]))*rig.scale/eps<.04,'no impulse at stance/swing joins');
  }
 }
});

test('production cadence is smooth at 60 Hz and repeats exactly after a complete cycle',()=>{
 for(const[name,rig]of Object.entries(SKIN_RIGS)){
  let previous=null;
  for(let frame=0;frame<=168;frame++){
   const pose=sampleSkinMotion(frame/168,rig);
   if(previous)pose.legs.forEach((l,j)=>{assert(dist(l.knee,previous.legs[j].knee)*rig.scale<1.8,`${name}: knee must not jump`);assert(dist(l.ankle,previous.legs[j].ankle)*rig.scale<1.6,`${name}: foot must not teleport`);});
   previous=pose;
  }
  const a=points(sampleSkinMotion(0,rig)),b=points(sampleSkinMotion(1,rig));a.forEach((v,i)=>assert(Math.abs(v-b[i])<1e-9));
 }
});
