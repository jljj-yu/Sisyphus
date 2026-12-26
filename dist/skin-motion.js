import {SKIN_RIGS} from './skin-rig-config.js';
import {ankleOffset,pressure,skinArms,turnPoint} from './push-motion.js';
// A complete alternating walk: both feet traverse the SAME front/back track.
// Source pixel coordinates keep the illustration registered to its palm contact.
const TAU=Math.PI*2;
const phase01=v=>Number.isFinite(v)?((v%1)+1)%1:0;
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
// Cubic Hermite swing retains the stance velocity at lift-off and touchdown.
// A foot keeps travelling backward slightly as it lifts, then passes the planted foot.
function swingTravel(t,stance){const tangent=-(1-stance)/stance;return (-2*t*t*t+3*t*t)+(2*t*t*t-3*t*t+t)*tangent;}
export function sampleSkinMotion(phase,rig,{stride=rig.gait?.stride??26,lift=rig.gait?.lift??4.5,extra=0,ground=null,fall=null,combat=null}={}){
  const p=phase01(phase),scale=rig.scale||1,stance=.72;
  const step=Math.max(0,Math.min(34,Number.isFinite(stride)?stride:26))/scale;
  const rise=Math.max(0,Math.min(7,Number.isFinite(lift)?lift:4.5))/scale;
  const center=rig.gait?.center??rig.legs.reduce((n,l)=>n+l.ankle[0],0)/rig.legs.length;
  const load=pressure(p,extra),bodyAngle=.42*Math.sin(TAU*2*p);
  const pivot=[center,rig.legs[0].hip[1]];
  let pitch=bodyAngle+load.drive*2.15-load.bend*.55;
  const shift=[(.55*load.transfer+.26*extra)/scale,(1.2*load.bend-.17*extra)/scale];
  if(combat){
    // The whale bends into a compact spring. The dragon puts her weight
    // into a longer, lower lunge. Re-solve both sleeves against the rim.
    const {x,crouch,drive,brace,hurt,flare,twist,ready,breath}=combat;
    const dragon=rig===SKIN_RIGS['gpt-dragon'];
    pitch+=(dragon?6.4:4.1)*drive-2.9*hurt+1.6*crouch-1.7*brace+.56*breath;
    shift[0]+=(x*.72-1.3*drive+1.8*brace+2.25*crouch+1.05*hurt)/scale;
    shift[1]+=((dragon?3.7:5.4)*crouch+1.1*drive+4.1*brace+1.8*hurt+.8*ready+.45*breath)/scale;
    load.front+=-4*brace-3.8*crouch+1.9*twist+1.4*hurt;
    load.back+=.2*brace-3.2*crouch-.91*flare-.86*twist+1.1*hurt-3.95*drive;
  }
  if(fall){
    const goal=fall.turned?-39+16*fall.reach+17*fall.drop:-20-7*fall.surprise;
    pitch+=(goal-pitch)*fall.release;
    shift[1]+=(3.2*fall.drop+1.6*fall.hop)/scale;
  }
  const attached=point=>turnPoint(point,pivot,pitch).map((v,i)=>v+shift[i]);
  const legs=rig.legs.map((leg,index)=>{
    const cycle=phase01(p+.06+index*.5),planted=cycle<stance;
    const t=planted?cycle/stance:(cycle-stance)/(1-stance);
    const travel=planted?1-t:swingTravel(t,stance);
    const liftHeight=planted?0:rise*Math.sin(Math.PI*t)**2;
    const foot=leg.footSource||leg;
    const hip=attached(leg.hip);
    const ankle=[center+(travel-.5)*step,foot.ankle[1]-liftHeight];
    const upper=leg.lengths?.[0]??distance(leg.hip,leg.knee),lower=leg.lengths?.[1]??distance(leg.knee,leg.ankle);
    if(combat){
      // Extend the hip inside the skirt to keep the sole planted without
      // stretching the shin during a full-length lunge.
      const span=distance(hip,ankle);
      if(span>upper+lower-.1){
        const excess=1-(upper+lower-.1)/span;
        hip[0]+=(ankle[0]-hip[0])*excess;
        hip[1]+=(ankle[1]-hip[1])*excess;
      }
    }
    const sole=ground?.(
      rig.contact[0]+(ankle[0]-rig.hand[0])*scale,
      ((foot.heel[0]+foot.toe[0])/2-foot.ankle[0])*scale,
      (rig.groundY-foot.ankle[1])*scale);
    if(sole)ankle[1]+=ankleOffset(hip,ankle,upper+lower,sole.offset/scale);
    const tilt=sole?.angle||0;
    const dx=ankle[0]-hip[0],dy=ankle[1]-hip[1],d=Math.hypot(dx,dy);
    const along=(upper*upper-lower*lower+d*d)/(2*Math.max(d,1e-6));
    const high=Math.sqrt(Math.max(0,upper*upper-along*along));
    // Both knees flex forward; the far leg isn't a mirrored backwards knee.
    const knee=[hip[0]+along*dx/d+high*dy/d,hip[1]+along*dy/d-high*dx/d];
    const rotateShoe=point=>turnPoint([ankle[0]+point[0]-foot.ankle[0],ankle[1]+point[1]-foot.ankle[1]],ankle,tilt);
    return {id:leg.id,hip,knee,ankle,tilt,toe:rotateShoe(foot.toe),heel:rotateShoe(foot.heel),planted};
  });
  return {bodyAngle,pitch,pivot,shift,legs,arms:skinArms(rig,load,attached,fall,combat),force:load.bend};
}
