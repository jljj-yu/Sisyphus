// The actor, pets and opponents stay on sampleRoadAt. Scroll the paint under
// their contact points, not their hit targets. No independent animation loop.
import {sampleRoadAt} from './terrain.js';

const unit=n=>Math.min(1,Math.max(0,Number.isFinite(n)?n:0));
const wrap=(x,w)=>x-w*Math.floor(x/w);
const space={
  main:{width:1000,stride:46,advance:625,beat:17},
  // The trial camera itself covers 205 units per ascent. At the starting
  // pace (5.2% per second, .64 cycles/s) these add up to a 44-unit roll/s.
  trial:{width:1000,stride:28,advance:300,beat:17},
  pet:{width:400,stride:36,advance:148,beat:32}
};

// A stride drives the tread, a change of altitude drives the distant camera.
// Big steps are eased. Hidden time, saved progress and resting poses never
// become a burst of apparent motion when the player returns.
export function createTravelClock(mode='main'){
  const {width,stride,advance,beat}=space[mode];
  let last=null,phase=null,progress=0,scroll=0,air=0,walk=0,target=0,previous=0,held=true;
  const state={pan:0,offset:0,time:0,changed:false};
  return function sample(now,s){
    const p=unit(s.progress),f=unit(s.phase),dt=last===null?0:Math.min(120,Math.max(0,now-last))*.001;
    const step=phase===null?0:wrap(f-phase,1);
    const reset=last===null||now<last||now-last>600||p<progress-1e-5||p>progress+.17;
    const moving=!s.paused&&!s.reduced;
    if(last===null||p<progress-1e-5){
      scroll=target=p*advance;walk=0;state.pan=p;
    }else if(moving&&!reset&&!held){
      const distance=(p-progress)*advance;
      const foot=s.walking===false?0:(step<=.52?step:0)*stride;
      target+=Math.max(0,distance);
      // Pushes can cross discrete checkpoints. Integrate the tail even when
      // the climber has just braced to fight, then stop advancing the tread.
      const eased=(target-scroll)*(1-Math.exp(-dt*10));
      scroll+=eased;
      walk+=foot;
      air+=dt;
      // Add a little initial dolly travel on long ascents with tiny altitude
      // gains. Never pan back and forth with the swing of either foot.
      const focus=p+(1-p)*.22*(1-Math.exp(-walk/(width*.7)));
      state.pan+=(focus-state.pan)*(1-Math.exp(-dt*7));
    }else target=scroll;
    last=now;phase=f;progress=p;
    state.changed=reset||(moving&&(held||now-previous>=beat-1));
    if(state.changed){state.offset=scroll+walk;state.time=air;previous=now;}
    held=!moving;
    return state;
  };
}

// Precompute the projection on a gentle polyline. Each column advances its
// own elevation and tangent; the contact line does not slide off a hump.
export function roadProjection(theme,pet=false){
  const w=pet?400:1000,step=pet?10:20;
  const marks=[];
  for(let x=0;x<=w;x+=step){
    const y=sampleRoadAt(x,theme,pet?'pet':'main').y+(pet?74:0);
    if(x){
      const p=marks[marks.length-1];p.slope=(y-p.y)/step;
    }
    marks.push({x,y,slope:0});
  }
  return marks;
}

const tile=(w,h)=>{
  const canvas=document.createElement('canvas');
  canvas.width=w;canvas.height=h;
  return canvas;
};

// Flatten the one-time painting into metres along the trail. Rebuild only on
// mountain changes. Normal draw calls read the same small cache every frame.
export function unroll(source,marks,{start=0,length=1000,sky=120,depth=342,ratio=2,fade=48,undercoat}={}){
  const strip=tile(length*ratio,(sky+depth)*ratio);
  const c=strip.getContext('2d'),pixel=source.width/marks.at(-1).x;
  const step=marks[1].x;
  for(let i=0;i<marks.length-1;i++){
    const {x,y,slope}=marks[i];
    if(x+step<=start||x>=start+length)continue;
    c.setTransform(ratio,-slope*ratio,0,ratio,(x-start)*ratio,sky*ratio);
    c.drawImage(source,x*pixel,(y-sky)*pixel,step*pixel,(sky+depth)*pixel,0,-sky,step,sky+depth);
  }
  if(undercoat)undercoat(c,strip,sky,ratio);
  // Cross the tile boundary on the same marks, even over a transparent sky.
  // The outgoing section overlaps the beginning, then the reading head wraps.
  c.resetTransform();
  const tail=tile(fade*ratio,strip.height),t=tail.getContext('2d');
  t.drawImage(strip,-(length-fade)*ratio,0);
  const gradient=t.createLinearGradient(0,0,fade*ratio,0);
  gradient.addColorStop(0,'#000');gradient.addColorStop(1,'#0000');
  t.globalCompositeOperation='destination-in';t.fillStyle=gradient;t.fillRect(0,0,tail.width,tail.height);
  const remove=c.createLinearGradient(0,0,fade*ratio,0);
  remove.addColorStop(0,'#000');remove.addColorStop(1,'#0000');
  c.globalCompositeOperation='destination-out';c.fillStyle=remove;c.fillRect(0,0,tail.width,tail.height);
  c.globalCompositeOperation='lighter';c.drawImage(tail,0,0);
  // Keep the interpolation tap on the next cycle when a column straddles it.
  const period=length-fade;
  c.globalCompositeOperation='source-over';
  c.clearRect(period*ratio,0,fade*ratio,strip.height);
  c.drawImage(strip,0,0,fade*ratio,strip.height,period*ratio,0,fade*ratio,strip.height);
  return {strip,sky,depth,period,ratio};
}

export function project(ctx,marks,band,offset){
  const {strip,period,ratio,sky,depth}=band,w=marks[1].x;
  const pixel=ctx.canvas.width/marks.at(-1).x;
  ctx.save();
  for(let i=0;i<marks.length-1;i++){
    const {x,y,slope}=marks[i];
    const u=wrap(x+offset,period);
    ctx.setTransform(pixel,slope*pixel,0,pixel,x*pixel,y*pixel);
    ctx.drawImage(strip,u*ratio,0,w*ratio,strip.height,0,-sky,w,depth+sky);
  }
  ctx.restore();
}

// Borrow the cliff face of an existing painting. A tangent-aligned crop leaves
// its original painted horizon out of the path, including on portrait screens.
export function paintCliff(ctx,art){
  // Crop a 644 × 145 parallelogram on the sunlit face, never the sky.
  ctx.save();
  ctx.scale(1000/644,1000/644);
  ctx.transform(1,.344,0,1,-356,-623);
  ctx.drawImage(art,0,0,1000,650);
  ctx.restore();
}

export function moveBackdrop(backdrop,pan){
  // Keep all four overscan margins inside the painting on every aspect ratio.
  const d=(.5-pan)*20;
  backdrop.style.transform='translate3d('+d.toFixed(4)+'%,'+(-d*.44).toFixed(4)+'%,0) scale(1.21)';
}
