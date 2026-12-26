import {createTravelClock,moveBackdrop,roadProjection,unroll,project,paintCliff} from './travel.js';
import {createAtmosphere} from './atmosphere.js';
import {sceneArtwork} from './scenery.js';
import {paintVerge} from './living-trail.js';
// The road is a painted foreground plate with the same logical viewBox as the rig.
// Only the moving contact shadows and the short-lived kick of gravel use SVG.
import {sampleRoadAt,roadPalette} from './terrain.js';
import {getSceneTheme} from './scene-theme.js';

function randomFor(key){
  let seed=2166136261;
  for(const letter of key)seed=Math.imul(seed^letter.charCodeAt(0),16777619);
  return (lo=0,hi=1)=>{
    seed=(Math.imul(1664525,seed)+1013904223)>>>0;
    return lo+(hi-lo)*seed/4294967296;
  };
}

function mix(a,b,t){
  return '#'+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-t)+parseInt(b.slice(i,i+2),16)*t).toString(16).padStart(2,'0')).join('');
}

// Keep the centre of the tread registered with the existing physics curve.
// The older scenic plates have a straight painted lip which the far bank spans.
export function planMountainRoad(theme){
  const r=randomFor('ledge-'+theme),colors=roadPalette(theme),ui=getSceneTheme(theme);
  const oil=theme==='hill'||theme==='taishan',ice=ui.family==='snow',stars=ui.family==='celestial';
  const paper=ui.family==='archive',city=theme==='city';
  const flora=oil||ui.family==='woodland'||['huashan','savanna','aconcagua'].includes(theme);
  const pigment={
    ink:mix(ui.chrome,'#111727',.42),face:mix(ui.chrome,colors.edge,.38),
    earth:oil?'#bd8045':mix(colors.earth,ui.edge,.3),
    light:oil?'#ffdc98':stars?'#f4d8ff':ice?'#fbffff':mix(colors.light,ui.chromeInk,.36),
    rim:oil?'#ffe9bf':ice?'#eafcff':stars?'#d7c9fb':colors.light,
    glint:ice?'#d7eeff':stars?'#b8b4fc':mix(ui.raised,colors.light,.5),
    plant:theme==='hill'?'#82632e':mix(ui.chrome,'#2d4b32',.68),
    leaf:theme==='hill'||theme==='savanna'?'#ddb15b':mix('#9caa54',ui.edge,.25),
  };
  const bank=[],edge=[];
  for(let x=-22;x<1025;x+=r(2.3,6.7)){
    const {y}=sampleRoadAt(x,theme),back=(oil?611-.344*x:601-.325*x);
    bank.push([x,Math.min(y-r(2.8,4.6),oil?back-2.5:y)-Math.sin(x*.039)**6*r(.3,2.5)]);
    edge.push([x,y+r(4,7)+Math.sin(x*.073)**4*r(2,7)]);
  }
  const patches=[];
  for(let x=r(-10,24);x<1010;x+=r(34,115)){
    const {y,slope}=sampleRoadAt(x,theme);
    patches.push({x,y,slope,size:r(.47,1.14),lit:r(0,1)>.48});
  }
  return {theme,oil,ice,stars,paper,city,flora,pigment,bank,edge,patches};
}

function paintRoad(canvas,plan){
  const {theme,oil,ice,stars,paper,city,flora,pigment:p,bank,edge,patches}=plan;
  const ctx=canvas.getContext('2d');
  if(!ctx)return false;
  const r=randomFor('brush-'+theme);
  const pick=(...choices)=>choices[Math.floor(r(0,choices.length))];
  ctx.setTransform(canvas.width/1000,0,0,canvas.width/1000,0,0);
  ctx.clearRect(0,0,1000,650);
  ctx.lineCap='round';ctx.lineJoin='round';
  function draw(points,paint,alpha=1,width=0){
    ctx.beginPath();ctx.moveTo(...points[0]);
    for(let i=1;i<points.length;i++)ctx.lineTo(...points[i]);
    ctx.globalAlpha=alpha;
    if(width){ctx.lineWidth=width;ctx.strokeStyle=paint;ctx.stroke();}
    else{ctx.fillStyle=paint;ctx.closePath();ctx.fill();}
  }
  // Dry brush with taper, intermittent breaks and a glint at the raised edge.
  function fleck(x,y,w,h,color,opacity,skew=0){
    draw([[x,y],[x+w*.2,y+skew*.2-h*.4],[x+w*.74,y+skew*.74-h*.5],[x+w,y+skew],[x+w*.42,y+skew*.42+h*.52]],color,opacity);
  }
  function rock(x,y,w,h,alpha){
    ctx.save();ctx.translate(x,y);ctx.transform(1,sampleRoadAt(x,theme).slope,0,1,0,0);
    const lip=r(.35,.79)*w,left=r(.04,.32)*w,ridge=r(.5,.9)*h;
    const apex=[lip,-h],tip=[w,-h*r(.2,.7)],knee=[left,-ridge],foot=[w*r(.4,.64),h*.09];
    draw([[-w*.14,h*.12],[w*.32,-h*.24],[w*1.06,-h*.05],[w*.69,h*.24]],p.ink,alpha*.65);
    draw([[0,0],knee,apex,tip,[w*.9,0],foot],mix(p.ink,p.earth,.5),alpha);
    draw([[0,0],knee,apex,[w*.56,-h*.52]],mix(p.earth,p.glint,.28),alpha*.9);
    draw([apex,tip,[w*.55,-h*.54]],p.earth,alpha*.88);
    draw([[w*.56,-h*.52],tip,[w*.9,0],foot],p.ink,alpha*.49);
    if(w>5)draw([knee,[lip*.92,-h],[lip*.7,-h*.8]],p.glint,alpha*.93);
    ctx.restore();
  }

  // Planes of bedrock below the tread. Oil paintings already have this mass;
  // transparent scumbling preserves their own impasto and deep blue shadows.
  ctx.save();
  draw([...bank,[1030,1020],[-30,1020]],p.face,oil?.065:.56);ctx.clip();
  if(!oil){
    for(let x=-110;x<1150;){
      const w=r(33,131),y=sampleRoadAt(x,theme).y,h=r(73,215),cut=x+r(.19,.8)*w;
      const tip=[cut-h*.43,y+h],joint=[x+w*.79,y+h*.38];
      draw([[x-9,y-17],[x+w+14,y-w*.32-10],joint,tip,[x-26,y+h*.41]],pick(p.ink,p.face,p.earth),r(.1,.27));
      draw([[x+w+14,y-w*.32-10],joint,tip,[x+w*.88,y+h*.71]],p.ink,r(.18,.49));
      for(let j=0;j<6;j++){
        const a=x+r(0,w),d=r(8,h),len=r(14,70);
        fleck(a,y+d,len,r(.6,8),pick(p.light,p.ink),r(.03,.13),-len*r(.54,1.5));
      }
      x+=w*.92;
    }
    for(let i=0;i<270;i++){
      const x=r(-90,1020),y=sampleRoadAt(x,theme).y+r(10,330),len=r(6,147);
      fleck(x,y,len,r(.4,6),pick(p.glint,p.ink,p.ink),r(.015,.12),-len*r(.29,.85));
    }
  }
  // Interlocking shelf stones. Their fractures end at different depths.
  for(let x=-40;x<1040;){
    const w=r(12,56),y=sampleRoadAt(x,theme).y,shift=r(-8,9);
    const depth=r(6,29),piece=pick(p.face,p.ink,p.earth),a=oil?.47:.82;
    const pt=(s,t)=>[x+s*w,y+t-s*w*.33];
    draw([pt(0,-6),pt(.36,-3),pt(1,-7),pt(1.07,9),pt(.84,depth*.7),pt(.42,depth),pt(.17,depth*.72),pt(-.08,8)],piece,a);
    draw([pt(.17,depth*.72),pt(.44,depth),pt(.84,depth*.7),pt(1.06,9),pt(.6,depth*.5)],p.ink,a*.45);
    draw([pt(.06,5),pt(.92,3),pt(.66,8),pt(.24,10)],p.light,a*r(.26,.53));
    draw([pt(.93,4),pt(.83,7),[x+w+shift,y+depth*.6-w*.32]],p.ink,a*.68,r(.48,1.4));
    if(!oil&&r()>.38){
      let sx=x+w+shift,sy=y+depth*.6-w*.32;
      const points=[[sx,sy]];
      for(let j=0;j<6;j++){
        sx+=r(-15,9);sy+=r(3,21);points.push([sx,sy]);
      }
      draw(points,p.ink,r(.33,.67),r(.5,1.8));
      draw(points.slice(0,3).map(([a,b])=>[a+1,b+1]),p.light,.23,.9);
    }
    x+=w*.91;
  }
  ctx.restore();

  // A broken edge catches the sun; many short marks avoid the look of rails.
  draw([...bank,...[...edge].reverse()],mix(p.earth,p.rim,ice?.8:.43),oil?.82:.98);
  for(let i=0;i<1400;i++){
    const x=r(-30,1010),{y,slope}=sampleRoadAt(x,theme),d=r(-2.8,7.5),len=r(1.3,15);
    fleck(x,y+d,len,r(.34,2.1),pick(p.earth,p.rim,p.light,p.face),r(.15,.63),slope*len+r(-1.5,1.5));
  }
  for(let i=0;i<450;i++){
    const x=r(-20,1010),{y,slope}=sampleRoadAt(x,theme),w=r(.8,17),d=r(1.5,23);
    fleck(x,y+d,w,r(.4,1.8),pick(p.light,p.ink),r(.19,.58),w*slope+r(-2,2));
  }
  for(let i=0;i<bank.length-1;i++){
    const [x,y]=bank[i],[nx,ny]=bank[i+1];
    draw([[x,y+.1],[nx,ny+.1]],p.rim,r(.32,.98),r(.5,1.7));
    const [u,v]=edge[i];
    if(r()>.57)fleck(u,v,r(2,9),r(1,2.8),p.ink,r(.23,.52),r(-1.8,-.6));
  }

  function grass(x,y,size,lit){
    const bladeCount=Math.floor(r(8,28));
    for(let j=0;j<bladeCount;j++){
      const base=x+r(-8,8)*size,root=y-(base-x)*.32,height=r(3,18)*size;
      const bend=r(-1,.63)*height,swirl=r(-.3,.35)*height;
      const tipX=base+bend,tipY=root-height;
      ctx.fillStyle=pick(p.plant,p.plant,p.leaf,lit?p.glint:p.leaf);ctx.globalAlpha=r(.63,1);
      ctx.beginPath();ctx.moveTo(base,root);
      ctx.quadraticCurveTo(base+swirl,root-height*.72,tipX,tipY);
      ctx.quadraticCurveTo(base+swirl+1.1*size,root-height*.68,base+1.5*size,root);ctx.fill();
      if(j%8===1){
        const hue=lit?pick('#ffc86e','#ef9d5b','#ffefc1'):p.glint;
        fleck(tipX-1.8*size,tipY,3.6*size,2.7*size,hue,.94,-1);
        fleck(tipX-1.4*size,tipY-1,2*size,1.6*size,p.light,.98,.2);
      }
    }
  }
  function crystal(x,y,size){
    for(let j=0;j<5;j++){
      const h=r(4,20)*size,w=h*r(.12,.43),b=x+r(-7,9)*size;
      const apex=[b+r(-.38,.6)*h,y-h];
      draw([[b-w,y],apex,[b+w,y]],p.glint,r(.45,.84));
      draw([[b,y],apex,[b+w,y]],p.face,.63);
      draw([[b-w,y],apex],p.light,.7,.66);
    }
  }
  function sheaf(x,y,size){
    ctx.save();ctx.translate(x,y);ctx.rotate(r(-.57,-.25));ctx.scale(size,size);
    for(let j=0;j<3;j++){
      const left=r(-15,-6),right=r(5,14),dy=-j*3.9;
      draw([[left,dy],[left-1,dy-3.3],[right,dy-4.4],[right+.5,dy-1]],p.earth,.93);
      draw([[left,dy-2],[right,dy-2.8]],p.glint,.84,1.1);
      draw([[left-1,dy],[right+1,dy-.6]],p.ink,.75,.9);
    }
    ctx.restore();
  }
  for(const {x,y,size,lit} of patches){
    const ry=y-r(3.7,7);
    if(paper)sheaf(x,ry+2,size);
    else if(ice||stars)crystal(x,ry+1,size);
    else if(flora)grass(x,ry,size,lit);
    for(let k=0;k<9;k++){
      const sx=x+r(-16,16)*size,w=r(2,12)*size;
      rock(sx,sampleRoadAt(sx,theme).y+r(-4,1),w,w*r(.27,.78),.94);
    }
    if(city)draw([[x,ry+2],[x,ry-6],[x+2,ry-6],[x+2,ry+1]],'#f7c48c',.8);
    if(flora&&lit)grass(x+18,y-5,size*.68,false);
  }
  for(let i=0;i<120;i++){
    const x=r(-8,1000),w=r(1,6),y=sampleRoadAt(x,theme).y;
    rock(x,y+r(4,13),w,r(.2,.6)*w,.86);
  }
  paintVerge(ctx,theme,p);
  ctx.globalAlpha=1;
  return true;
}


// The sky and cliff face share a photographically registered horizon in the
// first two paintings. Separate the sunlit cliff and cache it under the tread,
// so the ridge can advance faster without a second road behind the actor.
function bedrock(plan,art){
  return (c,strip,sky,dpr)=>{
    const p=plan.pigment;
    c.save();c.setTransform(dpr,0,0,dpr,0,sky*dpr);
    c.globalCompositeOperation='destination-over';
    if(plan.oil&&art){
      c.save();c.beginPath();c.rect(0,1,1000,224);c.clip();paintCliff(c,art);c.restore();
    }
    const fill=c.createLinearGradient(0,0,0,240);
    fill.addColorStop(0,p.earth);fill.addColorStop(.35,p.face);fill.addColorStop(1,p.ink);
    c.fillStyle=fill;c.fillRect(0,0,1000,370);
    c.globalCompositeOperation='source-over';
    const veil=c.createLinearGradient(0,33,0,222);
    veil.addColorStop(0,p.ink+'00');veil.addColorStop(.75,p.ink+'dc');veil.addColorStop(1,p.ink);
    c.fillStyle=veil;c.fillRect(0,33,1000,330);c.restore();
  };
}

function movingRidge(canvas,layer){
  const trial=!!layer.closest('#trial'),container=layer.parentNode;
  const backdrop=trial?document.getElementById('tr-bg'):document.querySelector('.landscape');
  const context=canvas.getContext('2d'),air=trial?createAtmosphere(container):null;
  let clock,marks,band,theme,ink,plan,dirty=true,lastOffset=null,lastPan=null;
  new ResizeObserver(()=>{dirty=true;}).observe(container);

  function build(art){
    const stamp=document.createElement('canvas');
    stamp.width=2000;stamp.height=2000;
    paintRoad(stamp,plan);
    band=unroll(stamp,marks,{undercoat:bedrock(plan,art)});
    dirty=true;
    draw(lastOffset??0);
  }
  function update(next){
    if(!context)return false;
    plan=next;theme=next.theme;ink=plan.pigment.ink;
    clock=createTravelClock(trial?'trial':'main');
    marks=roadProjection(theme);
    lastPan=lastOffset=null;
    if(air)air.update(theme,'',true);
    // The cached main image may already be ready. An obsolete request must
    // never place the preceding mountain's ochre paint over the next scene.
    const art=plan.oil?new Image():null;
    if(art)art.src=sceneArtwork(theme);
    build(art?.complete&&art.naturalWidth?art:null);
    if(art&&!art.complete)art.onload=()=>{if(plan===next)build(art);};
    return true;
  }
  function draw(offset){
    if(!band)return;
    if(dirty){
      const width=container.clientWidth;
      const height=container.clientHeight;
      if(!width||!height)return;
      // On narrow trials the viewBox looks further down than the original
      // 650 units. Extend the dark cliff into that area without stretching it.
      const sceneH=trial?Math.max(650,Math.ceil(height/width*(width<670?710:405)+560)):650;
      const basis=trial?width:Math.max(width,height*1000/650);
      // Keep columns device-pixel aligned. Bound the buffer on narrow phones.
      const cap=Math.min(2000,Math.floor(Math.sqrt(2_600_000_000/sceneH)/100)*100);
      const pixels=Math.min(cap,Math.max(800,Math.round(basis*(window.devicePixelRatio||1)/100)*100));
      canvas.width=pixels;canvas.height=Math.round(sceneH*pixels/1000);
      if(trial)canvas.style.aspectRatio='1000/'+sceneH;
      dirty=false;
    }
    const s=canvas.width/1000;
    context.setTransform(1,0,0,1,0,0);
    context.clearRect(0,0,canvas.width,canvas.height);
    context.setTransform(s,0,0,s,0,0);
    context.fillStyle=ink;
    context.beginPath();context.moveTo(0,canvas.height/s);
    for(const {x,y} of marks)context.lineTo(x,y+288);
    context.lineTo(1000,canvas.height/s);context.fill();
    project(context,marks,band,offset);
    lastOffset=offset;
  }
  function frame(now,pose){
    if(!clock||document.hidden)return;
    const state=clock(now,pose);
    container.trailTravel=state.offset;
    container.trailFrozen=pose.paused||pose.reduced;
    if(air){air.update(theme,'',pose.paused||pose.reduced);air.frame(now);}
    if(!state.changed&&!dirty)return;
    const pan=pose.reduced?.5:state.pan;
    if(lastPan==null||Math.abs(lastPan-pan)>.0001){
      moveBackdrop(backdrop,pan);lastPan=pan;
    }
    if(dirty||lastOffset==null||Math.abs(state.offset-lastOffset)>.04)draw(state.offset);
  }
  return {update,frame};
}

const svgNode=name=>document.createElementNS('http://www.w3.org/2000/svg',name);
export function createMountainArt(){
  const layer=document.getElementById('actor-layer'),rig=document.getElementById('slope-rig');
  const canvas=document.createElement('canvas');
  canvas.id='mountain-road-art';canvas.width=2400;canvas.height=1560;canvas.setAttribute('aria-hidden','true');
  layer.before(canvas);
  const ridge=movingRidge(canvas,layer);
  // Each moving shadow now belongs to its own rig in the shared SVG.
  const dust=svgNode('g');
  dust.setAttribute('pointer-events','none');layer.insertBefore(dust,document.getElementById('actor'));
  const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
  let lastTheme=null,paused=false,frame=0,previous=0,lastPush=-Infinity,burst=0,pigment,grains=[];
  function clear(){
    cancelAnimationFrame(frame);frame=0;grains=[];dust.replaceChildren();
  }
  const reduced=()=>motion.matches||document.body.classList.contains('reduce-motion');
  function next(now){
    frame=0;if(paused||!grains.length)return;
    if(reduced()||document.hidden){clear();return;}
    const dt=Math.max(0,Math.min(80,now-previous));previous=now;
    grains=grains.filter(g=>{
      g.age+=dt;const t=g.age/g.life;
      if(t>=1){g.node.remove();return false;}
      const x=g.x-g.range*t,y=g.y-4*g.lift*t*(1-t)+g.range*t*.35;
      g.node.setAttribute('transform','translate('+x+' '+y+') scale('+(g.soft?.55+t*1.7:1)+')');
      g.node.setAttribute('opacity',g.alpha*(1-t*t));return true;
    });
    if(grains.length)frame=requestAnimationFrame(next);
  }
  function update(theme='hill',stop=false){
    if(lastTheme!==theme){
      clear();const plan=planMountainRoad(theme);
      pigment=plan.pigment;
      if(ridge.update(plan)){
        canvas.dataset.theme=theme;
        document.getElementById('rolling-road').style.display='none';
      }
      lastTheme=theme;
    }
    if(grains.length&&reduced())clear();
    if(paused!==stop){
      paused=stop;
      if(stop){cancelAnimationFrame(frame);frame=0;}
      else if(grains.length){previous=performance.now();frame=requestAnimationFrame(next);}
    }
  }
  function push(){
    const time=performance.now();
    if(!pigment||paused||reduced()||document.hidden||time-lastPush<105||grains.length>=54)return;
    const parent=layer.getScreenCTM(),joint=rig.getScreenCTM();
    if(!joint||!parent)return;
    const matrix=parent.inverse().multiply(joint),random=randomFor(lastTheme+'-'+(++burst));
    lastPush=time;
    for(let j=0;j<12;j++){
      const base=new DOMPoint((j<7?17:-83)+random(-6,7),-.2).matrixTransform(matrix);
      const node=svgNode('path'),soft=j%4===0;
      const width=soft?random(1.7,3.8):random(.6,1.9);
      if(soft){
        node.setAttribute('d','M-4 0q-1-3 2-3 3-4 5 0 3 1 1 3-3 2-8 0Z');
      }else{
        node.setAttribute('d','M-'+width+' 0L0 -'+width+' '+width+' 0 0 '+width*.45+'Z');
      }
      node.setAttribute('fill',soft?pigment.rim:j%2?pigment.light:pigment.face);
      dust.append(node);node.setAttribute('opacity',0);
      grains.push({node,x:base.x,y:base.y,soft,lift:random(3,soft?12:16),life:random(320,610),age:0,alpha:soft?.36:.95,range:random(12,soft?48:35)});
    }
    if(!frame){previous=time;frame=requestAnimationFrame(next);}
  }
  return {update,push,frame:ridge.frame};
}
