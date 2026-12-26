import test from 'node:test';
import assert from 'node:assert/strict';
import {MOUNTAINS} from '../dist/engine.js';
import {strideTurn} from '../dist/stone-motion.js';
import {sampleRoadAt} from '../dist/terrain.js';
import {createTravelClock,roadProjection,project} from '../dist/travel.js';

test('foreground follows each push and the moving background has a slower, bounded pan',()=>{
  for(const mode of ['main','trial','pet']){
    const frame=createTravelClock(mode);
    frame(0,{phase:.87,progress:.08});
    const first={...frame(50,{phase:.87,progress:.08})};
    const push={...frame(100,{phase:.95,progress:.09})};
    const next={...frame(150,{phase:.03,progress:.1})};
    assert(push.offset>first.offset&&next.offset>push.offset,mode);
    assert(next.pan>push.pan&&push.pan>first.pan&&next.pan<1,mode);
    assert((next.pan-first.pan)*(mode==='pet'?76:200)<next.offset-first.offset,mode);
    for(let i=4;i<=25;i++)frame(i*50,{phase:.03,progress:.1});
    const still={...frame(1300,{phase:.03,progress:.1,walking:false})};
    const guard=frame(1350,{phase:.33,progress:.1,walking:false});
    assert(Math.abs(still.offset-guard.offset)<.001,mode+' moved on a guard');
  }
});

test('reduced motion, pause and returning from a hidden tab do not replay strides',()=>{
  for(const mode of ['main','trial','pet']){
    const frame=createTravelClock(mode);
    const first={...frame(0,{phase:0,progress:.3})};
    for(const [stamp,changes] of [[50,{paused:true}],[150,{reduced:true}],[250,{}],[64000,{}]]){
      const state=frame(stamp,{phase:stamp/500%1,progress:.3+stamp/1e6,...changes});
      assert.equal(state.offset,first.offset);assert.equal(state.pan,first.pan);assert.equal(state.time,0);
    }
    const reset=frame(64100,{phase:0,progress:0});
    assert.equal(reset.offset,0);assert.equal(reset.pan,0);
  }
});

test('the scroll distance is independent of the display refresh rate',()=>{
  for(const mode of ['main','trial','pet']){
    const at=fps=>{
      const f=createTravelClock(mode);
      for(let k=0;k<=fps*4;k++)f(1000*k/fps,{phase:k*.51/fps%1,progress:.03*k/fps});
      const end={phase:.04,progress:.12};
      for(let k=1;k<=30;k++)f(4000+50*k,end);
      return {...f(5600,end)};
    };
    const base=at(30);
    for(const rate of [60,120]){
      const sample=at(rate);
      assert(Math.abs(sample.offset-base.offset)<.001);
      assert(Math.abs(sample.pan-base.pan)<.00001);
    }
  }
});

test('the painted crest stays within 0.2 units of feet and enemy anchors on every slope',()=>{
  for(const {theme} of MOUNTAINS)for(const pet of [false,true]){
    const marks=roadProjection(theme,pet),width=pet?400:1000;
    assert.equal(marks[0].x,0);assert.equal(marks.at(-1).x,width);
    for(const {x,y,slope} of marks.slice(0,-1)){
      for(let d=0;d<=marks[1].x;d+=.5){
        const exact=sampleRoadAt(x+d,theme,pet?'pet':'main').y+(pet?74:0);
        assert(Math.abs(y+slope*d-exact)<.2,theme+' at '+(x+d));
      }
    }
  }
});

test('even at a strip seam the painter reads only padded pixels and covers each column once',()=>{
  for(const pet of [false,true]){
    const marks=roadProjection('taishan',pet),width=marks.at(-1).x;
    const period=pet?216:952,ratio=pet?2.5:2;
    const strip={width:ratio*(pet?240:1000),height:400};
    const band={period,ratio,strip,depth:100,sky:90};
    const trace=offset=>{
      const reads=[];
      const ctx={
        canvas:{width:width*ratio},save(){},restore(){},
        setTransform(a,b,c,d,x,y){this.x=x;this.y=y;},
        drawImage(source,x,y,w,h,dx,dy,dw){
          assert.equal(this.x,reads.length*marks[1].x*ratio);
          assert(x>=0&&x+w<=source.width&&h===strip.height);
          assert.equal(dw,marks[1].x);
          reads.push(x);
        }
      };
      project(ctx,marks,band,offset);
      assert.equal(reads.length,marks.length-1);
      return reads;
    };
    for(const offset of [0,.5,period-.25])assert.deepEqual(trace(offset),trace(offset+period*500));
  }
});


test('a regular trial stride rolls the stone by the length of trail it traverses',()=>{
  const f=createTravelClock('trial');
  // 1280 × 720 trial viewport, opening level, default walking pace.
  const radius=115/2;
  const at=t=>({...f(t*1000,{progress:.052*t,phase:t*.64%1,walking:true})});
  const start=at(0);
  for(let k=1;k<=60;k++)at(k/60);
  const stop={...f(1100,{progress:.052,phase:.64,walking:false})};
  const distance=(stop.offset-start.offset+.052*205)*Math.hypot(1,.344);
  const roll=strideTurn('sisyphus',0,.64)*Math.PI*radius/180;
  assert(Math.abs(roll-distance)<1,`contact slipped by ${Math.abs(roll-distance)}`);
});
