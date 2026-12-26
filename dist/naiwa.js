import {sampleNaiwa,LAUGH_MS} from './naiwa-motion.js';

// All views use the same vector parts. The ovoid face, small green hands
// and unbroken cream bib remain legible at desktop-companion scale.
const ink='#775932',palm='#303a2d';
const sides=['back','front'];
const xy=p=>p.map(n=>n.toFixed(3)).join(' ');
const move=p=>`translate(${xy(p)})`;
const gradient=(name,colors,attrs='')=>`<radialGradient id="${name}" ${attrs}>${colors.map(([at,c])=>`<stop offset="${at}%" stop-color="${c}"/>`).join('')}</radialGradient>`;

function feet(prefix,side){
  const far=side==='back';
  return `<g fill="none" stroke-linecap="round" stroke-linejoin="round">
    <path id="${prefix}-${side}-shin" stroke="#704729" stroke-width="13.3"/>
    <path id="${prefix}-${side}-leg" stroke="${far?'#cc893b':'#e9b44b'}" stroke-width="12.1"/>
    <g id="${prefix}-${side}-foot">
      <path d="M-6-4C-3-6 1-5 3-3.6C5-2.4 10-2.9 10.7.7C11.1 3.1 9.8 4.5 5 4.5H-2.5C-6.6 4.5-7.2.6-6-4Z" stroke="#3e3e2e" stroke-width=".74" fill="url(#${prefix}-jade)"/>
      <path d="M5 4Q6.3 1.9 5.2.6M8.5 3.8Q9 2 8.2.7" stroke="#33382e" stroke-width=".63"/>
      <path d="M2.8-1Q4.8-.65 5 .02M6.7-.65L7.4-.2" stroke="#ccc68f" opacity=".58" stroke-width=".63"/>
    </g>
  </g>`;
}

function arm(prefix,side){
  const id=prefix+'-'+side;
  // The far palm turns toward the viewer and crosses in front of its
  // upper arm during the release. The near wrist stays behind its cuff.
  const hand=`<g id="${id}-hand" fill="url(#${prefix}-jade)" stroke="${palm}" stroke-width=".56">
      <g transform="scale(1 ${side==='back'?-1:1})">
        <path id="${id}-digits"/>
        <path id="${id}-creases" stroke="#262e21" stroke-width=".55" fill="none"/>
        <path d="M-8-3.4Q-6.1-4.6-4.5-4.7" stroke="#c0be85" opacity=".58" fill="none"/>
      </g>
    </g>`;
  const skin=`<g mask="url(#${id}-join)"><path id="${id}-edge" fill="none" stroke="#8c602b" stroke-opacity=".69" stroke-width="16.6"/>
    <path id="${id}-arm" fill="none" stroke="url(#${prefix}-${side}-gold)" stroke-width="15.57"/>
    <path id="${id}-glow" fill="none" stroke="#fff8bd" stroke-width="1.5" opacity=".38"/></g>`;
  return `<g stroke-linecap="round" stroke-linejoin="round">
    <defs><mask id="${id}-join" maskUnits="userSpaceOnUse" x="-160" y="-138" width="208" height="173">
      <rect x="-160" y="-138" width="208" height="173" fill="#fff"/>
      <circle id="${id}-socket" r="16.5" fill="url(#${prefix}-blend)"/>
    </mask></defs>
    <path id="${id}-shade" fill="none" stroke="#704121" stroke-width="16" opacity=".21" transform="translate(0 1.6)" mask="url(#${id}-join)"/>
    ${side==='back'?skin+hand:hand+skin}
  </g>`;
}

// Move the crown and neck with the chin. The lower contour remains seated
// over the feet. The same contour also cuts the soft rim light.
function contour([x,y]){
  // A round skull melds into a broad shoulder on the outside of a bend.
  // The belly retains a stable, low silhouette over the planted feet.
  return `M${x} ${y-87}
    C${x-11.3} ${y-87} ${x-17.6} ${y-80} ${x-19} ${y-69}
    C${x-20.9} ${y-54} ${-31+.22*x} -54 -34-35
    C-38-15-33.2-4-18.6-.4 C-8.4 2.9 10.2 2.9 20-.7
    C34-5.6 38.7-20 34.3-36
    C30.3-53 ${x+22} ${y-56} ${x+19} ${y-69}
    C${x+16.8} ${y-80} ${x+11.9} ${y-87} ${x} ${y-87}Z`;
}

export function naiwaMarkup(p='skin'){
  const eyes=[-10.2,10.2].map(x=>`<g transform="translate(${x} 0) rotate(${x<0?13:-13})">
    <ellipse rx="4.55" ry="4.76" fill="url(#${p}-iris)"/>
    <g id="${p}-gaze-${x<0?0:1}"><ellipse rx="2.34" ry="2.86" cx=".12" cy=".21" fill="#233b34"/>
    <circle cx="1.38" cy="-.96" r=".53" fill="#fffde4" opacity=".83"/></g>
  </g>`).join('');
  return `<g id="${p}-naiwa" data-laughing="false" fill="none" stroke="none" stroke-linejoin="round" stroke-linecap="round">
  <defs>
    ${gradient(p+'-skin',[[0,'#fff796'],[26,'#f7dd60'],[53,'#e9bd43'],[78,'#cd8f34'],[95,'#965d2a'],[100,'#815029']],'cx="30%" cy="19%" r="85%"')}
    ${gradient(p+'-bib',[[0,'#fff8dd'],[52,'#f6e5c4'],[85,'#dbbd8c'],[100,'#b88e5a']],'cx="48%" cy="27%" r="78%"')}
    ${gradient(p+'-iris',[[0,'#6faa6d'],[62,'#92bc6a'],[100,'#c0c85f']],'cx="48%" cy="56%" r="59%"')}
    ${gradient(p+'-jade',[[0,'#8a9461'],[52,'#576441'],[100,'#2c382d']],'cx="48%" cy="16%" r="86%"')}
    ${gradient(p+'-front-gold',[[0,'#fff294'],[55,'#f4cb58'],[100,'#c68b39']],'gradientUnits="userSpaceOnUse" cx="-61" cy="-62" r="43"')}
    ${gradient(p+'-back-gold',[[0,'#ffea85'],[55,'#e9be54'],[100,'#b97d35']],'gradientUnits="userSpaceOnUse" cx="-43" cy="-61" r="38"')}
    <linearGradient id="${p}-blend" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#000"/><stop offset=".42" stop-color="#000"/><stop offset=".82" stop-color="#fff"/></linearGradient>
    <radialGradient id="${p}-apron"><stop stop-color="#fffbe3"/><stop offset=".62" stop-color="#f5e8c5"/><stop offset=".84" stop-color="#efdab0" stop-opacity=".93"/><stop offset="1" stop-color="#edd4b0" stop-opacity="0"/></radialGradient>
    <radialGradient id="${p}-soft-shadow"><stop stop-color="#813611" stop-opacity=".36"/><stop offset="1" stop-color="#8c420c" stop-opacity="0"/></radialGradient>
    <radialGradient id="${p}-shine"><stop stop-color="#fffbc3" stop-opacity=".65"/><stop offset="1" stop-color="#fffcb8" stop-opacity="0"/></radialGradient>
    <linearGradient id="${p}-light" x2=".35" y2=".87">
      <stop stop-color="#fffed1"/><stop offset=".29" stop-color="#fff685" stop-opacity=".42"/>
      <stop offset=".69" stop-color="#fff28b" stop-opacity=".09"/><stop offset="1" stop-color="#a5682b" stop-opacity=".36"/>
    </linearGradient>
    <linearGradient id="${p}-throat" x2="0" y2="1"><stop stop-color="#200e13"/><stop offset=".61" stop-color="#32141c"/><stop offset="1" stop-color="#67332c"/></linearGradient>
  </defs>
  ${sides.map(s=>feet(p,s)).join('')}
  <g id="${p}-body">
    <path id="${p}-coat" d="${contour([0,0])}" fill="url(#${p}-skin)" stroke="${ink}" stroke-width=".85" stroke-opacity=".9"/>
    <path id="${p}-rim" d="${contour([0,0])}" stroke="url(#${p}-light)" stroke-width="1.55" transform="translate(0 -.95) scale(.974 .977)"/>
    <ellipse id="${p}-chin" rx="23" ry="13.5" fill="url(#${p}-soft-shadow)"/>
    <ellipse id="${p}-brow" rx="12" ry="5.3" fill="url(#${p}-shine)"/>
    <g id="${p}-bib-shift">
      <ellipse cx=".1" cy="-25" rx="30.6" ry="21.5" fill="url(#${p}-apron)" opacity=".96"/>
      <path d="M-28-22C-26-36-12-44-1-44C13-44 26-34 28-21C28-9 17-6 0-6C-15-6-29-10-28-22Z" fill="url(#${p}-bib)" opacity=".19"/>
      <ellipse cx="-9" cy="-38" rx="14" ry="5" fill="url(#${p}-shine)" opacity=".42"/>
      <ellipse id="${p}-palm-shadow" cx="0" cy="-12.7" rx="19" ry="9.5" fill="url(#${p}-soft-shadow)" opacity="0"/>
    </g>
    <g id="${p}-face">
      <path id="${p}-unhappy" d="M-14-4q3 .2 6-2.5M8-6.5q3 2.7 6 2.5" fill="none" stroke="#7d581d" stroke-linecap="round" stroke-width="1.17" opacity="0"/>
      <g id="${p}-eyes">${eyes}</g>
      <path id="${p}-smile" d="M-8.2 9Q0 11.1 8.2 9Q0 13-8.2 9" fill="${palm}" stroke="${palm}" stroke-width=".3"/>
      <g id="${p}-joy" opacity="0">
        <path id="${p}-lids" d="M-14 1Q-10-4-5 1M5 1Q10-4 14 1" stroke="#3d281e" stroke-width="1.55"/>
        <g id="${p}-mouth">
          <path d="M-11.5 4.1C-5.5 5.6 5.9 5.6 11.5 4.1C10.8 16 7.4 23 0 23C-7.4 23-10.9 16-11.5 4.1Z" fill="url(#${p}-throat)" stroke="#693921" stroke-width=".86"/>
          <path d="M-9.9 5.05Q0 6.6 9.9 5.05L9.05 7.05Q8.25 7.75 7.05 7L6.83 6.55L6.52 7.28Q5.3 8.1 3.83 7.56L3.5 7.1L3.17 7.8Q1.5 8.4 0 7.7Q-1.9 8.4-3.45 7.51L-3.75 6.98L-4.07 7.46Q-5.6 8-6.93 7.14L-7.26 6.58Q-8.2 7.54-9.3 6.72Z" fill="#fff6db"/>
          <path d="M-6.2 18.9C-5.3 16-2 15.9-.3 17.2C2 15.6 5.2 16.4 6.2 18.9Q0 25-6.2 18.9" fill="#a85449" opacity=".72"/>
          <path d="M-7.25 15.3C-5.6 21.5 5.4 21.7 7.28 15.3C7 23.1-7 23.1-7.25 15.3Z" fill="#fff1d8"/>
        </g>
      </g>
    </g>
  </g>
  ${sides.map(side=>arm(p,side)).join('')}
  <g id="${p}-chuckle" opacity="0" pointer-events="none">
    <path d="M-14-4l-5-3M-10-9l-1-5M21 3l5-4" stroke="#fff5bd" stroke-width="2.15"/>
    <text transform="rotate(-12)" fill="#fff5c3" stroke="#693d24" stroke-width="2" paint-order="stroke" font-size="16" font-family="var(--art-font,serif)" text-anchor="middle">哈</text>
    <text id="${p}-echo" x="14" y="-5" fill="#fff5c3" stroke="#693d24" stroke-width="1.7" paint-order="stroke" font-size="13" font-family="var(--art-font,serif)" text-anchor="middle">哈</text>
  </g></g>`;
}

// Curl and uncurl the same fingers, including the thumb. In the pushing
// pose the fingertips just touch the tangent of the stone at local x=0.
function fingers(t){
  const length=11+4*t,knuckle=-2.3+2.3*t,thumb=-4+2*t;
  const top=-4+1.25*t,end=-1.55+1.95*t;
  const d=`M${-length} -3.5
    C-10-6-9-5-7-6 C-5 ${-6.8-t} ${thumb} ${-6.5-1.5*t} ${thumb} ${-5.8-1.1*t}
    Q${thumb} ${-4.7-.9*t} ${-4.2-1.4*t} ${-4.4+t}
    L${knuckle} ${top} C${knuckle+1.9} ${top-.1} ${knuckle+2} -1.1 ${end} -1
    C${end+1.8} -.7 ${end+1.4} 1.4 ${end} 1.73
    C${end+1.5} 2.8 ${end+.35} 4.3 -2.8 4.45
    C-1.8 6.5-6.4 6.9-9.7 5.6 Q${-length} 5 ${-length} 3 Q${-length+1.7} 0 ${-length} -3.5Z`;
  const creases=`M${end} -1Q-2.6-.2-5.4-.65 M${end} 1.73Q-3 2.6-6 2.1 M-2.8 4.45Q-4.5 4.93-7.2 4.28`;
  return {d,creases};
}

// One bent centreline gives the elbow a round outer edge even when the
// forearm doubles back. Stop just short of the wrist to leave fingers visible.
function sleeve({shoulder:a,elbow:b,wrist:c,palm}){
  const r=palm*Math.PI/180;
  const distance=Math.hypot(b[0]-c[0],b[1]-c[1]);
  const inset=Math.min(.6,4/Math.max(1,distance));
  const end=c.map((v,i)=>v+(b[i]-v)*inset-1.6*(i?Math.sin(r):Math.cos(r)));
  const toward=(p,t)=>b.map((v,i)=>v+(p[i]-v)*t);
  const d=`M${xy(a)}L${xy(toward(a,.91))}Q${xy(b)} ${xy(toward(end,.92))}L${xy(end)}`;
  const glow=`M${xy([a[0]-5,a[1]+1])}q.7-5.8 6.4-6.1`;
  return {d,glow};
}

export function createNaiwaAnimator(root,p='skin'){
  const find=id=>root.querySelector('#'+p+'-'+id);
  const figure=find('naiwa'),body=find('body'),face=find('face'),smile=find('smile'),eyes=find('eyes');
  const joy=find('joy'),mouth=find('mouth'),bib=find('bib-shift'),chuckle=find('chuckle');
  const coat=find('coat'),rim=find('rim'),lids=find('lids'),chin=find('chin'),brow=find('brow'),echo=find('echo');
  const palmShadow=find('palm-shadow'),pupils=[find('gaze-0'),find('gaze-1')],browLine=find('unhappy');
  const parts=sides.map(s=>Object.fromEntries(['leg','shin','foot','hand','digits','creases','socket','arm','edge','shade','glow'].map(k=>[k,find(s+'-'+k)])));
  const transform=(el,value)=>el.setAttribute('transform',value);
  const opacity=(el,t)=>el.setAttribute('opacity',Math.max(0,Math.min(1,t)));
  let lockedPhase=null;
  return (phase,extra=0,ground=null,ms=-1,still=false,portrait=false,fall=null,combat=null)=>{
    const laughing=ms>=0&&ms<LAUGH_MS;
    lockedPhase=laughing?(lockedPhase??phase):null;
    const pose=sampleNaiwa(phase,extra,ground,ms,still,portrait,lockedPhase??phase,fall,combat);
    const {angle,base,sx,sy,limbs,wrap,beat,belly,grin,rock,fold,head,breath}=pose;
    figure.dataset.laughing=String(laughing);
    transform(body,`${move(base)} rotate(${angle}) scale(${sx} ${sy})`);
    const d=contour(head);
    coat.setAttribute('d',d);rim.setAttribute('d',d);
    const [bx,by]=pose.bellyCenter;
    opacity(palmShadow,pose.hug);
    transform(bib,`translate(${bx} ${by}) scale(${.94+.06*wrap+.032*belly} ${1-.044*belly}) translate(0 20)`);
    const upset=fall?.drop||combat?.hurt||0,startle=fall?.surprise||0;
    const fx=head[0]+4.45*(1-wrap)-.9*grin;
    const fy=head[1]-72.5+4.4*upset-2.7*grin-1.12*rock;
    const roll=-6.4*fold-2.9*grin+2*rock+10*upset;
    transform(face,`translate(${fx} ${fy}) rotate(${roll}) scale(${.8+.2*wrap} 1)`);
    transform(brow,`translate(${head[0]-3.1} ${head[1]-80.5}) rotate(${roll-8})`);
    transform(chin,`translate(${fx+.8} ${fy+13+8.7*grin+2.3*beat}) rotate(${roll})`);
    opacity(chin,.32+.62*grin);
    // Lids take over as the pupils flatten. The jaw swings open on the
    // voiced peak and settles to a much smaller smile during the inhale.
    const squint=Math.max(0,Math.min(1,(grin-.31)*3.2));
    const blink=portrait||still||fall||laughing?0:Math.exp(-(((phase-.62)/.018)**2));
    const squish=combat?.45*combat.brace+.3*combat.crouch+.41*combat.hurt:0;
    const eyeH=Math.max(.06,1-grin*1.62-.94*blink-.33*upset+.14*startle-squish);
    transform(eyes,`scale(1 ${eyeH})`);
    for(const pupil of pupils)transform(pupil,`translate(${.89*(1-wrap)-.42*upset} ${.59*(1-wrap)+.83*upset-.84*startle})`);
    const frown=fall?.release||combat?.hurt||0;
    opacity(browLine,upset);
    const half=7.9-4*frown,curve=10.8-5.2*frown-1.3*upset;
    smile.setAttribute('d',`M${-half} 9 Q0 ${curve} ${half} 9 Q0 ${curve+1.75+5*startle} ${-half} 9Z`);
    opacity(eyes,1-squint);opacity(smile,1-squint);opacity(joy,squint);
    const crease=1-2.6*grin-1.8*beat+1.2*breath;
    lids.setAttribute('d',`M-14.4 1Q-10 ${crease} -5.6 1M5.6 1Q10 ${crease} 14.4 1`);
    const jaw=grin*(.68+.41*beat-.41*breath);
    transform(mouth,`translate(0 ${9-5*grin}) scale(${.84+.16*grin+.04*beat} ${jaw}) translate(0 -4)`);
    opacity(chuckle,portrait||still?0:grin*(.24+.72*beat)*(1-.95*breath));
    // Follow the crown even in the deep forward bend. The second glyph
    // lags the leading one, just like the soft belly.
    const [cx,cy]=pose.crown;
    transform(chuckle,`translate(${cx+4} ${cy-9-5*beat}) rotate(${14+4*rock}) scale(${.68+.14*beat})`);
    transform(echo,`translate(0 ${-3*belly}) rotate(8)`);
    opacity(echo,.6+.4*belly);
    limbs.forEach((arm,i)=>{
      const n=parts[i],{ankle,knee,hip,tilt,planted,point,palm}=arm;
      const leg=`M${xy(hip)} Q${xy(knee)} ${xy(ankle)}`;
      n.leg.setAttribute('d',leg);n.shin.setAttribute('d',leg);
      transform(n.foot,`${move(ankle)} rotate(${tilt})`);
      n.foot.dataset.planted=String(planted);
      const {d,glow}=sleeve(arm);
      // Fade only the seam at the shoulder. Follow the upper arm as it swings.
      const axis=Math.atan2(arm.elbow[1]-arm.shoulder[1],arm.elbow[0]-arm.shoulder[0])*180/Math.PI-90;
      transform(n.socket,move(arm.shoulder)+' rotate('+axis+')');
      n.edge.setAttribute('d',d);
      n.arm.setAttribute('d',d);n.glow.setAttribute('d',glow);
      n.shade.setAttribute('d',d);
      const hand=fingers(arm.wrap);
      n.digits.setAttribute('d',hand.d);
      n.creases.setAttribute('d',hand.creases);
      transform(n.hand,`${move(point)} rotate(${palm})`);
    });
  };
}
