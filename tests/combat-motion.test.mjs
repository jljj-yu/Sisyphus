import test from 'node:test';
import assert from 'node:assert/strict';
import {combatPose,createCombatMotion,sampleCombat} from '../dist/combat-motion.js';
import {samplePusher,STONE} from '../dist/push-motion.js';
import {sampleSkinMotion} from '../dist/skin-motion.js';
import {SKIN_RIGS} from '../dist/skin-rig-config.js';
import {sampleNaiwa} from '../dist/naiwa-motion.js';

const distance=([x,y],[a,b])=>Math.hypot(x-a,y-b);
const near=(a,b,label)=>assert(Math.abs(a-b)<1e-6,label);
const actors={sisyphus:null,...SKIN_RIGS,naiwa:null};
const moves=['auto','push','guard','parry','injury'];

test('wind-up, drive, cloth follow-through and recoil are separate beats',()=>{
  const at=ms=>sampleCombat('push',ms);
  assert(at(78).crouch===1&&at(78).rock<0);
  assert(at(178).drive===1&&at(178).rock>9);
  assert(at(221).flare>at(178).flare);
  assert(at(365).rock<0);
  assert.equal(at(425),null);
  assert(sampleCombat('injury',80).hurt===1);
  assert(sampleCombat('guard',125).brace===1);
  assert(sampleCombat('parry',80).brace===1);
  assert(sampleCombat('parry',242).rock>at(178).rock);
  assert(sampleCombat('push',178,true).rock>at(178).rock);
  for(const move of moves)assert.equal(sampleCombat(move,600),null);
  assert.equal(sampleCombat('thorns',40),null);
});

test('rapid taps finish a shove, higher-priority reactions blend in and reset clears all displacement',()=>{
  const motion=createCombatMotion();
  const at=t=>motion.frame(t,.5,false,null,'sisyphus').combat;
  assert.equal(at(0),null);
  for(let t=0;t<180;t+=20)motion.strike('push',false,t);
  const before=at(180);
  assert(before.x>9);
  motion.strike('parry',false,180);
  motion.strike('auto',false,180);
  near(before.x,at(180).x,'continuous contact at interruption');
  assert.equal(at(262).brace,1);
  assert(at(422).x>before.x);
  motion.reset();
  assert.equal(at(423),null);
  assert.equal(motion.active,false);
});

test('four skins share one physical stone stop and roll back to guard after every clash',()=>{
  for(const id in actors)for(const move of moves){
    const x=ms=>combatPose(sampleCombat(move,ms,true),1,0,null,id).x;
    const track=Array.from({length:551},(_,ms)=>x(ms));
    near(x(0),-3,id+' ready');
    near(x(550),-3,id+' settled');
    near(Math.min(...track),-9,id+' meets the chock');
    if(move==='parry'||move==='push')assert(Math.max(...track)>13,id+' full swing');
    if(move==='guard'||move==='injury')assert(Math.max(...track)<1,id+' no attack');
  }
});

test('both feet settle on the same support points throughout an encounter',()=>{
  for(const [id,rig] of Object.entries(actors)){
    const motion=createCombatMotion();
    const frame=(t,p,fight=true)=>motion.frame(t,p,fight,null,id);
    frame(0,.754);
    const {phase}=frame(250,.758);
    const later=frame(800,.82);
    near(phase,later.phase,id+' planted');
    const feet=id==='naiwa'?sampleNaiwa(phase).limbs:
      rig?sampleSkinMotion(phase,rig).legs:samplePusher(phase).legs;
    assert(feet.every(f=>f.planted),id);
    frame(820,.82,false);
    assert.deepEqual(frame(1100,.99,false),{phase:.99,combat:null});
  }
});

test('both grips follow a translated rolling stone on uneven roads, without stretching arms',()=>{
  const ground=x=>({angle:2,offset:1.6*Math.sin(x/15)});
  for(const [id,r] of Object.entries(actors))for(const move of moves){
    const road=([x,y])=>r?[r.contact[0]+(x-r.hand[0])*r.scale,(y-r.groundY)*r.scale]:[x,y];
    for(let i=0;i<12;i++)for(const ms of [0,78,131,178,218,247,334,400,520]){
      const p=i/12;
      const combat=combatPose(sampleCombat(move,ms,true,i%2?1:-1),1,p,ground,id);
      const center=[STONE.x+combat.x,STONE.y+combat.y];
      near(combat.roll*Math.PI/180*STONE.radius,combat.x,id+' spin');
      near(combat.y,ground(center[0]).offset-ground(STONE.x).offset,id+' slope');
      const model=id==='naiwa'?sampleNaiwa(p,1,ground,-1,false,false,p,null,combat):
        r?sampleSkinMotion(p,r,{combat,extra:1,ground}):samplePusher(p,1,ground,null,combat);
      const arms=model.limbs||model.arms||[model.back,model.front];
      const contacts=arms.map(a=>road(a.contact||a.point));
      assert(distance(...contacts)>2,id+' separate grips');
      assert((model.limbs||model.legs).some(f=>f.planted),id+' support foot');
      for(const point of contacts)near(distance(point,center),STONE.radius,id+' contact');
      if(id!=='naiwa')for(const {shoulder,elbow,wrist,upper,lower} of arms){
        near(distance(road(shoulder),road(elbow)),upper,id+' upper arm');
        near(distance(road(wrist),road(elbow)),lower,id+' forearm');
      }
    }
  }
});
