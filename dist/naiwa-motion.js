import {pressure, gripPoint, turnPoint, joint} from './push-motion.js';

export const LAUGH_MS=1720;
// Two little bursts with space for a breath. Also drives the sound envelope.
export const chuckles=[.295,.49,.685,1.005,1.255];
const strength=[.98,.84,.74,1,.69];
const mix=(a,b,t)=>a+(b-a)*t;
const between=(a,b,t)=>a.map((v,i)=>mix(v,b[i],t));
function ease(a,b,x){
  const t=Math.max(0,Math.min(1,(x-a)/(b-a)));
  return t*t*(3-2*t);
}
const windowAt=(t,a,b,c,d)=>ease(a,b,t)*(1-ease(c,d,t));
function pulse(t,delay=0){
  return chuckles.reduce((v,peak,i)=>{
    const offset=t-peak-delay;
    return v+strength[i]*Math.exp(-((offset/(offset<0?.047:.078))**2));
  },0);
}

function laughCurve(ms,still){
  if(ms<0||ms>=LAUGH_MS)return {hug:0,beat:0,belly:0,rock:0,grin:0,dip:0,fold:0,breath:0};
  if(still)return {hug:1,beat:.75,belly:.65,rock:0,grin:1,dip:0,fold:.62,breath:0};
  const s=ms/1000;
  const hug=windowAt(s,0,.28,1.373,LAUGH_MS/1000);
  const grin=windowAt(s,.085,.245,1.343,1.58);
  const beat=pulse(s), belly=pulse(s,.052);
  // Shoulders curl to one side after the first exhale. The second bend
  // is smaller. Leave space for an audible breath between the two.
  const dip=windowAt(s,0,.103,.103,.265);
  const fold=windowAt(s,.285,.637,.69,.946)+.79*windowAt(s,.98,1.217,1.27,1.535);
  const breath=windowAt(s,.727,.864,.864,.97);
  const rock=grin*(Math.cos((s-.282)*Math.PI*2.78)*.78+.22*(beat-belly));
  return {hug,beat,belly,rock,grin,dip,fold,breath};
}

function stepAt(phase,i){
  const u=(phase+.065+i*.5)%1,stance=.72,planted=u<stance;
  const f=planted?u/stance:(u-stance)/(1-stance);
  const stride=planted?1-f:ease(0,1,f)-(1-stance)/stance*f*(1-f)*(1-2*f);
  return {x:-66+(stride-.5)*30,lift:planted?0:5.2*Math.sin(Math.PI*f)**2,planted};
}

export function sampleNaiwa(phase=0,extra=0,ground=null,ms=-1,still=false,portrait=false,stancePhase=phase,fall=null,combat=null){
  const curve=laughCurve(ms,still);
  const {hug,beat,belly,rock,grin,dip,fold,breath}=curve;
  const load=pressure(phase,extra);
  const wrap=portrait?1:hug;
  // Keep the pelvis over the legs. Bend the neck and shoulder contour
  // independently, counterbalancing the head with the rounded rump.
  const lean=-5.2*fold+1.5*rock-1.1*beat;
  const drive=(1-wrap)*(1-(fall?.release||0));
  const cycle=phase*2*Math.PI;
  const effort=load.bend*drive;
  let angle=portrait?lean:mix(18.5+2.5*load.drive,14+lean,hug)+3*dip;
  if(fall){
    const goal=fall.turned?-14+18*fall.reach+15*fall.drop:6-9*fall.surprise;
    angle=mix(angle,goal,fall.release);
  }
  const base=portrait?[-66,-12]:[-68+.85*load.transfer*(1-hug)+2.5*fold,
    -13.6+1.55*load.bend*(1-hug)+1.25*beat+1.6*dip+1.18*fold];
  if(fall)base[1]+=2.5*fall.drop+1.8*fall.hop;
  let sx=1+.037*belly+.018*fold+.014*effort,sy=1-.022*beat+.016*rock-.018*fold-.012*effort;
  if(combat){
    const {x,crouch,drive,brace,hurt,flare,ready,breath,twist}=combat;
    // Brace with the round belly, stretch on release, let the soft head
    // settle a fraction later. The wrists track the stone independently.
    angle+=3.7*drive-.7*crouch-.8*brace-4*hurt+breath*.53;
    base[0]+=x*.56+1.6*brace-.52*drive;
    base[1]+=.72*crouch+.66*brace+.48*hurt;
    sx+=.051*crouch+.044*brace-.024*drive+.016*flare;
    sy+=-.06*crouch-.057*brace+.023*drive-.013*flare;
    load.front+=-4.4*brace+1.8*twist-3.1*crouch;
    load.back+=3.7*brace-2.4*twist-2.2*crouch;
  }
  const at=(x,y)=>turnPoint([sx*x,sy*y],[0,0],angle).map((v,i)=>v+base[i]);
  const head=[-3.5*grin-11*fold-1.7*belly+drive*(.8*Math.sin(cycle-.55)-1.25),
    2.4*dip+6.2*fold-1.8*rock+1.9*beat-1.4*breath+1.3*effort];
  if(combat){
    head[0]+=1.25*combat.flare-2.1*combat.hurt-1.7*combat.brace;
    head[1]+=2*combat.brace+.89*combat.crouch+2.5*combat.hurt-.64*combat.flare;
  }
  if(fall){
    head[0]+=3*fall.reach-2*fall.surprise+2*fall.drop;
    head[1]+=6.8*fall.drop-2*fall.surprise;
  }
  const bellyCenter=[4.8*(1-wrap)-1.2*grin-2.5*fold+.7*drive*Math.sin(cycle-1.1),
    -20+1.1*belly+.55*fold-1.25*breath-.64*drive*Math.cos(cycle*2-.85)];
  const limbs=['back','front'].map((id,i)=>{
    // Plant a lifted foot beside the support foot while the torso swings.
    // Blend back to the current walking cycle even if auto-climb advanced.
    const live=stepAt(phase,i),held=stepAt(stancePhase,i);
    const other=stepAt(stancePhase,1-i);
    const landing=held.planted?held.x:other.x+(other.x>=-66?-19:19);
    const footX=portrait?base[0]+(i?-11:11):mix(live.x,landing,hug);
    const lift=portrait?0:live.lift*(1-hug);
    const sole=ground?.(footX,1.6,4.5);
    const ankle=[footX,-4.5-lift+(sole?.offset||0)];
    const hip=at(i?-7:6,-6);
    const knee=joint(hip,ankle,14,13,-1);
    const grip=load[id],contact=gripPoint(grip,combat);
    // Wrap both hands around the same moving lower belly. The spread
    // fingertips overlap by a little, while the two wrists stay apart.
    const t=i?wrap:ease(0,.87,wrap);
    const shoulder=at((i?-20:14+6.8*wrap)-4*fold+(i?1:-1)*drive*Math.sin(cycle),
      -44.5+fold*(i?7.2:1.8)+2.5*beat-1.5*breath+(i?1:-1)*drive*1.1*Math.cos(cycle));
    const reach=.28+.4*belly;
    const hand=at(bellyCenter[0]+(i?reach:-reach),bellyCenter[1]+3.5+(i?.6:-.6));
    const folded=at(i?17:-14,i?-36:-31);
    const point=between(portrait?folded:contact,hand,portrait?hug:t);
    // A round path around the chest avoids the far hand folding into its cuff.
    if(!portrait){
      const arc=Math.sin(Math.PI*t);
      point[0]+=arc*(i?-5.8:-.75);
      point[1]+=arc*(i?5.5:-7.5);
    }
    let tilt=mix(portrait?(i?-18:-177):grip,
      angle+(i?10+3*belly:-193-3*belly)-3*fold,portrait?hug:t);
    let wrist=turnPoint([point[0]-7.6-4.4*t,point[1]],point,tilt);
    const pushWrist=turnPoint([contact[0]-7.6,contact[1]],contact,grip);
    const out=[mix(shoulder[0],pushWrist[0],i?.51:.34),mix(shoulder[1],pushWrist[1],.52)+(i?11.2:4)+load.bend*2.7];
    const elbow=between(out,at((i?-1:1)*(27+1.9*belly)-2.5*fold,
      -28.8+(i?1:-1.5)+2*belly-1.4*breath+(i?3.4:1)*fold),t);
    // Leave room for the far hand to pass inside its elbow as it comes
    // down from the stone. Without the outward arc the arm folds in half.
    const swing=Math.sin(Math.PI*t);
    elbow[0]+=swing*(i?-1:3.25);
    elbow[1]+=swing*(i?4:8);
    if(fall){
      const {release:f,turned,reach:chase,surprise,drop,swing:wave}=fall;
      // He throws his hands up, reaches with the far hand, then lets both
      // palms hang at his sides. Keep the near arm outside the soft belly.
      const target=turned
        ?(i?[-26-9*chase,-9-6*wave]:[30+19*chase,-13-29*chase+4*wave])
        :(i?[-31-8*surprise,-47-10*surprise]:[39,-60-9*surprise]);
      const bend=turned
        ?(i?[-34-3*chase,-28+5*wave]:[33,-31-6*chase])
        :(i?[-35,-32-2*surprise]:[32,-42]);
      const targetPalm=turned?(i?92+12*wave:76-99*chase+6*drop):(i?-99:-52);
      tilt=mix(tilt,targetPalm+angle,f);
      const tip=at(...target);
      const arc=Math.sin(Math.PI*f);
      tip[1]-=6*arc;
      const corner=at(...bend);
      for(let k=0;k<2;k++){
        point[k]=mix(point[k],tip[k],f);
        elbow[k]=mix(elbow[k],corner[k],f);
      }
      wrist=turnPoint([point[0]-7.6-1.9*f,point[1]],point,tilt);
    }
    return {id,ankle,hip,knee,tilt:sole?.angle||0,planted:lift===0,shoulder,elbow,wrist,point,palm:tilt,wrap:t};
  });
  const crown=at(head[0],head[1]-87);
  return {angle,base,sx,sy,limbs,wrap,head,crown,bellyCenter,portrait,...curve};
}
