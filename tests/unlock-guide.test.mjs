import test from 'node:test';
import assert from 'node:assert/strict';
import {createState,buyUpgrade,getFeatures} from '../dist/engine.js';
import {unlockedGuideLessons} from '../dist/unlock-guide.js';

test('a fresh journey only offers the manual push lesson, then discovers auto and training at their actual milestones',()=>{
 const s=createState(1234);assert.deepEqual(unlockedGuideLessons(s),['begin']);
 s.totalWork=19.999;assert.deepEqual(unlockedGuideLessons(s),['begin']);
 s.totalWork=20;assert.deepEqual(unlockedGuideLessons(s),['begin','auto']);
 s.totalWork=60;assert.deepEqual(unlockedGuideLessons(s),['begin','auto','training','assistant']);
});
test('each new ability receives a lesson only once actually unlocked, not when its row is still gated',()=>{
 const s=createState(1234);s.totalWork=60;s.power=1e8;
 buyUpgrade(s,'legs',7);assert(!unlockedGuideLessons(s).includes('upgrade:arms'));
 buyUpgrade(s,'legs',1);assert(unlockedGuideLessons(s).includes('upgrade:arms'));
 assert(!unlockedGuideLessons(s).includes('upgrade:stone'));
 buyUpgrade(s,'arms',8);assert(!unlockedGuideLessons(s).includes('upgrade:stone'));
 s.cycle=1;assert(unlockedGuideLessons(s).includes('upgrade:stone'));
});
test('tutorial discovery is read-only and uses permanent feature flags across journeys',()=>{
 const s=createState(1234);s.cycle=2;s.features.gear=true;s.features.gods=true;
 const before=JSON.stringify(s),lessons=unlockedGuideLessons(s);
 for(const id of ['auto','training','assistant','gear','gods','journey','eternal','terrain','batch'])assert(lessons.includes(id),id);
 assert.equal(JSON.stringify(s),before);assert.equal(new Set(lessons).size,lessons.length);
});

test('the two travel tools enter their guide queue at separate milestones',()=>{
 const s=createState(1234);
 for(const [height,route,letter] of [[99.99,false,false],[100,true,false],[149.99,true,false],[150,true,true]]){
   s.height=height;
   assert.equal(unlockedGuideLessons(s).includes('routes'),route);
   assert.equal(unlockedGuideLessons(s).includes('letters'),letter);
 }
 s.cycle=1;s.height=0;
 assert(unlockedGuideLessons(s).includes('routes'));
 assert(unlockedGuideLessons(s).includes('letters'));
});
