import {STONE} from './push-motion.js';
import {SKIN_RIGS} from './skin-rig-config.js';
import {sampleRoadAt} from './terrain.js';

const radians=Math.PI/180;
const degreesPerUnit=1/(STONE.radius*radians);

// Camera travel compresses a whole mountain into a few hundred pixels.
// The film character covers .66 of his height per push cycle. Other skins
// plant for 72% of a cycle. Use the same arc length for the rolling stone.
export function strideTurn(character,from,to){
  const distance=character==='sisyphus'?STONE.radius*.66/.525:(SKIN_RIGS[character]?.gait?.stride??30)/.72;
  // Integrate a gentle surge at each weight transfer. This gives identical
  // net rotation at 30 or 120 Hz, including the phase wrap at the second foot.
  const period=4*Math.PI;
  const cycles=to-from+(to<from?1:0);
  const pulse=(Math.sin(period*from)-Math.sin(period*to))/period;
  return distance*degreesPerUnit*(cycles+(character==='sisyphus'?0:.26*pulse));
}

// An extra tap during an existing step gives the stone a short forward impulse.
// Bound the backlog to prevent a rapid burst turning into seconds of free spin.
export function addPush(pending){
  return Math.min(56,pending+19);
}

export function releasePush(pending,dt,settled){
  return settled?pending:pending*(-Math.expm1(-6*dt));
}

// Both the pet and the main scene use this local rolling transform. Project the
// contact point onto the actual curved road as the stone accelerates downhill.
export function fallingStone(progress,rotation,theme,pet,pose){
  const t=Math.min(1,Math.max(0,progress));
  const {x,y,angle,rigScale:scale}=pose;
  const c=Math.cos(angle*radians),s=Math.sin(angle*radians);
  const distance=(STONE.x+(x+100)/(scale*c))*t*t;
  const localX=STONE.x-distance;
  let offset=0;
  for(let i=0;i<2;i++){
    const road=sampleRoadAt(x+scale*(localX*c-offset*s),theme,pet?'pet':'main');
    offset+=(road.y-y-scale*(localX*s+offset*c))/(scale*(c+road.slope*s));
  }
  return {x:localX,y:STONE.y+offset,angle:rotation-distance*degreesPerUnit};
}
