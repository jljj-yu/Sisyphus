import test from 'node:test';
import assert from 'node:assert/strict';
import {MOUNTAINS} from '../dist/engine.js';
import {MYTH,godForLevel} from '../dist/myth.js';
import {trialStats,trialLoot} from '../dist/trial-builds.js';
import {
  beginTrial,enemyInfo,enemyMove,restoreTrial,trialAction,trialProfile,trialTick
} from '../dist/trial.js';

function duel(id){
  const p=trialProfile();
  beginTrial(p,'sisyphus',172);
  Object.assign(p.run,{level:MYTH[id].level,encounter:3,progress:.72,route:1});
  trialTick(p,.25);
  const r=p.run;
  assert.equal(r.phase,'fight');
  assert.equal(r.progress,.73);
  assert.equal(enemyInfo(r).god,id);
  return p;
}
const reload=p=>restoreTrial(JSON.stringify(p));

test('one divine rival per chapter, with an independent, instantly equipped relic and the original art choice',()=>{
  const chapters=MOUNTAINS.flatMap((m,i)=>godForLevel(i)?[m.chapterId]:[]);
  assert.deepEqual(chapters,[...new Set(MOUNTAINS.map(m=>m.chapterId))]);
  for(const g of Object.values(MYTH)){
    const p=duel(g.id),r=p.run;
    const item=trialLoot(42,r.level,'mini','guard');
    r.equipment[item.slot]=item;
    const gear=structuredClone(r.equipment),before=trialStats(r);
    assert.deepEqual(r.relics,[]);
    r.hp=20;
    r.enemy.hp=1;
    const win=trialAction(p,'push').find(e=>e.type==='win');
    assert.equal(win.god,g.id);
    assert.equal(r.phase,'art');
    assert.deepEqual(r.relics,[g.id]);
    assert.deepEqual(r.equipment,gear);
    assert.notDeepEqual(trialStats(r),before);
    assert.equal(r.hp,20+trialStats(r).heal);
    assert.deepEqual(reload(p),p);
    assert.deepEqual(trialAction(p,'push'),[]);
    trialAction(p,'choose',0);
    assert.equal(r.encounter,4);
    assert.equal(r.arts.length,1);
    assert.deepEqual(reload(p).run.relics,[g.id]);
    assert.equal(p.meta.bosses,0);
    assert.equal(p.meta.minis,0);
  }
});

test('a hit can lock the next push or steal life, but a timely counter prevents both',()=>{
  for(const id of ['death','hades']){
    const p=duel(id),r=p.run;
    r.enemy.hp-=60;r.enemy.time=.1;r.auto=0;
    const parry=reload(p),hp=r.enemy.hp;
    const [injury]=trialTick(p,.1);
    assert.equal(injury.type,'injury');
    assert.equal(r.auto,id==='death'?-.6:.1);
    assert.equal(r.enemy.hp,id==='hades'?hp+injury.damage:hp);
    assert.deepEqual(reload(p),p);
    trialAction(parry,'guard');
    assert.equal(parry.run.hp,120);
    assert.equal(parry.run.auto,0);
    assert.ok(parry.run.enemy.hp<hp);
  }
});

test('Ares scales to a limit, Hermes alternates his tempo, and Zeus telegraphs every other hit',()=>{
  const a=duel('ares').run,h=duel('hermes'),z=duel('zeus').run;
  const first=enemyMove(a).damage,interval=enemyMove(h.run).interval*2,bolt=enemyMove(z).damage;
  assert.equal(interval,enemyInfo(h.run).interval);
  for(let i=0;i<6;i++){
    a.enemy.turn=z.enemy.turn=i;
    assert.equal(enemyMove(a).damage,Math.round(first*(1+.15*Math.min(i,4))));
    assert.equal(enemyMove(a).enraged,i>0);
    assert.equal(enemyMove(z).heavy,i%2!==0);
    assert.equal(enemyMove(z).damage,i%2===0?bolt:2*bolt);
    h.run.enemy.time=.2;
    if(i%2===0)trialAction(h,'guard');
    else trialTick(h,.2);
    trialTick(h,.5);
    assert.ok(Math.abs(h.run.enemy.time-(interval*(i%2===0?.5:1)-.5))<1e-8);
    assert.deepEqual(reload(h),h);
  }
});

test('relic effects stack with capped builds and never stack with themselves',()=>{
  const build={relics:['death','death','ares','hermes','hades','zeus','__proto__']};
  assert.deepEqual(trialStats(build),{...trialStats({}),heal:4,guard:.5,tempo:1.15,armor:.08,echo:.2});
  assert.equal(trialStats({...build,arts:Array(44).fill('wind')}).tempo,2.55);
  assert.equal(trialStats({...build,arts:Array(44).fill('wall')}).armor,.73);
  assert.equal(trialStats({...build,arts:Array(44).fill('twin')}).echo,1.2);
});

test('a resumed run accepts only known, already earned relics and never invents drops for older saves',()=>{
  const p=duel('ares');
  p.run.relics=['death','death','ares','hades','__proto__',{stats:{power:999}}];
  assert.deepEqual(reload(p).run.relics,['death']);
  delete p.run.relics;
  const old=reload(p);
  assert.deepEqual(old.run.relics,[]);
  old.run.enemy.hp=1;
  trialAction(old,'push');
  assert.deepEqual(reload(old).run.relics,['ares']);
  delete old.run.relics;
  assert.deepEqual(reload(old).run.relics,[]);
});
