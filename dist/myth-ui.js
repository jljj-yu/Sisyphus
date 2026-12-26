import {actor} from './actors.js';

// Colours of the robe, its reflected light and the glint on the relic.
const colours={
  death:['#172532','#447081','#a2e9eb'],
  ares:['#41151d','#ae3f27','#ff9260'],
  hermes:['#263543','#46786e','#b0f2d5'],
  hades:['#2a182c','#7b3854','#f6a8cc'],
  zeus:['#21213e','#514d99','#beceff']
};
// Each engraving fits on the same die, so the battle preview and the small
// inventory version are readable without expanding a tooltip.
const engravings={
  death:`<g transform="rotate(39 50 50)" fill="none" stroke-linecap="round">
    <path d="M40 44V33a10 10 0 1 1 20 0v9l-3 2m-17 11-2 4v7a11 11 0 0 0 22 0V56m-10-42v16m0 38v16" stroke="#171f2b" stroke-width="10"/>
    <path d="M40 44V33a10 10 0 1 1 20 0v9l-3 2m-17 11-2 4v7a11 11 0 0 0 22 0V56" stroke="#b28a5e" stroke-width="6"/>
    <path d="M50 14v16m0 38v16" stroke="#eab96b" stroke-width="6"/>
    <path d="M39 42V32q1-8 7-9m9 3 3 5v7m-20 21 1 9 3 4m17-16v9M49 14v14m0 40v14" stroke="#fff3c3" stroke-width="2"/>
    <path d="m27 45 6 4-8 2m48 4-6-5 8-2M50 39l2 8 10 3-10 2-2 8-3-8-8-2 8-3Z" fill="#c3fcff"/>
  </g>`,
  ares:`<g transform="rotate(37 50 50)">
    <path d="M46 85V52L36 43 44 28 50 9 56 28 64 43 54 52V85Z" fill="#bd753a" stroke="#341c26" stroke-width="3"/>
    <path d="M50 12V48L37 43 44 30Z" fill="#ffde8a"/>
    <path d="M50 17 53 37 63 43 54 48 50 50Z" fill="#864625"/>
    <path d="M38 42 45 29 50 12 55 28 62 41M50 22V46M48 61V84" fill="none" stroke="#fff0bd" stroke-width="2"/>
    <path d="M44 51H56V61H44Z" fill="#5a2c20" stroke="#e59e48" stroke-width="2"/>
    <path d="M44 54H56M44 58H56" stroke="#ffe197" stroke-width="2"/>
    <path d="M35 58q-9 8-7 19l-8-10 2-15 8-6-3 7ZM63 27l2-13 10 16-5 12Z" fill="#f98743"/>
  </g>`,
  hermes:`<path d="M34 31 55 38 51 51 69 61Q82 62 80 72L56 75 39 70 27 69Q19 64 28 52Z" fill="#b46134" stroke="#24202a" stroke-width="3"/>
    <path d="M32 40 52 47M30 51 53 56M27 64 56 70 78 68M59 70 64 60" stroke="#ffdc89" stroke-width="4" fill="none"/>
    <path d="M38 49C15 47 15 27 16 21Q24 33 38 33L30 27Q40 27 49 37Q58 12 85 17L73 25 83 24Q79 31 68 34L75 34Q70 42 53 43Q52 54 38 49Z" fill="#ffffe0" stroke="#385451" stroke-width="2"/>
    <path d="M46 46 58 30 79 19 59 33 77 27 57 37 69 36 50 43M22 34 34 40 42 47 30 41Z" fill="#83b5ad"/>
    <circle cx="43" cy="46" r="8" fill="#e2ab53" stroke="#462c27" stroke-width="2"/><path d="m43 39 5 7-5 6-5-6Z" fill="#231d26"/>`,
  hades:`<circle cx="50" cy="50" r="33" fill="#c1863c" stroke="#4a202b" stroke-width="3"/>
    <circle cx="50" cy="49" r="31" fill="#ffda80" stroke="#fff2bb" stroke-width="2"/>
    <circle cx="50" cy="49" r="25" fill="#ba6c34" stroke="#814328" stroke-width="2"/>
    <circle cx="50" cy="49" r="28" fill="none" stroke="#80402a" stroke-dasharray="2 4" stroke-width="2"/>
    <path d="m32 51 1-13 8 4 1-12 7 7 7-11 2 13 8-5-3 12 3 7-6 1v7l-6 5v4L35 63l4-7Z" fill="#f3c165" stroke="#693128" stroke-width="2"/>
    <path d="m41 56 3-12 16-2-13 5Zm20-8-8 1 3 3 5-2-2 3-6 5-1 7-6-13Z" fill="#693528"/>
    <path d="m34 41 6 3 3-11 6 7 6-10 1 8M40 63l11 5" fill="none" stroke="#fff4ad" stroke-width="2"/>`,
  zeus:`<path d="M17 61 21 38 35 30 31 44ZM73 68 69 80 84 61 77 66 84 43Z" fill="#bccbfa"/>
    <path d="M58 16 25 56H44L32 86 77 40H55L76 16Z" fill="#ffdc80" stroke="#34203e" stroke-width="3" stroke-linejoin="round"/>
    <path d="M58 16 26 54 45 51 71 16Z" fill="#fff7cf"/>
    <path d="M33 84 49 47 72 42 53 54Z" fill="#e89441"/>
    <path d="M39 77 69 45 51 49 66 20" fill="none" stroke="#fffbdf" stroke-width="3"/>`
};

export function relicIcon(id){
  const [shadow,shade,light]=colours[id];
  return `<svg class="tr-relic-icon" viewBox="0 0 100 100" aria-hidden="true" stroke="none">
    <path fill="${shadow}" stroke="#cb9351" stroke-width="2" d="M50 1 62 8 79 11 88 25 98 50 90 72 72 91 50 98 28 91 8 72 3 50 10 26 22 11 38 8Z"/>
    <circle cx="50" cy="50" r="40" fill="${shade}" stroke="#f4cd88" stroke-width="1.5"/>
    <circle cx="50" cy="50" r="36" fill="${shadow}" fill-opacity=".5"/>
    <path fill="${light}" d="M50 2 54 8 50 14 46 8ZM50 86 54 92 50 98 46 92ZM3 50 9 47 14 50 9 53ZM86 50 91 47 97 50 91 53Z"/>
    ${engravings[id]}
  </svg>`;
}

const tau=Math.PI*2;
const clamp=x=>Math.max(0,Math.min(1,x));
const ease=x=>{x=clamp(x);return x*x*(3-2*x);};

// Source points are weapon tips in the film actor's local (height = 1)
// coordinates at release. Each strike is painted from there to the boulder.
const attacks={
  death:[.38,.61,Array.from({length:12},(_,i)=>{
    const y=24+8*Math.sin(i*Math.PI/11);
    return `<ellipse cx="${10+20*i}" cy="${y}" rx="12" ry="${i%2?2:6}" stroke-width="3"/>`;
  }).join('')],
  ares:[.6,.74,'<path d="M0 25 195 18 240 25 195 32Z" fill="#ffcf79"/><path d="M45 13 129 10M140 36 200 39"/>'],
  hermes:[.28,.94,'<path d="M0 25Q95-13 156 24T240 25M11 25Q52 57 133 26T224 25M38 26H218"/>'],
  hades:[.29,.65,'<path d="M0 25Q15-2 48 25T96 25T144 25T192 25T240 25M0 25Q15 52 48 25T96 25T144 25T192 25T240 25M0 25H240"/>'],
  zeus:[.62,.79,'<path d="M0 25 65 13 54 28 111 21 101 35 155 14 149 30 187 17 176 33 240 25" stroke-width="4"/><path d="m65 13 8-8 13 3 9-4m28 23 6 7 10-4 15 15m29-18 17-4 5-10 17-4"/>']
};

// The clock belongs to the trial. Pausing or opening the bag freezes the
// wind-up, the figure and the sparks together, including on a restored save.
export function createGodArt(host,id,reduced){
  const canvas=document.createElement('canvas');
  canvas.className='tr-god-art';canvas.setAttribute('aria-hidden','true');
  host.replaceChildren(canvas);
  const c=canvas.getContext('2d'),[ink,shade,light]=colours[id];
  let t=0,release=-1,hit=-1,parry=false,slope=0,scale=1,lastDraw=-1;
  function place(size,roadSlope){
    scale=size;slope=roadSlope;
    const h=Math.ceil(size*Math.min(window.devicePixelRatio||1,2));
    canvas.width=h*2;canvas.height=Math.ceil(h*1.6);
    c.setTransform(h,0,0,h,h,1.46*h);
    lastDraw=-1;
  }
  function shoot(layer,source,end){
    const [handX,handY,mark]=attacks[id];
    const x=source.x-scale*(handX+.07*handY),y=source.y+scale*(.48-handY)+(x-source.x)*slope;
    const dx=end.x-x,dy=end.y-y,d=Math.hypot(dx,dy);
    const ray=document.createElement('i');
    ray.className='tr-divine-strike';
    ray.style.cssText=`left:${x}px;top:${y}px;width:${d}px;height:${Math.min(64,d*.23)}px;transform:translateY(-50%) rotate(${Math.atan2(dy,dx)}rad);color:${light}`;
    ray.innerHTML=`<svg viewBox="0 0 240 50" preserveAspectRatio="none" aria-hidden="true">${mark}</svg>`;
    layer.append(ray);setTimeout(()=>ray.remove(),380);
  }
  function react(event){
    if(event.type==='injury'||event.style==='parry')release=t;
    if(event.type==='strike'){hit=t+.17;parry=event.style==='parry';}
  }
  function arc(x,y,r,from,to,color,width){
    c.beginPath();c.arc(x,y,r,from,to);c.strokeStyle=color;c.lineWidth=width;c.stroke();
  }
  function paint(dt,remaining){
    if(!c)return;
    t+=dt;
    if(lastDraw>=0&&(reduced||t-lastDraw<1/48))return;
    lastDraw=t;
    const opening=reduced?1:ease(t/.46);
    const cast=reduced?0:ease(1-remaining/.82),f=reduced?1:clamp((t-release)/.46);
    const impact=reduced?0:Math.sin(Math.PI*clamp((t-hit)/.26));
    const power=cast+(1-ease(f));
    const strike=Math.sin(f*Math.PI);
    c.clearRect(-1,-1.46,2,1.6);
    c.save();
    c.globalAlpha=.1+.9*opening;
    // A gilt nimbus picks up the pigment of each god. It brightens in the
    // same 0.82 s interval as the shield button.
    const x=-.04,y=-.72;
    const glow=c.createRadialGradient(x,y,0,x,y,.67);
    glow.addColorStop(0,light);glow.addColorStop(.59,shade+'96');glow.addColorStop(1,ink+'00');
    c.fillStyle=glow;c.fillRect(x-.68,y-.68,1.36,1.36);
    c.save();c.translate(x,y);c.rotate(t*.1);
    const radius=.421+.045*power;
    arc(0,0,radius,0,tau,'#ffe9abbb',.004);
    arc(0,0,radius-.023,0,tau,light+'88',.007);
    arc(0,0,radius+.012,-tau/4,tau*cast-tau/4,'#fff4be',.014);
    for(let i=0;i<32;i++){
      c.rotate(tau/32);const len=i%4===0?.092:.027;
      c.beginPath();c.moveTo(-.011,radius);c.lineTo(0,radius+len*(.6+power));c.lineTo(.011,radius);
      c.lineTo(0,radius-.02);c.fillStyle=i%4===0?'#fff1b7':light;c.fill();
    }
    c.restore();
    // Follow the road with the soles while keeping the head almost upright.
    c.transform(1,slope,0,1,0,0);
    c.fillStyle='#22171c8c';c.beginPath();c.ellipse(0,0,.24,.029,0,0,tau);c.fill();
    c.transform(1,0,.07+(1-opening)*.055+.065*strike-impact*(parry?.165:.06),1,0,0);
    let pose=id==='death'?'bind':id==='hades'?'offer':'point';
    let amount=.3+.065*Math.sin(2.7*t)+power*.6+.26*strike;
    if(id==='ares'){
      pose='strike';
      amount=f<1?.44+.4*ease(f*2):.84-.7*ease(cast*1.5)+.3*ease((cast-.83)/.17);
    }else if(id==='zeus'){
      pose='strike';amount=f<1?.62+.38*ease(f):.62*cast;
    }
    actor(c,id,0,0,1,t,{flip:true,pose,amount,talk:t<2.4&&!reduced});
    c.restore();
    if(strike&&id==='ares')arc(-.12,-.53,.54,Math.PI*.97,Math.PI*1.45,'#ffe4a2',.027*strike);
    if(impact){
      c.save();c.translate(-.1,-.47);c.rotate(t);
      for(let i=0;i<12;i++){
        c.rotate(tau/12);
        c.fillStyle=i%2?light:'#fff1b9';
        c.fillRect(.12+i%2*.04,-.009,(parry?.28:.15)*impact,.018*impact);
      }
      c.restore();
    }
  }
  return {place,paint,react,shoot};
}
