import {sampleRoadAt} from './terrain.js';

// Painted vegetation and small travellers share the road, but never the gameplay RNG.
// Trunk silhouette, dark needles, leaf, rim light and the bloom colour.
const woods={
  pine:['#47362b','#172f2d','#475e43','#afb46e','#edaa57'],
  grove:['#443832','#193c32','#427246','#b0c966','#fff0c9'],
  gold:['#53342e','#393a28','#846127','#efbb4e','#fff4a2'],
  ice:['#353445','#223645','#375762','#98abaa','#f4faff'],
  cherry:['#4c3345','#6c4051','#be7583','#efaca6','#ffe8d7'],
  fern:['#39291f','#113630','#427354','#99b363','#ffd477'],
  rust:['#53352f','#323337','#a54a2e','#eb9652','#ffdba4']
};
const zones={
  hill:['gold','hare'],taishan:['pine','squirrel'],huangshan:['pine','fox'],
  huashan:['pine','bird'],emei:['grove','hare'],fuji:['cherry','fox'],
  alpine:['ice','hare'],puncak:['fern','bird'],denali:['rust','fox'],
  savanna:['gold','bird'],aconcagua:[null,'bird'],everest:[null,'bird'],
  city:[null,'cat'],babel:['grove','cat'],library:['grove','cat'],
  'endless-library':[null,'cat'],'memory-archive':[null,'cat'],
  cosmos:[null,'spirit'],'universe-spine':[null,'spirit']
};

export function trailLife(theme){
  const [wood=null,animal=null]=zones[theme]||[];
  return {wood,animal};
}

function rng(name){
  let value=947;
  for(const ch of name)value=(Math.imul(value,65599)+ch.charCodeAt(0))>>>0;
  return (a=0,b=1)=>{value=(Math.imul(value,1664525)+1013904223)>>>0;return a+(b-a)*value/4294967296;};
}

// Bake thousands of small dry strokes only when the stage changes.
export function paintVerge(c,theme,pigment){
  const {wood}=trailLife(theme);
  const r=rng(theme+' verge');
  const ground=x=>sampleRoadAt(x,theme).y;
  const [bark,deep,mid,leaf,flower]=woods[wood]||woods.ice;
  const choose=(...arr)=>arr[Math.floor(r()*arr.length)];
  function mark(x,y,u,v,w,color,alpha=1){
    c.globalAlpha=alpha;c.strokeStyle=color;c.lineWidth=w;
    c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke();
  }
  function tip(x,y,width,height,color,alpha){
    c.fillStyle=color;c.globalAlpha=alpha;
    c.beginPath();c.moveTo(x-width*.52,y);c.lineTo(x-width*.24,y-height*.53);
    c.lineTo(x+width*.28,y-height*.3);c.lineTo(x+width*.55,y-height*.52);
    c.lineTo(x+width*.25,y+height*.22);c.lineTo(x-width*.2,y+height*.45);c.closePath();c.fill();
  }
  function crown(x,y,w,h){
    // Each bough has a dark underside, a clumped middle tone, and sparse lit tips.
    for(let i=0;i<18;i++){
      const u=r(-.82,.82),a=x+u*w,b=y+r(-.5,.65)*h+u*u*h*.47;
      tip(a,b,w*r(.36,.8),h*r(.55,1.13),choose(deep,deep,mid),.96);
    }
    for(let i=0;i<130;i++){
      const u=r(-1,1),v=r(-1,1)*Math.sqrt(1-u*u);
      const a=x+w*u,b=y+(v+u*u*.57)*h;
      const lit=v-.32*u+r(-.4,.45);
      const color=lit<-.84?choose(leaf,leaf,flower):lit<-.31?choose(mid,mid,leaf):choose(deep,mid,deep);
      if(wood==='pine'||wood==='ice')mark(a,b,a+r(-3,2),b-r(.7,3.8),r(.3,1.25),color,r(.6,1));
      else tip(a,b,r(1.4,5.3),r(1.1,4),color,r(.6,.99));
    }
  }
  function tree(x,size,dir){
    c.save();c.translate(x,ground(x)-1);c.scale(dir*size,size);
    const wind=wood==='gold'||wood==='pine',spire=wood==='ice'||wood==='rust';
    const drift=spire?0:wind?25:10;
    const trunk=[[0,1],[1,-15],[-5,-35],[drift*.44,-49],[drift*.38,-63],[drift*.92,-79],[drift,-94]];
    function limb(a,b,w){
      mark(...a,...b,w+.85,deep);mark(...a,...b,w,bark);
      mark(a[0]+w*.3,a[1],b[0]+w*.25,b[1],w*.2,leaf,.64);
    }
    for(let i=1;i<trunk.length;i++)limb(trunk[i-1],trunk[i],6-.81*i);
    for(let j=0;j<7;j++){
      const side=j%2===0?-1:1;
      const a=trunk[2+Math.floor(j/2)],w=(spire?26:wind?37:29)*(1-j*.073);
      const b=[a[0]+side*w*.48,a[1]-(spire?-2:r(3,9))];
      const d=[b[0]+side*w*.55,b[1]-(spire?-3:r(8,17))];
      limb(a,b,2.35-j*.2);limb(b,d,1.59-j*.14);
      limb(b,[b[0]+side*7,b[1]-10],1.1);
      crown(...d,spire?10:w*.66,spire?9:wind?6.8:11.7);
      crown(b[0]+side*6,b[1]-9,w*.36,5.7);
    }
    crown(drift,-94,spire?8:17,spire?13:9);
    for(let j=0;j<8;j++)mark(0,-8,r(-10,12),r(-4,-1),r(.8,2.8),bark,.86);
    c.restore();
  }
  function grass(x,y,s){
    for(let i=0;i<56;i++){
      const left=r(-17,17)*s,dx=r(-11,7)*s,h=r(3,18)*s;
      const a=x+left,b=y+ground(a)-ground(x),u=a+dx,v=b-h;
      c.globalAlpha=r(.72,.99);c.fillStyle=choose(deep,mid,mid,leaf);
      c.beginPath();c.moveTo(a,b);c.quadraticCurveTo(a+dx*.16,b-h*.65,u,v);
      c.quadraticCurveTo(a+dx*.16+1.55*s,b-h*.67,a+1.6*s,b);c.fill();
      if(i%6===1){
        tip(u,v,3.4*s,2.8*s,choose(flower,flower,leaf),.96);
        tip(u+.5,v-.5,1.5*s,1.25*s,'#fff6d9',.96);
      }
    }
  }

  c.save();c.lineCap='round';c.lineJoin='round';
  if(wood){
    tree(76,r(.64,.94),1);
    tree(945,r(.68,.97),-1);
    if(wood!=='gold')tree(980,.39,1);
    // A young tree grows farther back along the actual traversable section.
    tree(r(695,780),r(.36,.55),-1);
    for(const x of [63,95,167,286,432,623,734,871,941,959]){
      const xx=x+r(-8,8);
      grass(xx,ground(xx)-3,r(.64,1.03));
      if(wood!=='ice'&&r()>.46)grass(xx+20,ground(xx+20)+8,r(.35,.62));
    }
  }
  // Scattered scree on the near edge of the ridge. Behind the actor.
  for(let i=0;i<51;i++){
    const a=r(0,1000);
    for(let j=0;j<5;j++){
      const x=a+r(-12,12),y=ground(x)+r(3,16),w=r(1.9,8.7),h=w*r(.38,.8);
      tip(x,y+1,w*1.4,h,pigment.ink,.59);
      tip(x,y,w,h,pigment.face,.95);
      mark(x-w*.42,y-h*.1,x+w*.12,y-h*.58,.7,pigment.rim,.92);
    }
  }
  c.restore();
}

const ns='http://www.w3.org/2000/svg';
function animalInk(kind){
  const bird=kind==='bird',hare=kind==='hare'||kind==='spirit',cat=kind==='cat',squirrel=kind==='squirrel';
  const coat=kind==='spirit'?'#bedaff':hare?'#f3e1b8':cat?'#363643':bird?'#385471':squirrel?'#a6532f':'#da652d';
  const cream=kind==='spirit'?'#fafbff':'#fff5d6';
  const tail=bird?'M-4 -7 -20 -13 -12 -6 -4 -4':hare?'M-5 -5Q-13 -14 -13 -6Q-11 -2 -5 -3Z':cat?'M-6 -5Q-20 0-23-11T-28-14Q-28-20-23-18C-17-16-23-4-8-8Z':squirrel?'M-6 -4C-27 -3-30-26-17-26C-4-26-11-13-16-19C-21-19-21-13-8-10Z':'M-5-5Q-16-1-31-11Q-24-18-14-12L-6-9Z';
  const ears=hare?'<path d="M6-14Q-5-32 1-29Q5-28 9-17Q10-34 13-31Q16-29 12-15Z"/><path stroke="#ca907b" stroke-width="1.3" d="M10-18 12-27M7-17 2-26"/>':bird?'<path fill="#ffc764" d="M12-13 19-10 12-8Z"/>':'<path d="m3-14-1-8 6 4 5-5-1 9Z"/><path stroke="none" fill="#f4b78b" d="m4-16-.6-4 3.4 3Z"/>';
  return `<ellipse data-shadow cx="0" cy="0" rx="14" ry="2" fill="#13181e" opacity=".46" transform="rotate(-17)"/>
    <g data-body fill="${coat}" stroke="#302a2a" stroke-width="1.1" stroke-linejoin="round" stroke-linecap="round">
      <g data-tail><path d="${tail}" fill="${hare?cream:coat}"/>${kind==='fox'?'<path d="M-30-11Q-27-14-23-14L-20-8L-24-9Z" fill="#fff1c9" stroke="none"/>':''}</g>
      <path d="M-9-6Q-10-15-2-15Q6-15 9-9L7-4Q-2 0-9-3Z"/>
      <path d="M-6-6Q2-4 6-11L8-5 0-3Z" fill="${bird?'#ed9643':cream}" stroke="none"/>
      <path d="${bird?'M-9-7Q-3-14 1-9Q-2-6-9-7ZM-4-3 -4 0M3-4 4-1':'M-3-9Q-9-10-8-4L-8-1Q-2-1-2-2L-4-4M4-7 5-3 10-4 7-6'}"/>
      <g data-head>${ears}<path d="M2-12Q2-18 8-18Q13-18 13-13L${bird?'13-11':'16-11'}Q15-6 8-7Q2-7 2-12Z"/>
        <path d="M7-10Q11-11 14-10Q11-5 6-9Z" stroke="none" fill="${cream}"/>
        <circle fill="#201c25" cx="10.8" cy="-13" r="1.48" stroke="${cat?'#fbea9d':'none'}"/><circle fill="#fff" cx="11.1" cy="-13.5" r=".5" stroke="none"/>
        ${bird?'':'<circle cx="15" cy="-10.7" r="1" fill="#291723" stroke="none"/>'}
      </g></g>`;
}

export function createWildlife(){
  const layer=document.getElementById('actor-layer'),g=document.createElementNS(ns,'g');
  g.id='wildlife';g.setAttribute('aria-hidden','true');g.style.pointerEvents='none';
  layer.insertBefore(g,document.getElementById('actor'));
  const reduce=matchMedia('(prefers-reduced-motion:reduce)');
  let theme,kind,x=0,last=0,time=0,front=0,moving=false,dirty=false,paused=false,head,body,tail,shadow,origin=0;
  function update(next,pose,stop){
    if(theme!==next){
      theme=next;kind=trailLife(theme).animal;
      g.innerHTML=kind?animalInk(kind):'';
      g.dataset.animal=kind||'';
      head=g.querySelector('[data-head]');body=g.querySelector('[data-body]');
      tail=g.querySelector('[data-tail]');shadow=g.querySelector('[data-shadow]');
      origin=0;time=0;last=0;dirty=true;
    }
    if(!kind)return;
    if(pose){
      front=pose.x+76*pose.rigScale;
      const reduced=reduce.matches||document.body.classList.contains('reduce-motion');
      if(origin!==pose.startX||x<front-5||(reduced&&x<front+45)){
        origin=pose.startX;
        x=Math.max(front+49,pose.startX+(pose.endX-pose.startX)*.52);
        moving=false;jump=0;dirty=true;
        // The first still frame must also have a valid position in a paused save.
        draw(0);
      }
    }
    paused=stop||reduce.matches||document.body.classList.contains('reduce-motion');
  }
  let jump=0,travel=null;
  function frame(now){
    if(!kind||!origin||document.hidden||(!dirty&&now-last<39))return;
    const scene=layer.parentNode,current=scene.trailTravel||0;
    const frozen=paused||scene.trailFrozen;
    const shift=travel===null||dirty?0:Math.max(0,current-travel);
    travel=current;
    if(frozen&&!dirty){last=0;return;}
    const dt=last?Math.min(75,now-last)/1000:0;
    last=now;dirty=false;
    if(!frozen){
      // The resting hare keeps its paws planted on the passing ledge.
      const slip=Math.min(shift,dt*175);
      x-=slip;
      time+=dt;
      if(x-front<60)moving=true;
      if(moving){
        jump+=dt*2.45;
        x+=dt*105+slip;
        if(x-front>193&&jump%1<.17){moving=false;jump=0;}
      }
    }
    draw(moving?Math.sin(Math.PI*(jump%1)):0);
  }
  function draw(hop){
    const {y,angle}=sampleRoadAt(x,theme);
    // Hind paws compress before a leap. Their shadow stays on the ground.
    g.setAttribute('transform','translate('+x+' '+(y-1)+')');
    const flip=moving||Math.sin(time*.56)>.76?1:-1;
    const lift=hop*(kind==='bird'?26:10);
    const breath=1+Math.sin(time*3.4)*.025;
    body.setAttribute('transform','translate(0 '+(-lift)+') scale('+flip+' '+breath+') rotate('+(hop*-8+angle*.74*flip)+')');
    head.setAttribute('transform','rotate('+(Math.pow(Math.max(0,Math.sin(time*1.4)),5)*26-3)+' 6 -9)');
    tail.setAttribute('transform','rotate('+(Math.sin(time*2.1)*9)+' -6 -7)');
    shadow.setAttribute('opacity',.45-hop*.25);
  }
  return {update,frame};
}
