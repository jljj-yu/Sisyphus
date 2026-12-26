import {STONE} from './push-motion.js';

// Local millisecond tracks. The hip initiates the shove, the stone follows
// and the loose hem of the cape responds last. No physical travel or RNG
// is added to the game simulation.
export const BACKSTOP=-9;
const clamp=x=>Math.max(0,Math.min(1,x));
function ease(x){x=clamp(x);return x*x*(3-2*x);}
const sweep=(t,a,b,c,d)=>ease((t-a)/(b-a))*(1-ease((t-c)/(d-c)));
const duration={auto:435,push:425,guard:360,injury:430,parry:545};
const valid=kind=>Object.prototype.hasOwnProperty.call(duration,kind);
const priority={auto:1,push:2,guard:3,injury:4,parry:5};
const zero={crouch:0,drive:0,brace:0,hurt:0,flare:0,rock:0,twist:0,engaged:0};
export function sampleCombat(kind,ms,critical=false,side=1){
  if(!valid(kind)||ms<0||ms>=duration[kind])return null;
  const parry=kind==='parry',guard=kind==='guard';
  const lag=parry?65:0,t=ms-lag;
  const strength=parry?1.15:critical?1.08:kind==='auto'?.8:1;
  const hurt=kind==='injury'?sweep(ms,0,73,87,320):0;
  const brace=guard?sweep(ms,0,82,163,360):parry?sweep(ms,0,53,135,213):0;
  const shove=kind==='push'||kind==='auto'||parry;
  const crouch=shove?strength*sweep(t,0,78,84,161)*(parry?.28:1):0;
  const drive=shove?strength*sweep(t,82,161,194,377):0;
  const flare=shove?strength*sweep(t,114,222,231,360+lag):0;
  // All stones stop at the same chock (centre x=17). Lean against it
  // before releasing; the body leads the stone by a few frames. A block
  // springs forward slightly while a full counter rolls over half a radius.
  const pull=guard?sweep(ms,0,82,163,297):parry?sweep(ms,0,53,147,229):
    kind==='injury'?sweep(ms,0,68,88,251):sweep(t,6,81,91,161);
  const snap=shove?sweep(t,91,176,207,380):0;
  const rebound=shove?-2.45*sweep(t,240,331,346,425):
    guard?2.7*sweep(ms,179,260,269,360):3.45*sweep(ms,105,212,228,408);
  const rock=16.45*strength*snap+BACKSTOP*pull+rebound;
  return {crouch,drive,brace,hurt,flare,rock,twist:side*drive,engaged:Math.min(1,pull+snap)};
}

function blend(a,b,m){
  const out={};
  for(const key in zero)out[key]=a[key]+m*((b||zero)[key]-a[key]);
  return out;
}

// Ground displacement and both wrists are evaluated in the same road frame.
// The wheel's transient rotation is independent of accumulated walking spin.
export function combatPose(track,ready,pulse,ground,id){
  if(!track&&!ready)return null;
  const {rock,crouch,drive,brace,hurt,flare,twist,engaged}=track||zero;
  const size=id==='sisyphus'?1:id==='gpt-dragon'?.87:id==='deepseek-whale'?.76:.85;
  const x=(rock>0?rock*size:rock)-3*ready*(1-engaged);
  const y=x&&ground?Math.max(-2,Math.min(2,
    ground(STONE.x+x,0,0).offset-ground(STONE.x,0,0).offset)):0;
  return {x,y,roll:x/STONE.radius*180/Math.PI,crouch,drive,brace,hurt,flare,twist,
    ready,breath:ready*Math.sin(pulse*TAU)};
}
const TAU=Math.PI*2;
export function createCombatMotion(){
  let action=null,side=1,start=0,duel=false,balance=0,from=0,to=0,plant=0;
  function reset(){
    action=null;duel=false;balance=0;from=to=0;side=1;
  }
  function sample(now){
    if(!action)return null;
    const ms=now-action.time;
    const frame=sampleCombat(action.kind,ms,action.critical,action.side);
    if(!frame){action=null;return null;}
    return action.prior&&ms<76?blend(action.prior,frame,ease(ms/76)):frame;
  }
  function strike(kind,critical,now){
    if(!valid(kind))return;
    // Repeated taps cannot keep the actor stuck in anticipation. A parry
    // preempts a regular strike, even when both land on the same frame.
    const prior=sample(now);
    if(prior&&priority[kind]<=priority[action.kind]&&
      now-action.time<(action.kind==='parry'?320:action.kind==='injury'?190:210))return;
    action={kind,critical,time:now,side,prior};
    side=-side;
  }
  function frame(now,phase,fighting,ground,id){
    if(duel!==fighting){
      duel=fighting;start=now;from=balance;to=duel?1:0;
      if(duel){
        const contact=id==='sisyphus'?.018:0;
        plant=Math.round((phase-contact)*2)/2+contact;
      }
    }
    balance=from+(to-from)*ease((now-start)/220);
    const combat=combatPose(sample(now),balance,now/1740,ground,id);
    // Both cycles have two short double-support windows. Hold the nearest
    // such pose while the duel is in progress instead of walking in place.
    const delta=(plant-phase)-Math.round(plant-phase);
    return {phase:balance?(phase+delta*balance+1)%1:phase,combat};
  }
  return {reset,strike,frame,get active(){return !!action||!!balance||duel;}};
}
