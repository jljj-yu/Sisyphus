/** Shared, deterministic road geometry. Pure drawing coordinates; no game balance. */
const TAU=Math.PI*2;
const clamp=(value,min,max)=>Math.max(min,Math.min(max,Number.isFinite(value)?value:min));
const rounded=value=>Number(value.toFixed(2));
const hash=text=>[...String(text)].reduce((n,c)=>(n*31+c.codePointAt(0))>>>0,17);

function config(theme,space){
  const seed=hash(theme),pet=space==='pet',painted=['hill','taishan'].includes(theme);
  return {pet,width:pet?400:1000,start:pet?20:-20,end:pet?380:1020,
    base:pet?198:painted?611:601,slope:pet?.30:painted?.344:.325,
    amplitude:pet?5.5:9,phase:(seed%10)/10*TAU,period:pet?610:1120,fold:pet?0:6+(seed%5)*.3};
}

export function sampleRoadAt(x,theme='hill',space='main'){
  const c=config(theme,space),position=Number.isFinite(x)?x:0;
  const phase=position/c.period*TAU+c.phase;
  // Longer folds carry the mass. The shorter ones vary the pitch along the climb.
  const u=position*TAU/375-c.phase*.5,v=position*TAU/225+c.phase;
  const wave=c.fold*(Math.sin(u)+.23*Math.sin(v))+c.amplitude*(Math.sin(phase)+.18*Math.sin(phase*2+.7));
  const derivative=-c.slope+c.fold*TAU*(Math.cos(u)/375+.23*Math.cos(v)/225)+c.amplitude*TAU/c.period*(Math.cos(phase)+.36*Math.cos(phase*2+.7));
  return {x:position,y:c.base-c.slope*position+wave,slope:derivative,angle:Math.atan(derivative)*180/Math.PI};
}

/** The complete figure remains within the authored viewBox at both endpoints. */
export function sampleRoad(progress,theme='hill',space='main'){
  const p=clamp(progress,0,1),start=space==='pet'?165:250,end=space==='pet'?292:820;
  return sampleRoadAt(start+(end-start)*p,theme,space);
}

const pointsPath=(points,first='M')=>points.map((p,i)=>`${i?'L':first}${rounded(p.x)} ${rounded(p.y)}`).join(' ');
export function roadSVGPath(theme='hill',space='main'){
  const c=config(theme,space),step=c.pet?8:16,points=[];
  for(let x=c.start;x<=c.end;x+=step)points.push(sampleRoadAt(x,theme,space));
  if(points.at(-1).x<c.end)points.push(sampleRoadAt(c.end,theme,space));
  const surface=pointsPath(points),depth=c.pet?18:16;
  const underside=[...points].reverse().map((p,i)=>({x:p.x,y:p.y+depth+(c.pet?Math.sin(i*.61)*3:0)}));
  const body=surface+' '+pointsPath(underside,'L')+' Z';
  const strata=[.32,.72].map((ratio,line)=>pointsPath(points.map((p,i)=>({x:p.x,y:p.y+depth*ratio+Math.sin(i*.49+line)*1.1})))).join(' ');
  const cracks=points.filter((_,i)=>i%6===2).map((p,i)=>`M${rounded(p.x)} ${rounded(p.y+3)}l${i%2?4:-5} 7 ${i%2?-6:3} 7`).join(' ');
  return {surface,body,strata,cracks};
}

export function roadPalette(theme='hill'){
  if(['mars','asteroid'].includes(theme))return {earth:'#aa7357',edge:'#704e42',light:'#e3b78a',shade:'#563d332d',chapter:'异星尘土'};
  if(['snow','everest','alpine','denali','fuji'].includes(theme))return {earth:'#a7b4ad',edge:'#647773',light:'#e9eee0',shade:'#334c482d',chapter:'雪线之上'};
  if(['cosmos','universe-spine'].includes(theme))return {earth:'#647b88',edge:'#354e60',light:'#ced4bb',shade:'#23384936',chapter:'星河山路'};
  if(['library','endless-library','memory-archive'].includes(theme))return {earth:'#bca47d',edge:'#7a6851',light:'#f1dfb7',shade:'#5b46362d',chapter:'书页与记忆'};
  if(['city','babel'].includes(theme))return {earth:'#9b9684',edge:'#5e655e',light:'#ded2af',shade:'#38423930',chapter:'层叠的高塔'};
  if(['taishan','huangshan','huashan','emei','puncak','savanna'].includes(theme))return {earth:'#a89d73',edge:'#6f7656',light:'#e0d3a4',shade:'#3e4f352b',chapter:'草木与山石'};
  return {earth:'#b48d5b',edge:'#7e684d',light:'#ead1a3',shade:'#534c3e26',chapter:'山路初行'};
}


// Derive the pose from the two ground contacts. A tangent at the pelvis leaves
// a visible gap under the rear foot on convex sections and buries it on dips.
export function supportPose(x,theme,scale=1,space='main'){
  let angle=Math.atan(sampleRoadAt(x,theme,space).slope),y;
  for(let i=0;i<4;i++){
    const step=Math.cos(angle)*scale;
    const rear=sampleRoadAt(x-70*step,theme,space).y;
    const front=sampleRoadAt(x+26*step,theme,space).y;
    angle=Math.atan2(front-rear,96*step);
    y=front-26*scale*Math.sin(angle);
  }
  return {x,y,angle:angle*180/Math.PI};
}

