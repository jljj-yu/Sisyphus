import test from 'node:test';
import assert from 'node:assert/strict';
import {GEAR_SLOTS,RARITIES} from '../dist/gear.js';
import {HEROES,heroOpen,SCHOOLS,ARTS,trialLoot,restoreLoot,trialStats} from '../dist/trial-builds.js';

const base={maxHp:100,power:10,tempo:1,armor:0,heal:2,thorns:0,crit:.05,echo:0,guard:0,siphon:0};
const item=(slot,school,rarity='common',level=0)=>restoreLoot({slot,school,rarity,level});

test('trial characters earn their unique passives at precise lifetime milestones',()=>{
  assert.deepEqual(HEROES.map(h=>h.id),['sisyphus','deepseek-whale','gpt-dragon','naiwa']);
  assert.deepEqual(HEROES.filter(h=>heroOpen(h.id,{})).map(h=>h.id),['sisyphus']);
  assert.equal(heroOpen('constructor',{kills:30}),false);
  assert.deepEqual(trialStats({hero:'sisyphus'}),{...base,maxHp:120,guard:.5});
  for(const [hero,track,need,stats] of [
    ['deepseek-whale','kills',6,{echo:.15,heal:5}],
    ['gpt-dragon','bosses',1,{power:12,crit:.2}],
    ['naiwa','minis',3,{thorns:8,armor:.1}]
  ]){
    for(const bad of [0,need-1,NaN,Infinity,'100'])assert.equal(heroOpen(hero,{[track]:bad}),false);
    assert.equal(heroOpen(hero,{[track]:need}),true);
    assert.deepEqual(trialStats({hero}),{...base,...stats});
  }
});

test('a seed fixes slot and rarity independently of the chosen school, with higher floors for stronger enemies',()=>{
  const slots=new Set(),rarities=new Set();
  for(let seed=0;seed<300;seed++){
    const normal=trialLoot(seed,7,'normal','echo');
    assert.deepEqual(trialLoot(seed,7,'normal','echo'),normal);
    assert.deepEqual(restoreLoot(JSON.parse(JSON.stringify(normal))),normal);
    assert.equal(normal.school,'echo');
    slots.add(normal.slot);
    rarities.add(normal.rarity);
    const mini=trialLoot(seed,7,'mini','burst'),boss=trialLoot(seed,7,'boss','guard');
    assert.equal(mini.slot,normal.slot);
    assert.equal(boss.slot,normal.slot);
    assert.ok(RARITIES.findIndex(r=>r.id===mini.rarity)>=1);
    assert.ok(RARITIES.findIndex(r=>r.id===boss.rarity)>=2);
  }
  assert.deepEqual(slots,new Set(GEAR_SLOTS.map(g=>g.id)));
  assert.deepEqual(rarities,new Set(RARITIES.map(r=>r.id)));
});

test('only a matching pair grants the set bonus, a replacement can switch schools, and two pairs can coexist',()=>{
  const equipment={boots:item('boots','burst'),gloves:item('gloves','burst')};
  const read=()=>trialStats({equipment});
  assert.deepEqual(read(),{...base,power:15,crit:.23,tempo:1.07});
  equipment.armor=item('armor','burst');
  equipment.garment=item('garment','burst');
  assert.deepEqual(read(),{...base,power:15,crit:.29,tempo:1.07,maxHp:112,armor:.05});
  equipment.armor=item('armor','echo');
  equipment.garment=item('garment','echo');
  assert.deepEqual(read(),{...base,power:15,crit:.23,tempo:1.19,echo:.23,maxHp:112,armor:.05});
  equipment.gloves=item('gloves','guard');
  assert.deepEqual(read(),{...base,power:12,crit:.08,tempo:1.19,echo:.23,maxHp:112,armor:.05,thorns:2});
  equipment.boots=item('boots','guard');
  assert.deepEqual(read(),{...base,power:12,tempo:1.19,echo:.23,maxHp:112,armor:.13,thorns:10});
});

test('practice stacks with equipment and each art keeps a benefit after percentage caps',()=>{
  const equipment={boots:item('boots','echo'),gloves:item('gloves','echo')};
  const run={hero:'deepseek-whale',arts:['twin','twin','wind','spring'],equipment};
  const copy=structuredClone(run);
  assert.deepEqual(trialStats(run),{...base,maxHp:106,power:13,tempo:1.29,heal:6,echo:.52,siphon:.005});
  assert.deepEqual(run,copy);
  assert.equal(new Set(ARTS.map(a=>a.id)).size,ARTS.length);
  for(const id of Object.keys(SCHOOLS))assert.ok(ARTS.filter(a=>a.school===id).length>=3);
  for(const art of ARTS){
    const build=n=>trialStats({arts:Array(n).fill(art.id)});
    const stats=build(44);
    assert.notDeepEqual(build(43),stats);
    assert.deepEqual(build(500),stats);
    assert.ok(Object.values(stats).every(Number.isFinite));
    assert.ok(stats.armor<=.65&&stats.tempo<=2.4&&stats.crit<=.8&&stats.echo<=1&&stats.siphon<=.16);
  }
});

test('restored items reject supplied display text and forged effects or mismatched slots',()=>{
  const valid=item('armor','guard','legendary',21);
  const fake={...valid,level:1e12,name:'<script>',description:'999 damage',power:1e12};
  assert.deepEqual(restoreLoot(fake),valid);
  for(const bad of [null,{},'boots',{...fake,slot:'polluted'},{...fake,school:'__proto__'},{...fake,rarity:'constructor'}]){
    assert.equal(restoreLoot(bad),null);
  }
  assert.deepEqual(trialStats({equipment:{gloves:fake},hero:'unknown',arts:[null,'__proto__']}),base);
  assert.deepEqual(trialStats({equipment:{armor:fake}}),{...base,armor:.13,thorns:10});
});
