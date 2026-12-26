import {cragArt} from './crag-art.js';

// All plates look downhill, with the ground at y=94. They may appear in a
// scene and a codex at once, so there are no shared SVG fragment identifiers.
const tribes = {
  moss:  ['#132f31','#284747','#457362','#92b755','#e3eca1','#7beac4'],
  ember: ['#482033','#86253a','#c64032','#ff822c','#fff099','#ffc744'],
  frost: ['#223254','#435981','#6a98c6','#9cdeef','#fffdf5','#64fffb'],
  star:  ['#201937','#382563','#67449c','#b198ed','#ffe2ec','#ff9ec5']
};
const enamel = {
  hill:'#ffc763',taishan:'#7aedde',huangshan:'#ffe284',huashan:'#ff9862',emei:'#f7b8df',
  fuji:'#ffaca8',alpine:'#a1f6ff',puncak:'#8be9ab',snow:'#c7d9ff',savanna:'#ffbd4c',
  denali:'#9dffe7',aconcagua:'#ff9c60',everest:'#fbfaca',mars:'#ff8546',asteroid:'#c8a2ff',
  city:'#f577ce',babel:'#ffb344',library:'#86d8ba','endless-library':'#ffdf70',
  'memory-archive':'#ff9987',cosmos:'#9aaaff','universe-spine':'#fff194'
};
const cream='#fff6cc',gold='#f7ba50',bronze='#a75d36',white='#fffef4';
const plate=(d,c,s='none',w=2.1)=>`<path d="${d}" fill="${c}" stroke="${s}" stroke-width="${w}"/>`;
const pen=(d,s,w=1.2)=>plate(d,'none',s,w);
const dot=(x,y,r,c)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
const at=(x,y,s,art)=>`<g transform="translate(${x} ${y}) scale(${s})">${art}</g>`;
const group=(name,art)=>`<g class="trial-${name}">${art}</g>`;
const mirror=art=>`<g transform="translate(100 0) scale(-1 1)">${art}</g>`;
const flare=(x,y,r,c=white)=>at(x,y,r,plate('M0-1Q.1-.12.82 0Q.1.12 0 1Q-.11.1-.82 0Q-.1-.1 0-1Z',c));
function gem(x,y,r,c,ink){
  return at(x,y,r,plate('M0-1L.75 0 0 1-.75 0Z',gold,ink,.24)
    +plate('M0-.68L.47 0 0 .66-.48 0Z',c)+plate('M0-.62V.05L-.46 0Z',white));
}
function guard(p){
  // The two broad blades frame a smaller crowned spirit. Each blade's
  // inscription is cut against the shadow face so it reads at small sizes.
  const {ink,dark,accent}=p;
  const blade=plate('M25 85L8 68 12 67 3 42 8 44 5 18 20 31 21 25 29 43 27 75Z',gold,ink)
    +plate('M7 23L19 39 17 45 13 38 17 58 10 50 21 69 12 67 24 82 28 57 22 32 20 38Z',dark)
    +plate('M7 23L9 42 14 52 10 35 16 41Z',cream)+gem(15,48,6,accent,ink)
    +pen('M13 57L21 66M8 31L14 40',accent,1.6);
  return group('blade',blade)+mirror(group('blade',blade));
}
function lesser(p,mini){
  const sprite=cragArt(p.kind,mini);
  const body='<g class="crag-art">'+sprite.slice(sprite.indexOf('>')+1,-6)+'</g>';
  return mini?guard(p)+at(6,11,.88,body)+group('spark',flare(9,20,5)+flare(89,41,4,p.accent)):body;
}
// The elemental accent is revealed only during the actual attack. Its
// leading edge sits on the uphill side of the projectile at release.
function attackMark(p){
  const cut={
    moss:'M44 22Q9 36 -5 75L-4 60 -15 73Q2 29 44 22Z',
    frost:'M-17 70L17 47 12 56 32 53 8 66 10 62Z M-9 53L7 41 3 49Z',
    ember:'M-17 70Q-13 39 19 23L8 39 25 31Q3 51 -17 70Z M-18 55L-11 30 -7 39Z',
    star:'M13 22Q10 46 -16 54Q4 54 9 78Q8 55 34 43Q10 48 13 22Z'
  };
  return group('swing',plate(cut[p.kind],p.core,cream,1.2)+flare(1,56,7)+flare(21,38,4,p.accent));
}
const guardians={};
function render(kind,tier,theme,still){
  kind=typeof kind==='string'&&Object.hasOwn(tribes,kind)?kind:'moss';
  tier=tier==='boss'||tier==='mini'?tier:'normal';
  const [ink,dark,mid,bright,light,core]=tribes[kind];
  const accent=typeof theme==='string'&&Object.hasOwn(enamel,theme)?enamel[theme]:core;
  const final=kind==='star'&&theme==='universe-spine';
  const p=final?{kind,ink:'#291335',dark:'#601852',mid:'#ab4382',bright:'#ef89a7',light,core:'#ffe39c',accent,final}
    :{kind,ink,dark,mid,bright,light,core,accent,final};
  const art=tier==='boss'?guardians[kind](p):lesser(p,tier!=='normal');
  const warning='<g class="trial-charge" opacity="0">'+pen('M6 60A45 45 0 0 1 94 40M95 53A45 45 0 0 1 82 82M17 81L8 73',gold,2.8)
    +pen('M1 52L14 47 3 40M97 35L85 43 99 48',cream,2.4)+flare(11,58,7,gold)+flare(84,16,6)+'</g>';
  return `<svg xmlns="http://www.w3.org/2000/svg" class="trial-art trial-art-${kind} trial-art-${tier}${still?' trial-art-still':''}" aria-hidden="true" focusable="false" viewBox="-4 -4 108 108" stroke-linejoin="round" stroke-linecap="round" stroke="none">${warning}${group('body',art)}${still?'':attackMark(p)}</svg>`;
}
export function trialArt(kind,tier,theme){return render(kind,tier,theme,false);}
export function trialPortrait(kind,tier,theme){return render(kind,tier,theme,true);}

// The archaic sun disc is carried by every chapter guardian. Broken arcs let
// the landscape show through. The enamel is hand picked for each mountain.
function nimbus(p) {
  const ticks=Array.from({length:16},(_,i)=>
    `<g transform="rotate(${22.5*i} 50 46)">`+
      (i%4===0?gem(50,6,4.3,p.accent,p.ink):pen('M50 4V9',i%2?gold:cream,i%2?1:2))+'</g>').join('');
  return group('halo',
    '<circle cx="50" cy="46" r="40" fill="none" stroke="#352336" stroke-opacity=".7" stroke-width="3.8"/>'+
    '<circle cx="50" cy="46" r="40" fill="none" stroke="#f6c158" stroke-width="1.55"/>'+
    '<circle cx="50" cy="46" r="36" fill="none" stroke="#ffe89c" stroke-dasharray="21 7.27" stroke-width="1.2"/>'+ticks);
}
function iris(x,y,s,p){
  return at(x,y,s,plate('M-7-3Q-1 1 8-6Q6 2 1 4Q-4 5-7-3Z',p.core,p.ink,1.6)
    +plate('M0-1L4-3 2 3 1 3Z',p.ink)+dot(-1.5,.1,1.5,white));
}

// A guardian lion with a wind-bent pine growing out of its carapace.
guardians.moss = p=>{
  const {ink,dark,mid,bright,light,accent,core}=p;
  const rock=(d,c=mid)=>plate(d,c,ink,2.2);
  const pine=group('mane',
    rock('M71 42L54 36 61 28 59 24 50 22 40 18 50 16 57 18 61 16 56 7 65 11 68 19 63 22 68 28 80 21 78 27 68 32Z','#98613c')
    +pen('M62 14L65 19 62 21M66 28L62 31 61 34M68 31L77 26M51 20L58 20',gold)
    +rock('M23 22Q25 16 32 16Q33 10 40 12Q43 7 50 9Q55 0 65 6Q75 4 81 14L75 15 78 18 58 16 55 20 46 19 43 23Z',mid)
    +plate('M27 20L35 15 40 16 46 10 52 11Q57 3 65 8Q73 5 78 13L68 11 67 14 53 13 51 17 42 16 40 19Z',bright)
    +pen('M32 18L38 16M45 13L51 12M54 10L59 7 65 8',light,1.5)
    +rock('M70 25Q75 16 83 20Q91 17 96 27L87 26 84 29Z',mid)
    +plate('M74 23Q78 19 82 22Q90 19 93 25L82 23 80 25Z',bright));
  const paw=plate('M-13-12L9-18 16-4 12 6 6 7 3 6-1 8-16 8-18 4Z',mid,ink,2.3)
    +plate('M-15 2L-8-9 1-14 9-16 6-8-1-3Z','#829982')
    +plate('M-7 6L1-3 6-8 11-9 15-3 11 5 1 6Z',dark)
    +plate('M-18 8Q-18 2-13 0L-10 0-12 7ZM-8 8Q-8 2-4 1L0 1-3 8ZM2 7L5 2 9 0 8 6Z',cream,ink,1.5);
  const shell=rock('M27 71L29 43 50 26 62 32 68 26 79 35 85 31 94 52 88 76 72 84 41 87Z',dark)
    +plate('M50 29L55 39 64 39 68 28 79 36 67 53 58 63 40 59ZM81 39L85 34 90 46 84 59 72 57Z',mid)
    +plate('M67 29L75 35 67 34 61 39ZM81 40L85 34 86 42ZM46 34L51 28 54 33Z',bright)
    +pen('M77 37L71 39 66 49M81 43L86 40M39 38L47 30',light,1.4)
    +at(30,84,1,paw)+at(86,81,.66,paw);
  const arm=rock('M64 54L81 45 96 57 96 74 85 86 63 86 54 76Z',mid)
    +plate('M66 54L81 47 91 55 80 54 69 64 66 76 58 73Z','#9baa89')
    +plate('M94 57L95 74 81 83 65 83 76 73 87 70 85 62Z',dark)
    +pen('M62 67L74 54 80 54M90 60L87 69 79 73 81 66 86 64',ink,2)
    +gem(80,61,9,accent,ink)+at(72,86,1,paw);
  const head=group('breath',
    rock('M23 37Q7 36 8 46L3 52 9 56Q1 67 14 73L12 79 25 78 34 87 46 81 52 84 57 75 67 72 63 64Q76 58 67 48L71 43 62 40 60 34 42 30Z',mid)
    +plate('M8 62L18 66 20 75 27 72 38 79 51 73 57 66 49 69 39 69 18 57ZM48 51L60 41 66 49 60 54 64 59 53 64Z',dark)
    +rock('M15 48Q3 33 9 21Q15 36 31 34L26 48Z',gold)
    +plate('M9 26L12 39 20 46 26 40Q16 41 9 26Z',bronze)
    +rock('M43 38Q57 36 68 18Q68 40 51 49Z',gold)
    +plate('M47 39Q60 37 66 23L60 37 52 43Z',cream)
    +rock('M12 48L28 36 48 38 56 50 49 62 51 71 38 80 21 75 18 67 9 65Z','#738673')
    +plate('M11 56L15 46 25 47 28 51 40 45 54 45 45 62 41 70 34 74 21 72 17 60Z',ink)
    +plate('M14 53L7 46 18 46 24 49 28 52 24 53ZM32 51L44 42 60 42 49 49Z',gold,ink,1.45)
    +group('eyes',at(20,56,.7,mirrorEye(p))+iris(40,55,1.07,p))
    +rock('M9 45Q12 33 20 34Q25 26 34 30Q41 21 51 31Q60 29 61 40L51 38 40 44 32 42 27 48 19 41Z',mid)
    +plate('M12 42L15 36 22 36Q26 28 36 33Q42 24 51 33L57 34 50 35 49 38 36 39 29 43 23 38Z',bright)
    +pen('M17 36H23L29 32 34 33M40 30Q46 27 51 33',light,1.5)
    +gem(29,41,9,accent,ink)
    +rock('M18 61L25 58 34 59 46 59 42 65 34 67 29 71 22 67 13 68Z','#a5b599')
    +plate('M21 61Q28 59 33 62L27 66 22 65Z',ink)
    +plate('M17 67L20 68 23 75 18 72ZM35 68L43 65 39 76Z',cream,ink,1.3)
    +pen('M54 50L60 49 61 52 58 56 54 54 56 52M55 67L61 62M37 78L43 75',core,1.8)
    +plate('M30 79L35 88 43 80Z',gold,ink,1.7));
  return nimbus(p)+pine+shell+group('gauntlet',arm)+head+group('spark',flare(67,20,5)+flare(29,38,5)+flare(78,59,4));
};
function mirrorEye(p){return '<g transform="scale(-1 1)">'+iris(0,0,1,p)+'</g>';}


// The trailing wing is deeper in value than the primary flight feathers.
guardians.ember=p=>{
  const {ink,dark,mid,bright,light,accent}=p;
  const edge=(d,c)=>plate(d,c,ink);
  const wing=group('wing',
    edge('M43 57Q48 31 64 26Q70 23 72 9L78 24Q88 23 95 6Q100 20 89 35L98 30Q95 48 80 53L90 54Q82 67 63 66L66 73 46 70Z',mid)
    +plate('M49 55Q53 35 68 31L72 18 76 30Q87 28 95 12Q93 36 67 41L79 42 94 35Q88 50 64 50L75 58 84 56Q76 65 57 61Z',bright)
    +plate('M52 54Q53 43 68 34L72 26 72 33 86 28 69 39ZM66 48L86 42 76 48ZM57 56L71 59 62 60Z',light)
    +edge('M43 61L60 43 57 51 71 47 62 58 56 56 52 66Z',dark)
    +pen('M53 56L60 51M62 46L76 39M75 33L86 28',gold,1.8));
  const head=group('breath',
    edge('M22 24Q22 15 33 5L32 16Q43 4 50 7Q39 15 40 21L56 16 47 26Q56 27 60 40L49 36 55 45 47 44Q52 54 67 64L55 81 34 84 30 76 19 74 23 65Q18 55 24 42L13 45Q7 31 22 24Z',mid)
    +plate('M17 37L19 30 29 22 29 14 32 23 42 14 36 26 47 23 36 30 46 31 37 44 36 58 48 69 54 64 51 77 35 76 26 66 31 48 25 42Z',bright)
    +plate('M24 65L30 54 31 46 36 40 33 59 40 70 46 72 36 74Z',light)
    +edge('M11 33L26 31 43 25 36 37 23 39 20 44Z',dark)
    +group('eyes',iris(23,35,.88,p))
    +edge('M15 36Q8 36 4 48L13 44 20 45 25 41Z',gold)
    +plate('M8 43L13 38 20 40Z',light)
    +pen('M12 32L23 30 40 24M43 32L36 40M28 58L26 62',cream,1.6)
    +pen('M39 60L43 62 48 57M44 65L48 66 52 62M47 71L51 72 55 68',gold,1.6)
    +edge('M26 50L39 47 49 42 46 53 35 60Z',gold)+gem(37,53,6,accent,ink));
  return nimbus(p)
    +group('farwing',edge('M34 58Q9 47 5 17L15 28 14 10 37 39Z',dark)
      +plate('M11 30L25 46 19 40Z',bright))
    +group('tail',edge('M47 69Q75 65 93 49Q95 64 75 72L96 69Q90 87 67 84L79 92 58 89 44 81Z',mid)
      +plate('M52 73L76 66 88 59 74 75 92 72Q81 86 57 79L68 87 48 79Z',bright)
      +pen('M62 77L78 78 84 76M62 72L72 70',light,2.3))
    +edge('M31 72L39 77 32 88 19 89 13 94 14 87 25 84ZM46 77L53 78 58 92 51 89 46 94 40 93 48 86Z',gold)
    +edge('M17 88L29 85 26 89 19 92 19 94 17 92ZM45 91L49 86 55 90 55 94 51 92 48 94 48 91Z',light)
    +wing+head+group('spark',flare(77,27,6)+flare(84,74,5,light)+flare(36,53,4));
};
guardians.frost=p=>{
  const {ink,dark,mid,bright,light,accent}=p;
  const ice=(d,c=bright)=>plate(d,c,ink,1.9);
  const antler=ice('M35 43L30 35 18 30 10 19 13 7 16 18 21 22 22 11 26 26 33 29 31 20 25 8 36 16 40 7 39 22 44 31 39 43Z')
    +plate('M14 18L24 27 33 30 27 31 21 29ZM33 19L36 22 38 16 37 24 42 31 36 36Z',light);
  const front=group('breath',antler
    +ice('M32 43L45 22 49 8 53 18 64 4 61 18 56 23 67 20 76 9 73 25 60 31 50 32 43 47Z')
    +plate('M35 43L47 23 50 14 51 24 60 14 56 21 49 28 65 24 71 20 66 26 48 31 41 43Z',light)
    +ice('M13 46L5 28 24 36 42 36 60 29 51 46 63 62 55 61 64 71 53 70 49 81 39 76 34 84 27 72 19 71 23 60Z',light)
    +plate('M9 33L17 39 14 42ZM41 44L55 33 49 43 43 45ZM32 61L48 49 47 58 54 57 41 67 54 64 48 72 40 70 36 77Z',mid)
    +ice('M15 42L30 33 43 38 45 47 32 56 28 63 14 66 6 59 15 50Z',light)
    +plate('M17 43L27 37 41 40 33 44 26 51 26 58 14 61 23 53Z',bright)
    +plate('M8 59L16 57 17 61 12 63Z',ink)
    +plate('M20 47L39 41 30 53 24 53Z',dark)
    +group('eyes',iris(27,48,.78,p))+gem(21,41,6,accent,ink)
    +pen('M25 67Q40 71 55 50',gold,3.5)+gem(36,68,7,accent,ink));
  return nimbus(p)
    +ice('M32 49Q47 53 73 45L96 31 91 44 97 41 86 59 78 69 89 89 77 89 65 69 53 69 36 90 26 91 35 69Z',mid)
    +ice('M34 53L66 45 85 46 90 60 80 78 84 92 69 93 70 83 67 69 51 69 47 87 43 94 31 94 38 86 34 70Z',light)
    +plate('M51 67L63 54 83 48 81 58 73 62 86 60 76 75 78 87 71 86 71 80 66 67ZM40 81L47 72 42 90 34 93Z',bright)
    +plate('M34 93L40 88 45 89 43 93ZM69 92L72 87 80 87 82 92Z',dark)
    +group('mane',ice('M54 51L68 32 67 42 87 20 83 39 94 34 79 51 62 59Z'))
    +pen('M62 52L81 30 77 42 69 49 83 42',light,2)
    +gem(72,51,9,accent,ink)+front+group('spark',flare(72,19,7)+flare(32,20,6)+flare(70,50,5));
};


// The final dragon wears a crown of folded leaves from the last book.
// Its smaller celestial counterpart bears a crescent and orbiting fragments.
guardians.star=p=>{
  const {ink,dark,mid,bright,light,core,accent,final}=p;
  const scale=(d,c=mid)=>plate(d,c,ink,2);
  const wing=final
    ?scale('M51 52L74 9 77 29 95 13 89 37 98 34 78 55 59 65Z',gold)
      +plate('M60 46L72 17 71 33 64 46 90 22 84 36 68 51 90 39 78 51 58 62Z',cream)
      +pen('M64 53L84 32M72 40L85 27M69 54L79 47M65 37L70 27',bronze)
    :scale('M56 66L61 29 69 33 87 12Q80 26 92 30L96 46Q82 41 80 57L69 51Z',mid)
      +plate('M62 50L73 33 84 22 84 31 89 32 92 42Q84 39 79 52L68 47Z',dark)
      +pen('M64 50L85 18M78 48L80 25',bright,1.5);
  const tail=group('tail',
    pen('M42 73C86 103 99 60 73 61C53 62 76 94 91 72',ink,15)
    +pen('M42 73C86 103 99 60 73 61C53 62 76 94 91 72',mid,11)
    +pen('M47 72C80 91 92 59 73 59C58 62 74 85 88 73',bright,3)
    +pen('M67 80L71 85 74 80M79 77L83 80 85 75M85 67L89 69',core,1.7)
    +scale('M83 77L84 63 89 67 96 54 96 75 86 84Z',gold)+flare(91,69,5));
  const head=group('breath',
    scale('M21 37L9 15 26 23 34 29Z',gold)
    +scale('M18 35L33 19 54 28 65 23 61 34 72 32 61 48 70 49 56 57 57 68 37 61 24 67 17 60 8 60 4 50Z')
    +plate('M7 49L24 31 36 28 49 30 57 28 44 40 59 38 38 54 29 50 21 57Z',bright)
    +plate('M5 51L12 49 16 52 26 51 41 44 35 55 27 61 14 56 7 57ZM44 57L61 43 54 51 60 50 52 55 52 61Z',ink)
    +plate('M13 56L18 57 16 62ZM24 54L31 52 27 60Z',cream)
    +scale('M14 39L24 38 43 33 34 45 21 46Z',dark)
    +group('eyes',iris(26,41,.98,p))
    +scale('M23 35L43 22 43 11 48 18 65 4 59 20 44 30Z',gold)
    +plate('M26 34L46 23 60 11 56 20 43 28Z',cream)
    +gem(19,33,6,accent,ink)+pen('M9 53Q-2 67 11 72Q24 75 22 67Q21 63 17 68M17 56Q13 61 22 64 35 68 27 78',gold,1.6)
    +pen('M44 45L51 41M46 50L54 45M41 49L43 47',light)
    +pen('M39 51L46 54 53 48M40 54L45 57 52 54',dark,1.3));
  const crown=final
    ?scale('M14 31L11 10 22 18 29 4 36 17 45 8 40 25 24 34Z',gold)
       +plate('M14 15L21 22 18 26ZM29 9L32 19 26 23ZM37 20L42 15 40 21Z',cream)+gem(29,22,6,core,ink)
    :scale('M15 24Q21 17 28 18Q18 24 31 34Q18 33 15 24Z',gold)+flare(29,24,5);
  return nimbus(p)+group('wing',wing)+tail
    +scale('M47 35Q83 43 70 68Q65 81 46 87L36 94 37 87 20 87 29 78 43 76Q58 69 42 62L32 58Z',mid)
    +plate('M63 46Q81 63 51 80L38 83 49 73 59 66 50 56Z',dark)
    +plate('M43 60Q67 70 38 82Q74 74 60 55L55 50 52 61Z',core)
    +pen('M54 70L60 68M53 75L58 73M62 46L65 54',light,1.7)
    +group('snout',head+crown)
    +scale('M59 60L55 74 44 77 38 85 53 84 47 91 61 88 67 76 72 80 71 69Z',bright)
    +plate('M42 82L49 77 53 79ZM52 88L57 82 60 86Z',cream)
    +gem(63,74,6,accent,ink)
    +group('spark',flare(78,40,6)+flare(50,18,4)+flare(18,32,4));
};
