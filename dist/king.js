import {actor} from './actors.js';
import {STONE} from './push-motion.js';

// Keep the film's two points of contact in the same local coordinates as
// the terrain. The SVG parent owns the camera, tilt and fall transforms.
const height=STONE.radius/.525;
const base=STONE.x-1.05*height, unit=height/1000;
const resolution=3, left=-133, top=-105, width=152, depth=120;
const faces=new Map();
export function filmPortrait(kind){
  if(!faces.has(kind)){
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=312;
    const high=kind==='zeus'||kind==='hermes';
    actor(canvas.getContext('2d'),kind,141,high?530:563,high?472:544,1.7,{pose:'idle',crown:true});
    faces.set(kind,canvas.toDataURL());
  }
  return faces.get(kind);
}
export function kingPortrait(){
  return '<img class="wardrobe-portrait" alt="" src="'+filmPortrait('king')+'">';
}

function paint(canvas,sample,tilt){
  if(!sample||canvas.lastPaint===sample&&canvas.tilt===tilt)return;
  canvas.lastPaint=sample;
  canvas.tilt=tilt;
  const ctx=canvas.getContext('2d');
  ctx.setTransform(resolution,0,0,resolution,-left*resolution,-top*resolution);
  ctx.clearRect(left,top,width,depth);
  const {time,anchor,opts}=sample;
  actor(ctx,'king',anchor,0,height,time,{...opts,headTilt:tilt});
}

// A clone of an SVG foreignObject has its own blank canvas. Replay the
// current sample there, with the companion's independent cursor tracking.
export function copyKing(source,target,tilt=0){
  if(source?.sample&&target)paint(target,source.sample,tilt);
}
export function createKingAnimator(person,fallback){
  if(typeof Path2D==='undefined'||typeof SVGForeignObjectElement==='undefined')return fallback;
  const layer=document.createElementNS(person.namespaceURI,'foreignObject');
  for(const [attr,val] of Object.entries({x:left,y:top,width,height:depth,'pointer-events':'none'}))layer.setAttribute(attr,val);
  const canvas=document.createElement('canvas');
  canvas.width=width*resolution;
  canvas.height=depth*resolution;
  canvas.id='film-king';
  canvas.style.cssText='display:block;width:100%;height:100%;background:transparent';
  if(!canvas.getContext('2d'))return fallback;
  const old=document.createElementNS(person.namespaceURI,'g');
  old.style.display='none';
  old.append(...person.childNodes);
  layer.append(canvas);
  person.append(old,layer);
  return (phase,press=0,ground,fall,combat)=>{
    const anchor=fall?.turned?fall.center:base;
    const opts={crown:false,phase,pose:'push',gear:person.costume,
      footOffset:ground?x=>ground(anchor+x*unit,0,0).offset/unit:null};
    if(combat)opts.combat={...combat,x:combat.x/unit,y:combat.y/unit};
    if(fall?.turned){
      opts.pose='kneel';opts.amount=fall.drop;
      opts.walkWeight=1-fall.drop;
    }else if(fall){
      opts.pose='fall';opts.amount=.46*fall.release;
    }
    const time=performance.now()/1000;
    canvas.sample={time,anchor,opts};
    paint(canvas,canvas.sample,-.055*press);
  };
}
