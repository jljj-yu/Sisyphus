import test from 'node:test';
import assert from 'node:assert/strict';
import {approachPlan,foeBeat,trialFoePlacement} from '../dist/foe-motion.js';
import {cragPlacement} from '../dist/crags.js';
import {MOUNTAINS} from '../dist/engine.js';
import {enemyInfo,encounterStops} from '../dist/trial.js';
import {sampleRoadAt,supportPose} from '../dist/terrain.js';
import {trialArt,trialPortrait} from '../dist/trial-art.js';

test('the same journey keeps its approach, adjacent waves do not stack at a single point',()=>{
  const a=approachPlan(45,0,0,1);
  assert.deepEqual(a,approachPlan(45,0,0,1));
  for(const args of [[46,0,0,1],[45,1,0,1],[45,0,0,2]])assert.notEqual(a.lane,approachPlan(...args).lane);
  for(let i=1;i<48;i++){
    const plan=approachPlan(45,0,i,1);
    for(const k of ['lane','rise','tempo'])assert.ok(plan[k]>=0&&plan[k]<1);
    assert.ok(Math.abs(plan.lane-approachPlan(45,0,i-1,1).lane)>.37);
    assert.ok(plan.lead>.045);
  }
});

test('all mountains support on-screen landings and independently positioned labels',()=>{
  for(const [width,height] of [[1280,720],[1920,520],[1024,768],[844,390],[568,320],[320,568],[375,812]]){
    const scale=width/1000,portrait=width<670,short=height<480;
    const diameter=Math.min(Math.max(width*.115,65),height*.189,154);
    for(const [level,{theme}] of MOUNTAINS.entries())for(const seed of [1,50,12345,2147483648]){
      const run={seed,level,varyStops:true,route:seed%3};
      for(const [encounter,progress] of encounterStops(run).entries()){
        const {kind,tier}=enemyInfo({...run,encounter});
        const x=(portrait?291:255)+progress*(portrait?148:205);
        const y=height*((short?.71:.678)-progress*.056);
        const top=supportPose(x,theme,diameter/(86*scale)).y-y/scale;
        const plan=approachPlan(seed,level,encounter,run.route);
        const cfg={width,height,diameter,x,top,theme,plan,kind,tier};
        const p=trialFoePlacement(cfg);
        assert.equal(trialFoePlacement({...cfg,approach:1}).px,p.px);
        assert.ok(trialFoePlacement({...cfg,approach:.5}).px>p.px);
        assert.ok(p.px-p.size/2>x*scale+diameter*.63&&p.px+p.size/2<width);
        assert.ok(p.foot-p.size*.93>40&&p.foot<height);
        assert.ok(p.labelX>=75&&p.labelX<width-75&&p.labelY>100&&p.labelY<height);
        const road=sampleRoadAt(p.px/scale,theme);
        if(kind==='ember'||kind==='star')assert.ok(p.foot<=(road.y-top)*scale);
        else{
          assert.equal(p.foot,(road.y-top)*scale);
          assert.equal(p.pitch,tier==='god'?0:road.angle);
        }
      }
    }
  }
});

test('ordinary and desktop hunts follow the projected grade and leave room for the traveller',()=>{
  for(const pet of [false,true]){
    const [w,h,x,y,r]=pet?[420,350,162,207,45]:[1280,720,475,472,56];
    const road=px=>({y:y+r-(px-x)*.24,angle:-13.496});
    const positions=new Set();
    for(let n=0;n<24;++n){
      const cfg={w,h,x,y,r,pet,kind:'moss',elite:n%5===4,level:2,n,seed:3703,road};
      const p=cragPlacement(cfg);
      assert.deepEqual(cragPlacement(cfg),p);
      assert.ok(p.x-p.size*.5>0&&p.x+p.size*.5<w&&p.y>p.size*.5&&p.y<h-p.size*.5);
      if(!p.perch){
        assert.equal(p.pitch,road(p.x).angle);
        assert.ok(Math.abs(p.y+p.size*.43-road(p.x).y)<.001);
        assert.ok(p.x-p.size*.5>x+r||p.x+p.size*.5<x-r*2.9);
      }
      positions.add(Math.round(p.x));
    }
    assert.ok(positions.size>8);
  }
});

test('all combat silhouettes have an articulated attack and a distinct delayed recoil',()=>{
  const swings=new Set();
  for(const kind of ['moss','frost','ember','star'])for(const tier of ['normal','mini','boss']){
    const art=trialArt(kind,tier,'hill');
    assert.match(art,/class="trial-swing"/);
    assert.doesNotMatch(trialPortrait(kind,tier,'hill'),/trial-swing/);
    const effects=[];
    const host={querySelector(sel){
      const part=sel.split(',').find(s=>art.includes('class="'+s.slice(1)+'"'));
      assert.ok(part,kind+' '+tier+' '+sel);
      return {animate:(keys,timing)=>effects.push({part,keys,timing})};
    }};
    foeBeat(host,kind,'parry',320);
    assert.equal(effects[0].timing.delay,0);
    assert.equal(effects.at(-1).timing.delay,320);
    swings.add(effects[0].keys[1].transform);
    foeBeat(host,kind,'defeat',260);
    assert.equal(effects.at(-1).timing.fill,'forwards');
    assert.equal(effects.at(-1).keys.at(-1).opacity,0);
  }
  assert.equal(swings.size,4);
});
