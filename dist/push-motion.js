import {sampleRoadAt} from './terrain.js';
// All lengths in road-space. Neither the viewport nor the hill angle can
// change the palm constraint. The near hand works lower on the stone.
const DEG=Math.PI/180;
const TAU=2*Math.PI;
export const STONE={x:26,y:-43,radius:43};

export function turnPoint([x,y],[ox,oy],degrees){
  const a=degrees*DEG,c=Math.cos(a),s=Math.sin(a);
  return [ox+(x-ox)*c-(y-oy)*s,oy+(x-ox)*s+(y-oy)*c];
}

export function joint(a,b,upper,lower,direction=1){
  const dx=b[0]-a[0],dy=b[1]-a[1],d=Math.hypot(dx,dy)||1e-6;
  const reach=(upper*upper-lower*lower+d*d)/(2*d);
  const h=direction*Math.sqrt(Math.max(0,upper*upper-reach*reach));
  return [a[0]+(dx*reach-dy*h)/d,a[1]+(dy*reach+dx*h)/d];
}

export function pressure(phase,extra=0){
  const step=phase*TAU*2;
  // Settle into both feet, compress the elbows, then extend the legs.
  // The alternating grip is slower than the two weight shifts per stride.
  const transfer=Math.sin(step+.32),bend=.5-.5*Math.cos(step+.46);
  const drive=transfer+.55*extra;
  const grip=Math.sin(TAU*phase-.54);
  return {transfer,bend,drive,grip,
    front:8+3*grip+2.2*Math.sin(step-1.18)+extra*1.4,
    back:28-2.8*grip+2.7*Math.sin(step-.83)+extra*1.8};
}

export function gripPoint(degrees,combat){
  const a=degrees*DEG;
  return [STONE.x+(combat?.x||0)-STONE.radius*Math.cos(a),STONE.y+(combat?.y||0)-STONE.radius*Math.sin(a)];
}

// Return the terrain in the same local frame as the limbs. The road bends
// between the global support points, so a heel can land above or below that
// chord. Two Newton iterations intersect the local normal with the real slope.
export function soleProfile(theme,{x,y,angle,rigScale},space='main'){
  const a=angle*DEG,c=Math.cos(a),s=Math.sin(a);
  return (ankleX,soleX,soleY)=>{
    let h=0,tangent=0,lateral=ankleX+soleX;
    for(let i=0;i<2;i++){
      const road=sampleRoadAt(x+rigScale*(lateral*c-h*s),theme,space);
      h+=(road.y-y-rigScale*(lateral*s+h*c))/(rigScale*(c+road.slope*s));
      tangent=road.angle*DEG-a;
      lateral=ankleX+soleX*Math.cos(tangent)-soleY*Math.sin(tangent);
    }
    return {angle:tangent/DEG,offset:h-soleX*Math.sin(tangent)+soleY*(1-Math.cos(tangent))};
  };
}

// Avoid overextension on an unusually deep dip at the end of the stride.
export function ankleOffset(hip,ankle,reach,dy){
  const limit=Math.sqrt(Math.max(0,(reach-.05)**2-(ankle[0]-hip[0])**2));
  return Math.min(dy,limit-(ankle[1]-hip[1]));
}

// The wrist pivots with the tangent at the point of contact. The elbow is
// then the intersection of two circles, never an independently moving offset.
// The recoil, reaching arm and weary drop share the same two-bone chain.
// Solve the fingertips from the wrist once the hands release the stone.
function freeArm(shoulder,far,upper,lower,fall,wrist,contact,angle){
  const {release:t,surprise,turned,reach,drop,swing}=fall;
  const bearing=turned
    ?(far?45+38*reach-24*swing:30-35*reach+12*swing)+(far?35:44)*drop
    :(far?-40-35*surprise:3-31*surprise);
  const length=(upper+lower)*(.79+.18*reach+.17*drop);
  const initial=Math.atan2(wrist[1]-shoulder[1],wrist[0]-shoulder[0]);
  const theta=initial*(1-t)+bearing*DEG*t;
  // In recoil the torso can outrun a hand that is still leaving the stone.
  const radius=Math.min(upper+lower-.01,(1-t)*Math.hypot(wrist[1]-shoulder[1],wrist[0]-shoulder[0])+t*length);
  const end=[shoulder[0]+Math.cos(theta)*radius,shoulder[1]+Math.sin(theta)*radius];
  const turn=t*(bearing-angle-(turned?5:14));
  const tip=turnPoint(contact,wrist,turn).map((v,i)=>v+end[i]-wrist[i]);
  return {angle:angle+turn,contact:tip,wrist:end};
}

// A last fraction of travel comes from a roll of the socket underneath
// the clothing. Keep both the planted foot and the palm at their targets.
function rollSocket(root,tip,reach){
  const dx=tip[0]-root[0],dy=tip[1]-root[1],span=Math.hypot(dx,dy);
  if(span<=reach-.01)return;
  const excess=1-(reach-.01)/span;
  root[0]+=dx*excess;root[1]+=dy*excess;
}
function humanArm(shoulder,angle,upper,lower,far,fall,combat){
  let contact=gripPoint(angle,combat);
  let wrist=turnPoint([contact[0]-2.7,contact[1]+1.4],contact,angle);
  if(fall)({contact,wrist,angle}=freeArm(shoulder,far,upper,lower,fall,wrist,contact,angle));
  if(combat)rollSocket(shoulder,wrist,upper+lower);
  const elbow=joint(shoulder,wrist,upper,lower,1);
  return {shoulder,elbow,wrist,contact,angle,upper,lower};
}

export function samplePusher(phase,extra=0,ground=null,fall=null,combat=null){
  const effort=pressure(phase,extra);
  const pivot=[-71,-31];
  let lean=2.15*effort.drive-.78*effort.bend;
  let dx=.94*effort.transfer+.33*extra;
  let dy=1.62*effort.bend-.34*extra;
  if(combat){
    dx+=combat.x-1.45*combat.drive+2.8*combat.crouch+3*combat.brace+2*combat.hurt;
    dy+=5.8*combat.crouch+3.4*combat.drive+4*combat.brace+2*combat.hurt;
    lean+=6.1*combat.drive-4.6*combat.hurt;
  }
  if(fall){
    const goal=fall.turned?-56+20*fall.reach+30*fall.drop:-40-9*fall.surprise;
    lean+=(goal-lean)*fall.release;
    dy+=6.4*fall.drop+2*fall.surprise+4*fall.hop;
  }
  const attached=point=>{
    const q=turnPoint(point,pivot,lean);
    return [q[0]+dx,q[1]+dy-6];
  };
  const front=humanArm(attached([-43,-53]),effort.front,14.5,15.9,false,fall,combat);
  const back=humanArm(attached([-43.5,-56]),effort.back,16.3,17,true,fall,combat);
  const legs=[[-68,'front'],[-74,'back']].map(([hipX,id],i)=>{
    // Match swing velocity to stance velocity at both ends of the step.
    const cycle=(phase+.035+i*.5)%1,planted=cycle<.7;
    const t=planted?cycle/.7:(cycle-.7)/.3;
    const swing=t*t*(3-2*t)-.3/.7*t*(2*t*t-3*t+1);
    const ankle=[planted?-51-42*t:-93+42*swing,planted?-2.65:-2.65-6*Math.sin(t*Math.PI)**2];
    const hip=attached([hipX,-31]);
    if(combat)rollSocket(hip,ankle,47);
    const sole=ground?.(ankle[0],2.5,2.65);
    if(sole)ankle[1]+=ankleOffset(hip,ankle,47,sole.offset);
    const knee=joint(hip,ankle,23,24,-1);
    return {id,planted,hip,knee,ankle,tilt:sole?.angle||0};
  });
  return {dx,dy,lean,pivot,front,back,legs};
}

// Rigid source parts, retained at their original aspect ratio. Every transform
// below is a rotation and translation. Only the connecting cloth is redrawn.
export function skinArms(r,load,attached,fall=null,combat=null){
  const toRoad=([x,y])=>[r.contact[0]+(x-r.hand[0])*r.scale,(y-r.groundY)*r.scale];
  const toSource=([x,y])=>[r.hand[0]+(x-r.contact[0])/r.scale,r.groundY+y/r.scale];
  return ['back','front'].map(side=>{
    const spec=r.arm,far=side==='back';
    const shoulder=toRoad(attached(far?spec.farShoulder:spec.shoulder));
    let angle=load[side]-spec.palmTilt,contact=gripPoint(load[side],combat);
    let wrist=turnPoint([
      contact[0]+(spec.wrist[0]-spec.palm[0])*r.scale,
      contact[1]+(spec.wrist[1]-spec.palm[1])*r.scale
    ],contact,angle);
    const [upper,lower]=far?spec.farLengths:spec.lengths;
    if(fall)({contact,wrist,angle}=freeArm(shoulder,far,upper,lower,fall,wrist,contact,angle));
    if(combat)rollSocket(shoulder,wrist,upper+lower);
    const elbow=joint(shoulder,wrist,upper,lower);
    return {side,angle,contact:toSource(contact),wrist:toSource(wrist),elbow:toSource(elbow),
      shoulder:toSource(shoulder),upper,lower};
  });
}
