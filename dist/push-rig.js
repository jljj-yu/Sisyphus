import {samplePusher} from './push-motion.js';
// Shared contour grammar: broad upper limb, articulated joint, narrow extremity.
// It keeps anatomical volume while the same fixed-length skeleton changes pose.
function limbContour(ax,ay,bx,by,cx,cy,upper,joint,end) {
  const l1=Math.hypot(bx-ax,by-ay),l2=Math.hypot(cx-bx,cy-by);
  const n1=[(by-ay)/l1,-(bx-ax)/l1],n2=[(cy-by)/l2,-(cx-bx)/l2];
  const nj=[(n1[0]+n2[0])/2,(n1[1]+n2[1])/2],nl=Math.hypot(...nj)||1;
  nj[0]/=nl;nj[1]/=nl;
  const point=(x,y,n,w)=>`${(x+n[0]*w).toFixed(2)} ${(y+n[1]*w).toFixed(2)}`;
  return `M${point(ax,ay,n1,upper)} Q${point((ax+bx)/2,(ay+by)/2,n1,upper)} ${point(bx,by,nj,joint)} L${point(cx,cy,n2,end)} Q${cx} ${cy} ${point(cx,cy,n2,-end)} L${point(bx,by,nj,-joint)} Q${point((ax+bx)/2,(ay+by)/2,n1,-upper*.8)} ${point(ax,ay,n1,-upper)}Z`;
}

// Give the far arm an occluded shoulder and each palm its own tangent axis.
// The original silhouette stays in the wardrobe; the game animates this rig.
export function createHumanAnimator(person){
  const el=id=>person.querySelector('#rig-'+id);
  const torso=el('torso');
  // The old palm crease was a single stroke spanning both static hands.
  const crease=el('front-hand').nextElementSibling;
  if(crease?.matches('path:not([id])'))crease.remove();
  const limbs={};
  for(const side of ['back','front']){
    const nodes={};
    for(const part of ['leg','leg-shade','foot','arm','arm-shade','hand']){
      nodes[part]=el(side+'-'+part);
    }
    // Positive X points into the contact patch; Y follows the rock's tangent.
    nodes.hand.setAttribute('d','M-4 .2Q-3.5-2-3.1-4.4L-2.2-5.4Q-.6-5.7.3-4L.6.9.1 3.8Q-2.1 4.9-3.9 3.3Z');
    const fingers=document.createElementNS(person.namespaceURI,'path');
    fingers.id='rig-'+side+'-fingers';
    fingers.setAttribute('fill','none');fingers.setAttribute('stroke','#74543d');
    fingers.setAttribute('stroke-width','.57');
    fingers.setAttribute('d','M-2.7-3.5-.6-3.7m-2.1 1.8 2.1-.2M-3.1 1.6l1.7-.9');
    nodes.hand.after(fingers);nodes.fingers=fingers;
    if(side==='back')torso.before(nodes.arm,nodes['arm-shade'],nodes.hand,fingers);
    limbs[side]=nodes;
  }
  return (phase,extra=0,ground=null,fall=null,combat=null)=>{
    const pose=samplePusher(phase,extra,ground,fall,combat);
    torso.setAttribute('transform',`translate(${pose.dx} ${pose.dy-6}) rotate(${pose.lean} ${pose.pivot.join(' ')})`);
    for(const {id,hip,knee,ankle,planted,tilt} of pose.legs){
      const n=limbs[id],front=id==='front';
      n.leg.setAttribute('d',limbContour(...hip,...knee,...ankle,front?5.4:4.7,3.4,2));
      n['leg-shade'].setAttribute('d',`M${hip[0]-1} ${hip[1]+1} L${knee[0]} ${knee[1]+1.2} L${ankle[0]-.6} ${ankle[1]-1}`);
      n.foot.setAttribute('d',`M${ankle[0]-3} ${ankle[1]+.6} l8.5 .3 3 -1`);
      n.foot.setAttribute('transform',`rotate(${tilt} ${ankle.join(' ')})`);
      n.foot.dataset.planted=String(planted);
      const {shoulder,elbow,wrist,contact,angle}=pose[id];
      n.arm.setAttribute('d',limbContour(...shoulder,...elbow,...wrist,front?4.7:3.8,3.1,2));
      n['arm-shade'].setAttribute('d',`M${shoulder[0]} ${shoulder[1]+1} L${elbow[0]} ${elbow[1]+1} L${wrist[0]} ${wrist[1]+.8}`);
      const transform=`translate(${contact.join(' ')}) rotate(${angle})`;
      n.hand.setAttribute('transform',transform);
      n.fingers.setAttribute('transform',transform);
    }
  };
}
