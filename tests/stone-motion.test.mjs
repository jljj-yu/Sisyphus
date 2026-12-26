import test from 'node:test';
import assert from 'node:assert/strict';
import {addPush,releasePush,strideTurn,fallingStone} from '../dist/stone-motion.js';
import {STONE} from '../dist/push-motion.js';
import {MOUNTAINS} from '../dist/engine.js';
import {cameraPose} from '../dist/camera.js';
import {sampleRoad,sampleRoadAt,supportPose} from '../dist/terrain.js';

const actors=['sisyphus','gpt-dragon','deepseek-whale','naiwa'];

test('each manual step rolls visibly, with no movement at rest or reversal on the second foot',()=>{
  for(const id of actors){
    const first=strideTurn(id,0,.5);
    assert(first>25 && first<42,id);
    assert(Math.abs(first-strideTurn(id,.5,0))<1e-8,id);
    assert.equal(strideTurn(id,.125,.125),0);
    assert(strideTurn(id,.99,.01)>0,id);
  }
});

test('a full gait cycle has the same travel at different frame rates in either view',()=>{
  for(const id of actors)for(const hz of [15,30,60,120]){
    let from=.83,total=0;
    for(let i=1;i<=hz;i++){
      const to=(.83+i/hz)%1,delta=strideTurn(id,from,to);
      assert(delta>0,id);
      total+=delta;
      from=to;
    }
    assert(Math.abs(total-2*strideTurn(id,0,.5))<1e-8,id);
    const cadence=id==='sisyphus'?.48:.36;
    assert(strideTurn(id,0,cadence)>15,id);
  }
});

test('extra pushes during auto motion are responsive, capped, and settle without idle spin',()=>{
  let pending=addPush(0);
  assert(releasePush(pending,.2,false)>10);
  for(let i=0;i<100;i++)pending=addPush(pending);
  assert(pending<60);
  assert.equal(releasePush(pending,0,false),0);
  for(let i=0;i<60;i++)pending-=releasePush(pending,1/60,false);
  assert(pending>=0 && pending<.2);
  assert.equal(releasePush(pending,0,true),pending);
});

test('downhill roll starts at the current angle and accelerates in reverse along all 22 roads',()=>{
  for(const {theme} of MOUNTAINS){
    const miniature={...supportPose(sampleRoad(.98,theme,'pet').x,theme,1.08,'pet'),rigScale:1.08};
    for(const pose of [cameraPose(theme,.98,1280,800),cameraPose(theme,.98,375,812),miniature]){
      const pet=pose===miniature;
      const a=pose.angle*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
      let last=137,previousTurn=0;
      for(let frame=0;frame<=96;frame++){
        const p=fallingStone(frame/96,137,theme,pet,pose);
        if(!frame){
          assert.equal(p.angle,last);
          assert.equal(p.x,STONE.x);
          assert(Math.abs(p.y-STONE.y)<.02);
        }else{
          assert(last-p.angle>previousTurn);
          previousTurn=last-p.angle;
          last=p.angle;
        }
        const x=pose.x+pose.rigScale*(p.x*c-(p.y+STONE.radius)*s);
        const y=pose.y+pose.rigScale*(p.x*s+(p.y+STONE.radius)*c);
        assert(Math.abs(y-sampleRoadAt(x,theme,pet?'pet':'main').y)<.03,theme);
        if(frame===96)assert(x<-STONE.radius);
      }
    }
  }
});

test('the film king pushes one radius-scaled arc in sync with each planted stride',()=>{
  const radians=angle=>angle*Math.PI/180;
  const height=STONE.radius/.525;
  for(const [start,end,travel] of [[0,.23,.23],[.84,.08,.24],[.5,0,.5]]){
    const arc=radians(strideTurn('sisyphus',start,end))*STONE.radius;
    assert(Math.abs(arc-travel*height*.66)<1e-7);
  }
});
