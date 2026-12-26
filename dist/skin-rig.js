import {SKIN_RIGS} from './skin-rig-config.js';
import {sampleSkinMotion} from './skin-motion.js';
import {characterById} from './appearance-data.js';

// Cut the shoulder free of the static painted sleeve. The source hand is
// rigid, so the fingers never shear as the elbow opens and closes.
function armArt(prefix,side,r,image){
  const style=r.arm,key=prefix+'-'+side;
  return `<g id="${key}-arm" fill="none" stroke="${style.ink}" stroke-linejoin="round" stroke-linecap="round" stroke-width="3.5" ${side==='back'?'style="filter:brightness(.82)"':''}>
    <path id="${key}-sleeve" fill="url(#${prefix}-fabric)"/>
    <path id="${key}-fold" stroke="${style.ink}" stroke-width="8" stroke-opacity=".19"/>
    <path id="${key}-trim" stroke="${style.accent}" stroke-width="4" stroke-opacity=".65"/>
    <g id="${key}-hand"><g clip-path="url(#${prefix}-palm-clip)">${image}</g></g>
    <g id="${key}-cuff">
      <path d="M-28-21Q-16-26 2-22Q10 0 3 22Q-15 27-29 23Q-24 0-28-21Z" fill="${style.cuff}"/>
      <path d="M-25 16Q-13 21 2 15L2 22Q-10 26-26 21Z" fill="${style.fabric[2]}" stroke="none" opacity=".4"/>
      <path d="M-23-19Q-18-1-24 21" stroke="${style.accent}" stroke-width="3"/>
      <circle cx="-10" cy="10" r="3" fill="${style.accent}" stroke-width="2"/>
    </g>
  </g>`;
}
function armNodes(root,key){
  return Object.fromEntries(['sleeve','fold','trim','cuff','hand'].map(id=>[id,root.querySelector('#'+key+'-'+id)]));
}
const norm=(a,b)=>{
  const d=Math.hypot(b[0]-a[0],b[1]-a[1])||1;
  return [(b[1]-a[1])/d,(a[0]-b[0])/d];
};
function drawSleeve(nodes,{shoulder:a,elbow:b,wrist:c,angle,contact,side},r){
  const u=norm(a,b),v=norm(b,c),w=norm([0,0],[u[0]+v[0],u[1]+v[1]]);
  const joint=[-w[1],w[0]],s=side==='back'?.8:1;
  const pt=(p,n,r,t=0)=>[(p[0]+s*(r*n[0]-t*n[1])).toFixed(2),(p[1]+s*(r*n[1]+t*n[0])).toFixed(2)].join(' ');
  const mid=[(b[0]+c[0])/2,(b[1]+c[1])/2];
  // One contour around both segments keeps the sleeve closed at full flexion.
  nodes.sleeve.setAttribute('d',`M${pt(a,u,24,-4)}
    C${pt(a,u,32,18)} ${pt(b,u,29,-28)} ${pt(b,joint,26)}
    Q${pt(mid,v,32)} ${pt(c,v,19)}
    L${pt(c,v,-19)}
    Q${pt(mid,v,-29)} ${pt(b,v,-29)}
    Q${pt(b,joint,-33)} ${pt(b,u,-29)}
    Q${pt(a,u,-32,16)} ${pt(a,u,-26,-4)}
    Q${pt(a,u,0,-25)} ${pt(a,u,24,-4)}Z`);
  nodes.fold.setAttribute('d',`M${pt(a,u,-17,7)} Q${pt(b,joint,-34)} ${pt(mid,v,-15)} M${pt(b,u,12,-2)} Q${pt(b,joint,3)} ${pt(b,v,-1,13)}`);
  nodes.trim.setAttribute('d',`M${pt(a,u,17,8)} Q${pt(a,u,23,22)} ${pt(b,u,19,-16)}`);
  nodes.cuff.setAttribute('transform',`translate(${c.join(' ')}) rotate(${Math.atan2(c[1]-b[1],c[0]-b[0])*180/Math.PI})`);
  nodes.hand.setAttribute('transform',`translate(${contact.join(' ')}) rotate(${angle}) translate(${-r.arm.palm[0]} ${-r.arm.palm[1]})`);
}

export function skinRigMarkup(id,prefix='skin'){
  const r=SKIN_RIGS[id];if(!r)return '';
  const x=r.contact[0]-r.hand[0]*r.scale,y=-r.groundY*r.scale;
  const paint=r.gait.style;
  const gradients=['back','front'].map(side=>`<linearGradient id="${prefix}-${side}-paint" x1="0%" y1="0%" x2="100%" y2="30%"><stop offset="0" stop-color="${side==='back'?paint.upperFar:paint.upper}"/><stop offset=".4" stop-color="${id==='gpt-dragon'?(side==='back'?'#b29bb6':'#cfb4cc'):(side==='back'?'#d6b1a4':'#f0cebc')}"/><stop offset="1" stop-color="${side==='back'?paint.upperFar:paint.upper}"/></linearGradient>`).join('');
  const source=r.legs[1],image=`<image href="${characterById(id).asset}" width="${r.width}" height="${r.height}"/>`;
  const leg=id=>`<g id="${prefix}-${id}-leg"><path id="${prefix}-${id}-upper" stroke-linejoin="round"/><path id="${prefix}-${id}-lower" stroke-linejoin="round"/><path id="${prefix}-${id}-shade" fill="none" stroke-linecap="round"/><g id="${prefix}-${id}-anklet" fill="${id==='front'?'#efe0e6':'#b7a7be'}" stroke="#63546c" stroke-width="3" stroke-linejoin="round"><path d="M-12-24Q0-27 12-24L12 23Q0 26-12 23Z"/><path d="M6-21 6 20" stroke="#c49f6e" fill="none"/></g><g id="${prefix}-${id}-foot"${id==='back'?' style="filter:brightness(.82)"':''}><g clip-path="url(#${prefix}-shoe-clip)">${image}</g></g></g>`;
  return `<svg id="${prefix}-viewport" x="${x}" y="${y}" width="${r.cellWidth*r.scale}" height="${r.cellHeight*r.scale}" viewBox="0 0 ${r.cellWidth} ${r.cellHeight}" overflow="visible"><defs>${gradients}<linearGradient id="${prefix}-fabric" x1="40%" y1="0%" x2="60%" y2="100%">${r.arm.fabric.map((c,i)=>`<stop offset="${i/2}" stop-color="${c}"/>`).join('')}</linearGradient><clipPath id="${prefix}-palm-clip"><path d="${r.arm.palmPath}"/></clipPath><clipPath id="${prefix}-body-clip"><path d="${r.bodyPath}"/></clipPath><clipPath id="${prefix}-shoe-clip"><path d="${source.footPath}"/></clipPath></defs>${leg('back')}${leg('front')}${armArt(prefix,'back',r,image)}<g id="${prefix}-body"><g clip-path="url(#${prefix}-body-clip)">${image}</g></g>${armArt(prefix,'front',r,image)}</svg>`;
}
export function boneMatrix(a,b,c,d){
  const sx=b[0]-a[0],sy=b[1]-a[1],length=Math.hypot(sx,sy),tx=d[0]-c[0],ty=d[1]-c[1],target=Math.hypot(tx,ty);
  if(length<1e-6||target<1e-6)return[1,0,0,1,c[0]-a[0],c[1]-a[1]];
  const ux=sx/length,uy=sy/length,vx=tx/target,vy=ty/target,k=target/length,m=[k*vx*ux+vy*uy,k*vy*ux-vx*uy,k*vx*uy-vy*ux,k*vy*uy+vx*ux];
  return[...m,c[0]-m[0]*a[0]-m[2]*a[1],c[1]-m[1]*a[0]-m[3]*a[1]];
}
// Two tapered capsules overlap at the knee. Rounded joints avoid texture seams.
function segment(a,b,wa,wb){
  const len=Math.hypot(b[0]-a[0],b[1]-a[1]),nx=-(b[1]-a[1])/len,ny=(b[0]-a[0])/len;
  const pt=(p,w)=>`${(p[0]+nx*w).toFixed(2)} ${(p[1]+ny*w).toFixed(2)}`;
  return `M${pt(a,wa)} L${pt(b,wb)} Q${(b[0]+(b[0]-a[0])/len*wb).toFixed(2)} ${(b[1]+(b[1]-a[1])/len*wb).toFixed(2)} ${pt(b,-wb)} L${pt(a,-wa)} Q${(a[0]-(b[0]-a[0])/len*wa).toFixed(2)} ${(a[1]-(b[1]-a[1])/len*wa).toFixed(2)} ${pt(a,wa)}Z`;
}
function legContour(a,b,c,wa,wb,wc){
  const la=Math.hypot(b[0]-a[0],b[1]-a[1]),lb=Math.hypot(c[0]-b[0],c[1]-b[1]);
  const na=[-(b[1]-a[1])/la,(b[0]-a[0])/la],nb=[-(c[1]-b[1])/lb,(c[0]-b[0])/lb],joint=[na[0]+nb[0],na[1]+nb[1]],jl=Math.hypot(...joint);joint[0]/=jl;joint[1]/=jl;
  const p=(v,n,w)=>`${(v[0]+n[0]*w).toFixed(2)} ${(v[1]+n[1]*w).toFixed(2)}`;
  const mid=[(a[0]+b[0])/2,(a[1]+b[1])/2];
  return `M${p(a,na,wa)} Q${p(mid,na,wa)} ${p(b,joint,wb)} L${p(c,nb,wc)} Q${c.join(' ')} ${p(c,nb,-wc)} L${p(b,joint,-wb)} Q${p(mid,na,-wa)} ${p(a,na,-wa)}Z`;
}
export function createSkinAnimator(root,id,prefix='skin'){
  const r=SKIN_RIGS[id];if(!r)return()=>{};
  const body=root.querySelector('#'+prefix+'-body');
  const arms=['back','front'].map(side=>armNodes(root,prefix+'-'+side));
  const pieces=r.legs.map(l=>({leg:l,group:root.querySelector('#'+prefix+'-'+l.id+'-leg'),upper:root.querySelector('#'+prefix+'-'+l.id+'-upper'),lower:root.querySelector('#'+prefix+'-'+l.id+'-lower'),shade:root.querySelector('#'+prefix+'-'+l.id+'-shade'),anklet:root.querySelector('#'+prefix+'-'+l.id+'-anklet'),foot:root.querySelector('#'+prefix+'-'+l.id+'-foot')}));
  const style=r.gait.style,dragon=id==='gpt-dragon';
  for(const [i,piece] of pieces.entries()){
    piece.upper.setAttribute('fill',`url(#${prefix}-${piece.leg.id}-paint)`);
    piece.upper.setAttribute('stroke',style.outline);
    piece.upper.setAttribute('stroke-width','3.6');
    piece.lower.setAttribute('fill',dragon?'none':i===0?style.lowerFar:style.lower);
    piece.lower.setAttribute('stroke','none');
    piece.shade.setAttribute('stroke',style.shade);
    piece.shade.setAttribute('stroke-width','8');
    piece.shade.setAttribute('stroke-linejoin','round');
    piece.shade.setAttribute('opacity',i===0?'.38':'.24');
    if(!dragon)piece.anklet.remove();
  }
  return (phase,extra=0,ground=null,fall=null,combat=null)=>{
    const pose=sampleSkinMotion(phase,r,{extra,ground,fall,combat});
    body.setAttribute('transform',`translate(${pose.shift.join(' ')}) rotate(${pose.pitch} ${pose.pivot.join(' ')})`);
    pose.arms.forEach((arm,i)=>drawSleeve(arms[i],arm,r));
    for(let i=0;i<pieces.length;i++){
      const source=pieces[i],t=pose.legs[i];
      source.upper.setAttribute('d',legContour(t.hip,t.knee,t.ankle,style.thigh,style.knee,style.ankle));
      if(dragon){
        // The boot band follows the shin above the ankle, not the swinging shoe.
        const dx=t.knee[0]-t.ankle[0],dy=t.knee[1]-t.ankle[1];
        source.anklet.setAttribute('transform',`translate(${t.ankle[0]+dx*.38} ${t.ankle[1]+dy*.38}) rotate(${Math.atan2(dy,dx)*180/Math.PI})`);
      }else source.lower.setAttribute('d',segment(t.knee,t.ankle,style.knee-2,style.ankle-2));
      source.shade.setAttribute('d',`M${t.hip[0]-7} ${t.hip[1]} L${t.knee[0]-7} ${t.knee[1]} L${t.ankle[0]-6} ${t.ankle[1]}`);
      const foot=source.leg.footSource;
      source.foot.setAttribute('transform',`translate(${(t.ankle[0]-foot.ankle[0]).toFixed(4)} ${(t.ankle[1]-foot.ankle[1]).toFixed(4)}) rotate(${(t.tilt??0).toFixed(4)} ${foot.ankle.join(" ")})`);
      source.foot.dataset.planted=String(t.planted);
    }
    root.dataset.phase=phase.toFixed(5);
  };
}
