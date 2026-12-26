import test from 'node:test';
import assert from 'node:assert/strict';
import {lipAt} from '../dist/stone-rest.js';
import {STONE} from '../dist/push-motion.js';
import {combatPose,sampleCombat,BACKSTOP} from '../dist/combat-motion.js';
import {readLevels} from '../dist/soundscape.js';
import {readFileSync} from 'node:fs';

test('All four heroes brace the rolling stone against one fixed lip on every combat track',()=>{
  for(const grade of [-.22,-.04,0,.1,.22]){
    const ground=x=>({offset:(x-STONE.x)*grade});
    const p=lipAt(grade*BACKSTOP);
    for(const id of ['sisyphus','deepseek-whale','gpt-dragon','naiwa']){
      for(const kind of ['push','parry','guard','injury','auto']){
        let gap=Infinity;
        for(let i=0;i<550;i++){
          const pose=combatPose(sampleCombat(kind,i,true),1,0,ground,id);
          const d=Math.hypot(STONE.x+pose.x-p.x,STONE.y+pose.y-p.y)-STONE.radius;
          gap=Math.min(gap,d);
          assert.ok(d> -1e-6,kind+' intersects chock');
          assert.ok(Math.abs(pose.roll*Math.PI/180*STONE.radius-pose.x)<1e-6);
        }
        assert.ok(gap<1e-5,kind+' never comes to rest');
      }
    }
  }
});
test('Offline soundtracks are distinct and mute/volume settings survive reload',()=>{
  const files=['ascent','trial'].map(k=>readFileSync(new URL('../dist/music/'+k+'.mp3',import.meta.url)));
  assert.ok(files.every(b=>b.length>300000)&&!files[0].equals(files[1]));
  assert.equal(readLevels('malformed').enabled,true);
  const mute={volume:.45,enabled:false,effects:false};
  assert.deepEqual(readLevels(JSON.stringify(mute)),mute);
  assert.equal(readLevels('{"volume":3}').volume,1);
});
