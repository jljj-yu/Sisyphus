import test from 'node:test';
import assert from 'node:assert/strict';
import {cragWins,cragsOpen,cragTarget,chooseBond,restoreCrags,CRAG_BEAT} from '../dist/crag-hunt.js';
import {createState,loadState,serialize,tick,push,drainEvents,getRates,getMountain,ascend,MOUNTAINS} from '../dist/engine.js';
import {cragPlacement} from '../dist/crags.js';

const start=1_800_000_000_000;
function onTrail(){
  const s=createState(start);
  Object.assign(s,{cycle:1,rebirths:1,totalWork:300});
  return s;
}
const foe=s=>cragTarget(s,getMountain(s).theme);
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} vs ${b}`);

test('the first ninety steps stay quiet and the opening hit is not backdated',()=>{
  const s=createState(start);
  assert.equal(cragsOpen(s),false);tick(s,7200);
  assert.deepEqual(s.crags,restoreCrags());
  while(!cragsOpen(s))push(s);
  assert.ok(s.totalWork>=90&&s.totalWork<93);
  assert.equal(foe(s).hp,6);
  tick(s,CRAG_BEAT);
  assert.equal(foe(s).hp,5);
  const a=createState(start);a.totalWork=a.height=87;
  tick(a,3/getRates(a).workSpeed+1.2);
  near(a.crags.clock,1.2);
});

test('one manual attack advances the original boulder once and spends the gold window once',()=>{
  const s=onTrail();tick(s,1.8);
  const old=s.height,delta=getRates(s).click,steps=s.totalClicks;
  assert.equal(foe(s).weak,true);
  push(s);near(s.height,old+delta);assert.equal(s.totalClicks,steps+1);
  assert.equal(foe(s).hp,3);assert.equal(foe(s).weak,false);
  const copy=loadState(serialize(s,start),start).state;
  push(copy);assert.equal(foe(copy).hp,2);assert.equal(copy.crags.heavy,1);
  tick(copy,.6);assert.equal(foe(copy).hp,1);
  const base=copy.power,stats=getRates(copy);
  push(copy);
  near(copy.power,base+stats.powerPerClick+Math.round(stats.powerPerSecond));
  assert.equal(cragWins(copy.crags),1);
  const win=drainEvents(copy).filter(e=>e.type==='crag-hit'&&e.won);
  assert.equal(win.length,1);
  for(let i=0;i<12;i++)push(copy);
  assert.equal(cragWins(copy.crags),1);
  tick(copy,3);assert.equal(copy.crags.rest,0);
  assert.equal(foe(copy).hp,6);
});

test('every fifth foe wears the crown, drops fragments once and survives round trips mid-wave',()=>{
  const s=onTrail();
  tick(s,4*(6*CRAG_BEAT+3));
  assert.ok(foe(s).elite);assert.equal(foe(s).max,12);
  tick(s,11*CRAG_BEAT);assert.equal(foe(s).hp,1);
  const copy=loadState(serialize(s,start),start).state;
  assert.deepEqual(foe(copy),foe(s));const fragments=copy.gear.fragments;
  push(copy);push(copy);
  assert.equal(copy.gear.fragments,fragments+1);
  assert.equal(copy.crags.fragments,1);
  const t=loadState(serialize(copy,start),start+2000).state;
  assert.equal(t.gear.fragments,fragments+1);near(t.crags.rest,1);
  assert.equal(foe(t).elite,false);
});

test('each slope has local and visiting creatures, with a persistent expedition log',()=>{
  const s=onTrail();
  for(const area of MOUNTAINS){
    const visitors=new Set();
    for(let i=0;i<6;i++){
      s.crags.kills.moss=i;
      const a=cragTarget(s,area.theme);
      assert.deepEqual(a,cragTarget(s,area.theme));visitors.add(a.kind);
    }
    assert.equal(visitors.size,4);
  }
  s.crags.kills.moss=3;s.crags.wounds=2;s.awaitingAscension=true;
  chooseBond(s.crags,'moss');ascend(s);
  assert.equal(cragWins(s.crags),3);assert.equal(s.crags.bond,'moss');
  assert.equal(s.crags.wounds,0);
});

test('the four bonds are earned, mutually exclusive, and only affect their stated attack or loot',()=>{
  const s=onTrail(),h=s.crags;
  assert.equal(chooseBond(h,'moss'),false);
  assert.equal(chooseBond(h,'constructor'),false);
  for(const id of Object.keys(h.kills))h.kills[id]=3;
  assert.equal(chooseBond(h,'moss'),true);tick(s,2.4);assert.equal(h.wounds,3);
  chooseBond(h,'frost');tick(s,1.1);assert.ok(foe(s).weak);
  chooseBond(h,'ember');assert.equal(foe(s).weak,false);
  tick(s,.7);push(s);
  assert.ok(drainEvents(s).some(e=>e.damage===5&&e.won));
  h.kills.moss=5; // 14 wins, next is a chief
  tick(s,3);
  assert.ok(foe(s).elite);
  chooseBond(h,'star');tick(s,2.4*12);
  assert.equal(h.fragments,2);assert.equal(h.bond,'star');
});

test('pausing or opting out freezes the battle, not an unrelated play preference',()=>{
  const s=onTrail();tick(s,3);
  const before=structuredClone(s.crags),height=s.height;
  s.paused=true;tick(s,200);push(s);
  assert.deepEqual(s.crags,before);assert.equal(s.height,height);
  s.paused=false;s.crags.enabled=false;tick(s,30);push(s);
  const offline=loadState(serialize(s,start),start+55000);
  assert.ok(offline.state.height>height);
  assert.deepEqual(offline.state.crags,{...before,enabled:false});assert.equal(offline.offline.cragKills,0);
  assert.equal(offline.offline.cragFragments,0);
});

test('legacy saves, invalid bonds and imported timing data cannot fabricate a free reward',()=>{
  const s=onTrail();delete s.crags;
  const a=loadState(JSON.stringify(s),start).state;
  assert.deepEqual(a.crags,restoreCrags());
  const bad=restoreCrags({bond:'star',kills:{star:-1},rest:Infinity,clock:Infinity,wounds:9000,heavy:-42});
  assert.equal(bad.bond,'');assert.equal(bad.clock,0);assert.equal(bad.wounds,5);
  assert.equal(bad.heavy,0);assert.equal(cragWins(bad),0);
});

test('offline, single tick, and 100 ms updates agree across drops, encounters and multiple chiefs',()=>{
  const a=onTrail(),b=onTrail(),c=onTrail();
  tick(a,1350);
  for(let i=0;i<13500;i++)tick(b,.1);
  const {state:d,offline}=loadState(serialize(c,start),start+1350000);
  assert.equal(offline.cragKills,cragWins(a.crags));assert.equal(offline.cragFragments,a.crags.fragments);
  for(const s of [b,d]){
    near(s.power,a.power);near(s.height,a.height);near(s.crags.clock,a.crags.clock);
    near(s.crags.rest,a.crags.rest);assert.deepEqual(s.crags.kills,a.crags.kills);
    assert.deepEqual(s.gear,a.gear);assert.equal(foe(s).hp,foe(a).hp);
  }
  assert.deepEqual(drainEvents(d),[]);
});

test('targets stay reachable on small pets, portrait and landscape screens',()=>{
  for(const [w,h,pet] of [[340,284,true],[420,350,true],[1280,800,false],[375,812,false],[844,390,false]]){
    for(const elite of [false,true])for(let i=0;i<10;i++){
      const p=cragPlacement({w,h,x:w*(.45+.031*i),y:h*.47,r:44,pet,elite});
      assert.ok(p.x-p.size/2>0&&p.x+p.size/2<w);
      assert.ok(p.y>p.size/2+40&&p.y+p.size/2<h);
    }
  }
});
