// The quiet paper frame and floating cliff remain fixed. The valley pans
// through the aperture while the sunlit tread moves under the live rig.
import {createTravelClock,roadProjection,unroll,project} from './travel.js';
import {createMist} from './atmosphere.js';
import {sampleRoadAt,roadPalette} from './terrain.js';
import {getSceneTheme} from './scene-theme.js';
import {sceneArtwork} from './scenery.js';

const blend=(a,b,t)=>'#'+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-t)+parseInt(b.slice(i,i+2),16)*t).toString(16).padStart(2,'0')).join('');
const crest=(x,theme)=>74+sampleRoadAt(x,theme,'pet').y;
const sky='M16 271C10 190-8 75 53 35C115-5 295-3 353 39Q397 72 387 172L376 252Z';
const crag=[[0,4],[6,19],[14,21],[17,30],[28,32],[39,41],[51,40],[62,50],[87,50],
  [99,54],[110,53],[117,56],[130,54],[166,59],[191,56],[213,61],[223,57],[244,60],[265,56],
  [272,54],[275,55],[309,52],[317,48],[335,48],[351,40],[365,39],[367,31],[375,23],
  [383,21],[382,12],[389,7],[388,-9],[397,-34],[391,-52],[399,-64],[397,-78],[390,-79],[399,-102],[393,-111]];
const join=(points)=>'M'+points.map(([x,y])=>x+' '+y).join('L')+'Z';

export function createPetScene(canvas){
  const ctx=canvas.getContext('2d');
  const fringe=document.createElement('canvas');
  fringe.width=canvas.width;fringe.height=canvas.height;
  const aperture=new Path2D(sky);
  const edgePath=new Path2D(join([[1,0],[399,0],...crag.map(([x,y])=>[x,266+y]).reverse()]));
  let current,sequence=0,back,band,marks,clock,mist,state;
  function prepareBack(image){
    // Keep the painted road of the original two scenes under the floating lip.
    // A small cached panorama avoids resampling the full painting at pet FPS.
    const k=Math.max(480/image.naturalWidth,360/image.naturalHeight);
    back=document.createElement('canvas');
    back.width=Math.ceil(image.naturalWidth*k*2);
    back.height=Math.ceil(image.naturalHeight*k*2);
    back.getContext('2d').drawImage(image,0,0,back.width,back.height);
    composite();
  }
  function composite(){
    if(!ctx||!state)return;
    ctx.setTransform(canvas.width/400,0,0,canvas.height/332,0,0);
    ctx.clearRect(0,0,400,332);
    ctx.save();ctx.clip(aperture);
    ctx.fillStyle=getSceneTheme(current).chrome;ctx.fillRect(0,0,400,332);
    if(back){
      const w=back.width/2,h=back.height/2,pan=.5-state.pan;
      const y=current==='hill'||current==='taishan'?170:152;
      ctx.drawImage(back,200-w/2+pan*76,y-h/2-pan*24,w,h);
    }
    mist(ctx,state.time,400,246,state.offset,true);
    ctx.restore();
    ctx.drawImage(fringe,0,0,400,332);
    ctx.save();ctx.clip(aperture);
    // A second clip follows the jagged base of the cliff. It prevents any
    // stray paint outside the pet's transparent outline at small heights.
    ctx.clip(edgePath);
    project(ctx,marks,band,state.offset);
    ctx.restore();
  }
  function draw(theme){
    if(current===theme)return;
    current=theme;back=null;
    const token=++sequence;
    clock=createTravelClock('pet');
    marks=roadProjection(theme,true);
    mist=createMist(theme);
    state={time:0,pan:0,offset:0};
    paint(fringe,theme);
    band=unroll(fringe,marks,{start:80,length:240,fade:24,sky:16,depth:29,ratio:2.5});
    const edge=band.strip.getContext('2d');
    const mask=edge.createLinearGradient(0,0,0,band.strip.height);
    mask.addColorStop(0,'#0000');mask.addColorStop(.28,'#000');
    mask.addColorStop(.58,'#000');mask.addColorStop(1,'#0000');
    edge.globalCompositeOperation='destination-in';edge.fillStyle=mask;
    edge.fillRect(0,0,band.strip.width,band.strip.height);
    const url=new URL(sceneArtwork(theme),location.href).href;
    const main=document.querySelector('.landscape');
    if(main?.src===url&&main.complete&&main.naturalWidth){
      prepareBack(main);return;
    }
    composite();
    const image=new Image();
    image.onload=()=>{if(token===sequence)prepareBack(image);};
    image.src=url;
  }
  draw.frame=(now,s)=>{
    if(!clock)return;
    state=clock(now,s);
    if(state.changed)composite();
  };
  return draw;
}

function paint(canvas,theme){
  const ctx=canvas.getContext('2d');
  if(!ctx)return;
  ctx.setTransform(canvas.width/400,0,0,canvas.height/332,0,0);
  ctx.clearRect(0,0,400,332);
  ctx.lineJoin='round';ctx.lineCap='round';
  const scene=getSceneTheme(theme),rock=roadPalette(theme),family=scene.family;
  const cosmos=family==='celestial',snow=family==='snow',paper=family==='archive';
  const crystal=cosmos||theme==='mars'||theme==='asteroid',tower=theme==='city'||theme==='babel';
  const verdant=!(crystal||tower||paper);
  const shadow=blend(scene.chrome,'#0b121c',.55),umber=blend(scene.chrome,rock.earth,.41);
  const lip=blend(rock.light,scene.chromeInk,.55),glow=cosmos?'#e7bcef':snow?'#e2f5fc':'#ffdb92';
  const lightLeaf=theme==='hill'||theme==='savanna'?'#d79d42':snow?'#8caaac':'#8fa264';
  const fern=blend(scene.chrome,'#294d36',.6);
  let seed=97531;
  for(const letter of theme)seed=Math.imul(seed^letter.charCodeAt(0),0x01000193);
  function r(a=0,b=1){
    seed=(Math.imul(1664525,seed)+1013904223)>>>0;
    return a+(b-a)*seed/4294967296;
  }
  function shape(path,color,alpha=1,width=0){
    const p=path instanceof Path2D?path:new Path2D(typeof path==='string'?path:join(path));
    ctx.globalAlpha=alpha;
    if(width){ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke(p);}
    else {ctx.fillStyle=color;ctx.fill(p);}
    return p;
  }
  function dot(x,y,radius,color,opacity=1){
    ctx.globalAlpha=opacity;ctx.beginPath();ctx.arc(x,y,radius,0,Math.PI*2);
    ctx.fillStyle=color;ctx.fill();
  }
  function wash(top,bottom,...colors){
    const gradient=ctx.createLinearGradient(0,top,0,bottom);
    colors.forEach((color,i)=>gradient.addColorStop(i/(colors.length-1),color));
    return gradient;
  }
  function flare(x,y,size,color){
    const a=ctx.createRadialGradient(x,y,0,x,y,12*size);
    a.addColorStop(0,color+'aa');a.addColorStop(1,color+'00');
    dot(x,y,12*size,a,.72);
    ctx.save();ctx.translate(x,y);ctx.scale(size,size);
    shape('M-3 0Q0 .1 0-5Q0 .1 3 0Q0 0 0 5Q0 0-3 0',color);
    ctx.restore();
  }
  function pebble(x,y,w,h,alpha=1){
    ctx.save();ctx.translate(x,y);ctx.rotate(-.31);ctx.scale(w,h);
    shape([[-.64,.15],[-.31,-.3],[.34,-.1],[.47,.18]],shadow,alpha*.83);
    shape([[-.5,0],[-.3,-.79],[.09,-1],[.44,-.62],[.54,.05]],scene.chrome,alpha);
    shape([[-.5,0],[-.3,-.79],[.09,-1],[.12,-.52]],rock.earth,alpha);
    shape([[.12,-.52],[.09,-1],[.44,-.62],[.54,.05]],umber,alpha);
    shape([[-.3,-.79],[.09,-1],[-.02,-.78],[-.43,-.39]],lip,alpha);
    ctx.restore();
  }

  // A gilded fan of sky. Leave desktop transparency around the cut paper.
  ctx.save();ctx.clip(new Path2D(sky));
  shape(sky,wash(0,125,shadow+'e8',shadow+'94',shadow+'00'));
  shape(sky,wash(128,265,shadow+'00',shadow+'9e'));
  for(let i=0;i<72;i++)dot(r(13,394),r(24,245),r(.25,.95),glow,r(.17,.61));
  ctx.restore();
  shape('M18 114Q25 56 59 37C118 1 289 4 350 43Q372 59 380 88',glow,.7,.86);
  shape('M64 31Q101 13 162 10M239 9Q311 15 334 29',glow,.92,.8);
  flare(200,10,.87,glow);
  const road=x=>crest(x,theme);
  const bank=[];for(let x=1;x<400;x+=r(1.3,4.1))bank.push([x,road(x)-r(1.1,3)]);
  const rim=bank.map(([x])=>[x,road(x)+r(4,10)]);
  const underside=crag.map(([x,y])=>[x,266+y]);
  const block=[...bank,...underside.slice().reverse()];
  ctx.save();ctx.clip(shape(block,wash(130,314,umber,scene.chrome,shadow)));
  // Fracture planes, chips, dry strokes. Static work is kept out of the pose loop.
  for(let x=-10;x<400;){
    const a=road(x),w=r(14,49),depth=r(69,151),x2=x+w,tip=x+r(-19,w);
    const cut=[x2-r(2,21),a+r(13,57)];
    shape([[x-4,a-17],[x2,a-27],cut,[tip,a+depth],[x-11,a+51]],r()>.6?rock.earth:shadow,r(.2,.6));
    shape([[x+3,a-9],[x2,a-16],cut,[tip,a+depth]],shadow,r(.29,.75));
    shape([[x2,a-14],cut,[tip,a+depth],[x2-3,a+21]],lip,r(.07,.18));
    for(let i=0;i<11;i++){
      const X=r(x,x2),Y=a+r(7,128),h=r(3,54);
      shape([[X,Y],[X+r(1,5),Y-r(2,7)],[X+r(-19,4),Y+h]],r()>.6?lip:shadow,r(.04,.2));
    }
    x+=w*.84;
  }
  for(let x=-13;x<400;){
    const y=road(x),w=r(4,23),d=r(5,20);
    shape([[x-2,y],[x+w,y-w*.35],[x+w*.82,y+d*.73],[x+w*.32,y+d],[x-1,y+d*.6]],r()>.57?rock.edge:shadow,.76);
    shape([[x-2,y],[x+w,y-w*.35],[x+w*.72,y+d*.22],[x-1,y+d*.7]],rock.light,r(.19,.56));
    x+=w*.89;
  }
  shape(block,wash(183,316,shadow+'12',shadow+'ac',shadow+'ee'));
  for(let i=0;i<1400;i++)dot(r(0,400),r(160,330),r(.18,.71),glow,r(.07,.26));
  for(const [x,y] of underside){
    shape([[x-2,y-1],[x+r(-16,14),y-r(6,20)],[x+5,y-2]],rock.edge,r(.14,.43));
  }
  ctx.restore();
  shape([...bank,...rim.reverse()],blend(lip,rock.earth,.65));
  for(let i=0;i<1240;i++){
    const x=r(3,395),y=road(x)+r(-1.9,8.5),w=r(.25,9);
    shape([[x,y],[x+w*.76,y-w*.22-r(.2,1.64)],[x+w,y-w*.28]],r()>.49?lip:rock.edge,r(.45,.95));
  }
  for(let i=0;i<180;i++){
    const x=r(4,393),y=road(x)+r(-1.1,7);
    pebble(x,y,r(.8,4.5),r(.5,1.89),.81);
  }
  for(let x=2;x<398;x+=r(3,7))shape('M'+x+' '+(road(x)-1.5)+'l4-1.2',lip,.88,.88);

  function pine(x,size,flip){
    const trunk=x;
    ctx.save();ctx.translate(x,road(x));ctx.scale(size*flip,size);
    shape('M-8 2Q1-7-6-23Q-13-41 6-52L9-68L12-74L11-51Q-5-37 1-23Q6-9 7 2Z',shadow);
    shape('M-8 .5Q-2-4-6-21Q-9-32-7-35L-1-21Q4-7-8 .5',rock.earth,.67);
    for(const [X,Y,w,dx,dy]of [[7,-48,21,30,-56],[3,-47,13,-9,-56],[-5,-29,18,13,-39],[-6,-25,13,-13,-36],[9,-57,22,15,-70]]){
      shape('M'+X+' '+Y+'Q'+(dx+X)/2+' '+Y+' '+dx+' '+dy,shadow,.97,2);
      for(let l=0;l<3;l++){
        const left=dx+r(-10,-3),up=dy+r(-5,1),c=snow&&l===2?lip:blend(fern,shadow,r(.08,.64));
        for(let i=0;i<41;i++){
          const u=r(-1,1),x=left+u*w*.86,y=up+Math.abs(u)*3+r(-3,3);
          // Keep even the windward needles inside the alpha silhouette.
          if(trunk+x*size*flip<7+r(0,3))continue;
          shape([[x-5,y+4],[x+r(-2,3),y-r(1,6)],[x+6,y+r(.8,4)]],c,r(.66,1));
          if(i%3===1)shape([[x-4,y],[x+.3,y-r(1,4)],[x+3,y-.5]],lightLeaf,r(.3,.7));
        }
      }
    }
    ctx.restore();
  }
  function cluster(x,size){
    const y=road(x);
    for(let i=0;i<6;i++){
      const X=x+r(-12,12)*size,h=r(8,37)*size,w=h*r(.12,.33),Y=road(X);
      if(tower||paper){
        ctx.save();ctx.translate(X,Y);ctx.rotate(paper?r(-.53,.02):0);
        shape([[-w,-h],[w,-h],[w,.1],[-w,0]],scene.chrome);
        shape([[-w,-h],[w*.3,-h],[w*.3,.1],[-w,0]],r()>.5?rock.edge:umber);
        for(let k=0;k<3;k++)shape('M'+(-w*.88)+' '+(-h+4+k*3)+'h'+w,glow,r(.4,.98),.9);
        ctx.restore();
      }else{
        const tip=[X+r(-8,8)*size,y-h],pt=[X-w*.78,Y-h*.64],mid=[X+.1,Y-h*.6];
        shape([[X-w,Y],pt,tip,[X+w,Y-4],[X+.6,Y+1]],cosmos?'#776f9f':rock.edge);
        shape([[X-w,Y],pt,mid,[X,Y-3]],glow,.64);
        shape([pt,tip,mid],lip,.93);
      }
    }
  }
  if(verdant){pine(31,.88,1);pine(54,.31,1);pine(374,.55,-1);}
  else {cluster(30,1.33);cluster(356,.6);cluster(378,1.03);}
  for(const [x,size]of [[25,1.06],[44,.69],[81,.48],[152,.45],[219,.52],[293,.47],[362,1],[376,1.05]]){
    if(verdant)for(let i=0;i<32;i++){
      const x0=x+r(-12,9)*size,y0=road(x0)+.5,dx=r(-15,11)*size,h=r(4,22)*size;
      shape([[x0,y0],[x0+dx*.25,y0-h*.51],[x0+dx,y0-h],[x0+1.7*size,y0-.7]],r()>.6?lightLeaf:fern,.97);
      if(i%5===2)dot(x0+dx,y0-h,r(.6,1.8)*size,r()>.5?glow:'#ec8e55');
    }
    for(let i=0;i<9;i++){
      const X=x+r(-16,14)*size;
      pebble(X,road(X)+r(-2,6),r(4,17)*size,r(.84,7)*size);
    }
  }
  flare(33,101,.8,glow);flare(336,119,.64,glow);
  ctx.globalAlpha=1;
}

