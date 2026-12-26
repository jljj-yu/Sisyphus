import {STONE,soleProfile} from './push-motion.js';
import {SKIN_RIGS} from './skin-rig-config.js';
import {fallingStone} from './stone-motion.js';

const clamp=t=>Math.max(0,Math.min(1,t));
function ease(a,b,t){
  const u=clamp((t-a)/(b-a));
  return u*u*(3-2*u);
}

// The stone runs in front of the traveller. Hide the change of facing
// behind it, rather than flipping a silhouette at a fixed wall-clock time.
export function sampleFallReaction(id,progress,phase,theme,pet,pose){
  const t=clamp(progress),rig=SKIN_RIGS[id],human=id==='sisyphus';
  const center=rig?rig.contact[0]+(rig.gait.center-rig.hand[0])*rig.scale:human?-71:-66;
  const distance=STONE.x-fallingStone(1,0,theme,pet,pose).x;
  const pass=Math.sqrt((STONE.x-center)/distance);
  const turned=t>=pass,dir=turned?-1:1;
  const before=clamp(t/pass),after=clamp((t-pass)/(1-pass));
  const release=ease(0,.58,before);
  const surprise=ease(.035,.49,before)*(1-ease(.55,1,before));
  // A sidestep to the far side of the road, then two quick strides. Start
  // and end on double support, including the short companion viewport.
  const run=ease(.055,.735,after),drop=ease(.68,.955,after);
  const reach=ease(.06,.29,after)*(1-ease(.55,.83,after));
  const hop=Math.sin(Math.PI*(turned?.5+.5*ease(0,.13,after):.5*ease(.54,1,before)))**2;
  const stride=human?42/.7:(rig?.gait.stride??30)/.72;
  const gait=turned?.035+run:phase;
  const swing=Math.sin(2*Math.PI*run)*reach;
  const x=center-stride*run;
  const terrain=soleProfile(theme,pose,pet?'pet':'main');
  const level=terrain(x,0,0).offset*release;
  const ground=(ankle,soleX,soleY)=>{
    const offset=terrain(x+dir*(ankle-center),dir*soleX,soleY);
    return {offset:offset.offset-level,angle:dir*offset.angle};
  };
  const lift=7*hop;
  const shift=x-dir*center;
  const transform=`translate(${shift} ${level-lift}) scale(${dir} 1)`;
  const signal=surprise+Math.sin(Math.PI*ease(.67,.98,after));
  return {gait,release,surprise,turned,drop,reach,swing,hop,transform,signal,
    x,level,center,ground,shadow:`translate(${x-center} ${level})`};
}
