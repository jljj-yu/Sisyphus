import {sampleRoadAt,supportPose} from './terrain.js';

// All distances are in the actor layer's 1000 x 650 cover-cropped coordinate space.
export function cameraPose(theme,progress,width,height){
  const scale=Math.max(width/1000,height/650),left=500-width/(2*scale);
  const narrow=width<=600,short=!narrow&&height<=560;
  const rigScale=narrow?Math.min(1.15,width/scale/268):1;
  let startX=narrow?left+126*rigScale:Math.max(250,left+126);
  const endX=narrow?1000-left-78*rigScale:Math.min(820,1000-left-78);
  const bottom=325+(height/2-(short?59:0))/scale-50*rigScale;
  if(sampleRoadAt(startX,theme).y>bottom){
    let low=startX,high=Math.max(startX,endX-115);
    for(let i=0;i<15;i++){
      const mid=(low+high)/2;
      if(sampleRoadAt(mid,theme).y>bottom)low=mid;else high=mid;
    }
    startX=high;
  }
  const x=startX+Math.max(0,Math.min(1,progress||0))*(endX-startX);
  return {...supportPose(x,theme,rigScale),startX,endX,rigScale};
}
