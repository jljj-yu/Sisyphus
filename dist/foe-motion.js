import {sampleRoadAt} from './terrain.js';

// Only the drawing reads this sequence. Resuming a save or resizing the
// window must never reroll an opponent, loot, or a dodge window.
const bound=(v,min,max)=>Math.max(min,Math.min(max,v));
const fract=x=>x-Math.floor(x);
export function approachPlan(seed,level,index,route=0){
  let h=(seed^Math.imul(level+71,0x397a125b)^Math.imul(route+31,0x19423d65))>>>0;
  h=Math.imul(h^(h>>>15),0x45d9f3b);
  const u=((h^(h>>>16))>>>0)/4294967296;
  // A low-discrepancy stride separates neighbours even on the first hill.
  return {
    lane:fract(u+index*.61803398875),
    rise:fract(u*13.173+index*.41421356237),
    tempo:fract(u*7.31+index*.718281828),
    lead:.057+.027*fract(u*5.17+index*.381966)
  };
}
export function trialFoePlacement({width,height,diameter,x,top,theme,plan,kind,tier,approach=1}){
  const scale=width/1000;
  const portrait=width<670,short=height<480;
  const god=tier==='god',winged=kind==='ember'||kind==='star';
  const target=diameter*(tier==='boss'?1.47:tier==='mini'?1.21:.97);
  const heroX=x*scale,heroY=(sampleRoadAt(x,theme).y-top)*scale;
  // Keep the nearest landing outside the entire boulder silhouette. Reserve
  // more room at the far side for the nimbus and the larger boss sprites.
  const minGap=god?diameter*1.68:diameter*.97+target*.53;
  const near=Math.max(heroX+minGap,width*(god?.61:portrait?.59:.50));
  const far=Math.max(near,Math.min(width-(god?Math.min(width*.18,height*.21):target*.64+9),heroX+height*(god?.69:.86)));
  const t=bound(approach,0,1);
  const arriving=1-t*t*(3-2*t);
  const landing=near+(far-near)*plan.lane;
  const px=landing+arriving*Math.min(target*1.75,width-landing+target*.45);
  const road=sampleRoadAt(px/scale,theme);
  const foot=(road.y-top)*scale;
  const limit=short?44:portrait?101:69;
  const size=god?Math.min(width*.31,height*.34,Math.max(50,(foot-42)*.75),360):
    Math.max(40,Math.min(target,foot-limit));
  // Flying creatures can perch above the trail or dive down to its edge.
  const up=winged?Math.max(0,Math.min(size*(.08+plan.rise*.47+arriving*.33),foot-limit-size-(portrait?60:0))):0;
  const ground=foot-up,above=ground-size*.93-7;
  const side=above<(short?137:portrait?198:180);
  const margin=width<=680?80:91;
  const gap=size*.61+margin;
  const safeLeft=Math.max(margin,width*(short?.28:portrait?.27:.30));
  const left=bound(px-gap,safeLeft,width-margin);
  const right=px+gap;
  const useRight=right<width-margin && left<Math.max(heroX+diameter*.45,width*.44+margin);
  const labelX=side?(useRight?right:left):bound(px,margin,width-margin);
  const labelY=side?Math.min(heroY-.62*diameter,Math.max(short?136:portrait?195:175,ground-size*.15)):above;
  return {px,foot:ground,size,pitch:god||winged?0:road.angle,slope:road.slope,labelX,labelY};
}

// A free-running render animation is only used for quick action accents.
// Gait, terrain, approach and the attack clock all follow the game itself.
const poses={
  moss:{part:'.crag-gauntlet,.trial-gauntlet',swing:'translate(-23px,-8px) rotate(-28deg)',drive:'translate(-10%,0) rotate(-8deg)'},
  frost:{part:'.crag-brow,.trial-breath',swing:'translate(-6px,2px) rotate(-24deg)',drive:'translate(-18%,0) rotate(-5deg)'},
  ember:{part:'.crag-wing,.trial-wing',swing:'rotate(47deg)',drive:'translate(-21%,6%) rotate(-12deg)'},
  star:{part:'.crag-tail,.trial-tail',swing:'rotate(53deg)',drive:'translate(-14%,-5%) rotate(11deg)'}
};
function play(el,frames,duration,delay,hold=false){
  el?.animate?.(frames,{duration,delay,easing:'ease-out',fill:hold?'forwards':'none'});
}
export function foeBeat(host,kind,beat,delay=0){
  const pose=poses[kind];
  if(!pose||!host)return;
  const part=host.querySelector(pose.part);
  const body=host.querySelector('.trial-body,.crag-pose');
  const arm=beat==='attack'||beat==='parry';
  const heavy=beat==='parry'||beat==='heavy'||beat==='defeat';
  if(arm){
    play(part,[{}, {transform:pose.swing,offset:.28},{}],390,0);
    play(body,[{}, {transform:pose.drive,offset:.24},{}],400,0);
    play(host.querySelector('.trial-swing'),[
      {opacity:0,transform:'translate(9px,-8px) scale(.58)'},
      {opacity:1,transform:'none',offset:.27},
      {opacity:0,transform:'translate(-8px,6px) scale(1.26)'}
    ],218,16);
  }
  if(beat==='attack')return;
  // Counterblows break a wind-up, then carry the centre of mass backwards.
  const recoil=heavy?'translate(15%,-8%) rotate(13deg)':'translate(6%,-2%) rotate(6deg)';
  play(part,[{}, {transform:'rotate(17deg)',offset:.24},{}],heavy?370:220,delay);
  play(body,[{}, {transform:recoil,filter:'brightness(1.75) saturate(.68)',offset:.26},
    beat==='defeat'?{opacity:0,transform:'translate(25%,6%) rotate(25deg) scale(.54)'}:{}],beat==='defeat'?152:heavy?350:220,delay,beat==='defeat');
}
