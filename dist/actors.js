// Shared with the short film 山顶之约. Native Canvas 2D and Path2D.
// Silhouettes in a shared local space: the ground is y=0, all heights in thousandths.
// actor(ctx,kind,x,y,height,seconds,{pose,amount,phase,flip,sky,talk,crown})
// Walk .72h or push .66h per phase. Boulder (1.05h,-.525h), radius .525h.
// To come to rest use phase = walkEnd - remainingDistance/(.72*h),
// walkEnd = N+.4, walkWeight fading from 1 to 0 in the final .22 cycle.
// In an offer/point pose this lets the feet finish while the hands rise.
// footOffset(localX) returns local ground Y in the same 1000-unit space.
// headTilt is a local angle in radians. gear tints only the clothing trim.
// For a continuous cut from push to fall, hold the last walking phase during the fall.
// Point up with sky:true. Bound and strike use the amount parameter from 0 to 1.

const paths=new Map(), {cos,sin,sqrt,atan2,hypot,PI}=Math, TAU=2*PI;
const mix=(a,b,k)=>a+(b-a)*k,cl=x=>Math.max(0,Math.min(1,x)),ease=x=>(x=cl(x),x*x*(3-2*x));
const point=(a,b,p)=>a.map((v,i)=>mix(v,b[i],p));
const ink='#241c24', bronze='#bd7d40', gold='#f6c66d',sun='#ffe5a1',bone='#f2d6a2';
const tunics={
  hermes:['#3c2730','#735040','#c68443','#f2c47c','#fff4cc'],
  king:['#471f26','#75282b','#b5402c','#e27836','#ffc470'],
  death:['#0d1721','#182538','#2c3f51','#485468','#b58d66'],
  ares:['#321520','#671e2a','#99342d','#d2552b','#fdb85e'],
  queen:['#552e3c','#9b4941','#d88755','#f4c889','#fff2c5'],
  hades:['#1c182d','#382338','#572843','#88465b','#da9b68'],
  zeus:['#162138','#324458','#607e94','#b6cfda','#fff3cc'],
  river:['#172935','#22424a','#326969','#6a9e8c','#ebda98']
};
const flesh=['#4b2729','#874435','#c27346','#eaa564','#ffe0a0'];
const hair=['#161820','#332326','#58362c','#965e3d'];
export function actor(c,kind='king',x=0,y=0,h=500,t=0,opt={}){
 const hermes=kind==='hermes',hero=kind==='king', queen=kind==='queen',river=kind==='river',death=kind==='death',ares=kind==='ares',hades=kind==='hades';
 const zeus=kind==='zeus',gear=opt.gear||{},force=hero&&opt.pose==='push'?opt.combat:null;
 const robe=queen||river||death||hades, pose=opt.pose||'idle', push=pose==='push', walk=pose==='walk',bound=pose==='bound',
   amount=cl(opt.amount??1), fall=pose==='fall'?ease(amount):0, kneel=pose==='kneel'?ease(amount):fall,
   loading=push||pose==='fall', bent=loading?1-fall:0,
   pace=loading?0:cl(opt.walkWeight??(walk?1:0)),
   clock=opt.phase??(pose==='fall'?0:t/(push?1.2:1)), phase=clock-Math.floor(clock),
   remaining=opt.walkEnd==null?Infinity:Math.max(0,opt.walkEnd-clock),
   air=sin(t*2.84),wind=sin(t*2.17+.7),step=sin(phase*TAU),
   strike=zeus&&pose==='strike'?amount:0,
   gather=ease(strike/.39)*(1-ease((strike-.44)/.18)),
   cast=ease((strike-.43)/.19)*(1-ease((strike-.69)/.31));
 const [d,m,r,l,a]=tunics[kind]||tunics.king;
 const [sh,sm,sk,hi,rim]=death?['#14212a','#343543','#71605a','#bc986a','#ffcb72']:queen?['#643431','#b05b45','#df925e','#ffce92','#fff3c7']:river?['#402932','#83534b','#b87b51','#e4ad75','#ffe9b2']:flesh;
 const [i0,i1,i2,i3]=zeus?['#29344a','#8594aa','#d6e0e4','#fff8e3']:river?['#4b4241','#81705a','#c7b689','#f6dfaf']:death?['#0b131e','#102031','#273647','#786354']:hair;
 c.save();c.translate(x,y);c.scale((opt.flip?-h:h)/1000,h/1000); c.lineCap='round';c.lineJoin='round';
 function begin(x=0,y=0,theta=0,sx=1,sy=sx){c.save();if(x||y)c.translate(x,y);if(theta)c.rotate(theta);if(sx!==1||sy!==1)c.scale(sx,sy)}
 function end(){c.restore()}
 function fill(path,f,s,w=3.6){
   if(f){c.fillStyle=f;c.fill(path)}
   if(s){c.strokeStyle=s;c.lineWidth=w;c.stroke(path)}
 }
 function p(str,f,s,w){let path=paths.get(str);if(!path){path=new Path2D(str);paths.set(str,path)}fill(path,f,s,w)}
 function q(str,s,w=2){p(str,null,s,w)}
 function pol(ar,f,s,w,close=true){let path=new Path2D;for(let z=0;z<ar.length;z+=2){if(z===0)path.moveTo(ar[z],ar[z+1]);else path.lineTo(ar[z],ar[z+1])}if(close)path.closePath();fill(path,f,s,w)}
 function ln(ar,s,w){pol(ar,null,s,w,false)}
 function dot(x,y,rx,ry,f,s,w){let b=new Path2D;b.ellipse(x,y,rx,ry,0,0,TAU);fill(b,f,s,w)}
 function gem(x,y,size){begin(x,y,0,size/25);dot(0,0,25,25,ink,bronze,3);dot(0,0,20,20,bronze,sun,2);
   p('M0 -20 6 -6 20 0 6 6 0 20 -6 6 -20 0 -6 -6Z',ink);dot(0,0,5,5,'#92af93',sun,2);
   q('M-20 -5Q-18 -20 1 -21',sun,3);end()}
 function curls(x,y,scale,ang=0){begin(x,y,ang,scale);p('M-14 -1Q-11 -20 7 -12C19 -9 17 5 9 10Q-3 19 -15 10Q-21 5 -14 -1Z',i1,i0,2.4);
   p('M-14 -1Q-9 -16 4 -11L12 -8Q-6 -11 -14 5Z',i2);q('M-14 -2Q-6 -15 6 -10',i3,1.6);
   q('M4 -4Q-5 -3 -3 4Q1 11 7 4',i0,2.8);end()}
 function leaf(x,y,ang,k){begin(x,y,ang,k);p('M0 0Q-5 -19 16 -34Q18 -9 0 0Z',bronze,ink,1.6);p('M0 0Q1 -15 16 -34L8 -11Z',gold);q('M2 -8 15 -33',sun,1.5);end()}
 // Small trailing wings belonging to the travelling god.
 function pinion(x,y,theta,size){
   begin(x,y,theta+.07*sin(5*t),size);
   p('M-1 15Q-29 26 -53 6L-47 2 -77 -2 -68 -8 -101 -19 -85 -21Q-118 -40 -120 -71C-83 -47 -42 -53 -22 -24Q8 -12 -1 15Z',bronze,ink,4.5);
   p('M-11 8 -39 10 -33 5 -61 -1 -57 -5 -85 -15 -70 -13 -93 -29 -110 -55 -64 -37 -30 -32 -19 -14Z',gold);
   p('M-109 -58Q-80 -42 -40 -41L-71 -37 -35 -21 -80 -34 -42 -13 -63 -19 -37 -3 -89 -21 -69 -23 -95 -34Z',sun);
   q('M-102 -51 -69 -34 -37 -26M-81 -30 -41 -13M-57 -10 -24 2',bronze,2.8);
   gem(0,0,18);end()
 }
 function caduceus(x,y){
   begin(x+28,y,.06*wind);
   p('M-10 -345H10L7 273 0 306 -8 275Z',bronze,ink,4);
   q('M3 -322 3 276',gold,4);
   dot(0,-338,16,16,gold,ink,4);dot(4,-342,8,8,sun);
   for(let side of [-1,1]){
     begin(0,0,0,side,1);
     pinion(-14,-305,.22,.87);
     q('M0 -87Q-62 -120 0 -153Q80 -203 0 -237Q-82 -263 -20 -296',ink,18);
     q('M0 -87Q-62 -120 0 -153Q80 -203 0 -237Q-82 -263 -20 -296',bronze,12);
     q('M-11 -103Q-54 -119 1 -157Q68 -204 4 -235M-16 -247Q-54 -260 -22 -292',gold,5);
     p('M-39 -287Q-38 -312 -8 -296L-14 -283 -23 -279Z',gold,ink,3);dot(-22,-292,3,3,ink);
     end()
   } end()
 }
 function blade(x,y,angle){
   begin(x,y,angle);
   p('M-80 -11H77V11H-80L-93 0Z',bronze,ink,4);gem(-75,0,14);
   p('M40 -25Q105 -19 150 -27L244 -34 350 0 244 32 139 21 40 25Z','#b5bfc0',ink,5);
   p('M55 -4 247 0 350 0 244 29 139 19 55 23Z','#48576d');
   p('M50 -21 191 -25 247 -28 340 -2 229 -10 106 -4Z','#e9dec3');
   q('M49 -20 146 -25 244 -32 342 -1 M84 16 167 18 243 22',sun,4);
   q('M44 1 233 -1 289 0',ink,3);
   p('M24 -47 46 -53 64 -39 54 -28 53 27 64 41 46 52 24 45 33 29 33 -29Z',bronze,ink,4);
   q('M34 -40 45 -44 56 -38M43 -26 41 29 52 40',gold,5);gem(46,0,15);
   end()
 }
 // The thunderbolt is a double-ended Greek sceptre held edge-on in the fist.
 // Its wings and electric glass share the palette of the diadem and aegis.
 function thunderbolt(x,y,angle){
   begin(x,y,angle);
   p('M-76 -14H76V14H-76Z',bronze,ink,5);
   q('M-65 -7H65',sun,4);
   for(const side of [-1,1]){
     begin(0,0,0,side,1);
     p('M47 -19 123 -34 97 -6 217 -19 133 17 140 -1 54 21Z',gold,ink,5);
     p('M65 -13 112 -27 83 0 198 -15 119 7 127 -10 59 10Z','#f8fff8');
     p('M46 -24 93 -51 87 -33 136 -53 109 -28 51 -4Z',bronze,ink,4);
     q('M50 -18 85 -43 81 -29 122 -44',sun,4);
     p('M43 7 101 21 96 10 132 30 79 25 83 37 42 25Z',gold,ink,4);
     p('M33 -24 53 -30 63 0 49 28 35 24Z',bronze,ink,3);
     q('M35 -21 52 -25 57 -5M39 21 50 20',sun,5);
     dot(49,0,10,14,'#275d76',ink,3);dot(52,-4,5,6,'#dbffff');
     end();
   }
   end();
 }
 function eye(){
   p('M18 -12 26 -19 50 -16 51 -10 33 -10 24 -7Z',i0);
   p('M31 -6 48 -8 46 -1 39 1Z',bone);dot(44,-5,3.9,4.8,i0);
   q('M27 -4 33 -8 49 -9M35 3 44 5',ink,2.4);
   if((t+1.12)%4.6<.11||bound&&amount>.8||pose==='fall'&&amount>.42)p('M26 -6 50 -9 47 3 34 3Z',sm,ink,2.5);
   q('M14 -3 26 0M17 1 24 3',sm,1.5); q('M11 18 15 12 M13 22 19 14 M18 22 23 17',sh,1.3)
 }
 function head(){
   if(zeus){
     // Long silver curls behind the profile keep the lightning diadem legible.
     begin(-10,-18,.03*wind-.13*cast);
     p('M27 -62Q-54 -140 -116 -22L-103 7 -133 35 -108 33 -132 68 -100 63 -116 99 -52 73 -66 96 -18 66 18 -18Z',i1,i0,5);
     p('M-98 -18Q-62 -87 -8 -67L-46 -22 -86 23 -65 18 -103 46 -98 28 -117 34 -90 -3Z',i2);
     for(const curl of [[-35,-69,1.5,1],[-71,-51,1.7,-2],[-90,-18,1.6,1],[-88,14,1.5,0],[-102,41,1.35,2],[-99,74,1.26,1],[-67,67,1.36,0],[-49,91,1.13,1]])curls(...curl);
     end()
   }
   if(queen){
     p('M-30 -63C-130 -109 -132 7 -85 2Q-104 40 -84 102L-54 77 -33 -20Z',i1,i0);
     for(let j=0;j<7;j++)curls(-74+18*cos(j),-42+18*sin(j),1.2,j);
     q('M-71 -70 -56 -22 -66 33 -59 92',gold,6)
   }
   if(death){
    p('M-64 65Q-119 -34 -64 -67L-21 -117 39 -93 81 -28 51 -37 -12 65Z',m,ink,5);
    p('M-67 -48 -32 -89 12 -89 -21 -62 -50 8Z',r)
   }
   p('M-52 -19Q-53 -78 10 -72C40 -69 55 -51 54 -29L58 -16 54 -10 68 8 64 13 55 14 57 21 54 25 55 31 51 43Q48 51 24 50L-13 67 -29 51 -32 22Z',sk,ink,4);
   p('M-53 -27 -19 -61 32 -52 15 -27 4 -24 9 6 31 5 22 22 42 33 49 41 32 48 -15 59 -38 28Z',sm);
   p('M-22 -9 2 -31 -5 5 10 24 16 49 -20 57 -30 28Z',sh);
   p('M8 -41 37 -54 50 -37 53 -22 34 -24 42 -28 19 -25Z',hi);
   p('M30 5 48 5 46 12 27 20 21 14Z',hi);
   p('M53 -12 67 8 54 8 50 -1Z',hi);
   q('M50 -39 56 -17M56 -7 66 8 62 12',rim,3.5);
   q('M18 -23 39 -25M26 -30 39 -29M44 13 48 10 55 12M42 25 56 23',sh,2);
   eye();
   if(!queen&&!hermes){
     p('M-20 10 -6 20 15 26Q32 14 54 16L63 26 55 25 39 25Q42 32 55 29L54 38 61 43 53 51 57 56 47 59 40 73 33 68 23 75 1 65Q-18 59 -20 32Z',i1,i0,3);
     p('M-8 27 13 36 7 30 24 29 18 38 35 34 31 45 48 38 42 53 27 63 29 58 11 67 2 53 2 62 -10 44Z',i2);
     p('M9 35 12 49 19 56 18 43 25 57 37 48 34 61 19 65 8 57Z',i1);
     q('M16 28Q33 12 54 19M29 36 21 48M16 39 14 46M49 35 41 46M45 50 40 56',i3,2.5);
     q('M52 33 56 42 51 50M40 65 31 70',bronze,2.5);
     if(zeus){
       p('M-17 24Q-38 94 19 120L15 106Q40 143 70 121L54 101 74 108 59 73 71 69 57 39 26 51 5 45Z',i1,i0,4);
       p('M-15 42 19 61 15 78 34 64 53 52 45 69 62 89 48 84 59 116 28 95 29 104 2 75 5 92Z',i2);
       q('M-14 38 -7 69 5 83M10 56 23 85M40 95 53 112M43 70 51 56',i3,4);
       q('M-8 32Q1 65 32 56L49 42M9 94 3 76M41 72 33 84 45 98',i0,3);
       p('M13 26Q35 12 55 17L69 31 52 28 44 24 38 34 17 38Z',i2,i0,3);
       q('M18 29 37 22 50 20',i3,3);
     }else if(river||hades) {
       p('M-11 43Q-18 90 16 108L18 97 35 122 41 116 37 91 53 99 48 80 57 66 55 40Q36 77 14 52Z',i1,i0,2.4);
       p('M-6 50 14 64 25 91 24 73 36 83 32 74 47 64 40 92 36 85 35 110 13 85 10 97Z',i2);
       q('M-4 57 12 85M25 73 30 94M44 70 40 85',i3,2.8)
     }
   }else if(hermes){
      p('M-8 12 13 30 46 36 51 45 28 56 -11 38Z',sm);
      p('M18 29 42 21 53 25 49 36 30 38Z',sk);
      q('M34 22 54 23',ink,3);q('M40 27 46 27M34 44 47 44',rim,2.6)
   }else{
      p('M33 22 48 18 53 20 59 23 51 28 41 27Z',m);
      q('M37 23Q48 22 55 24',ink,2.2);q('M23 43 37 47 49 44',rim,3);
      q('M14 -8 30 -3M20 -7 29 -6',ink,2.3)
   }
   if(opt.talk){const o=(.5+.5*sin(26*t+1.5*cos(8*t)))*(.78+.2*sin(14*t));dot(49,24,8,1+4*o,ink);q('M44 23 52 22',bone,1.9)}
   p('M-28 24 -47 43 -63 35 -57 29 -75 31 -69 20 -79 24 -69 -4C-87 -40 -43 -91 -6 -84L35 -72 60 -49 50 -38 29 -35 5 -19 -5 17 -21 5Z',i1,i0);
   p('M-70 -15Q-57 -72 -8 -74L21 -63 -12 -67 -42 -27 -49 -10 -55 -30Z',i2);
   for(const data of [[-56,14,.87,1],[-64,-6,.9,-2],[-62,-30,1.1,0],[-49,-51,1.22,.1],[-32,-67,1.32,-1],[-8,-73,1.22,1],[12,-74,.89,1.7],[31,-63,1.25,1.4],[47,-54,1,.7],[24,-43,1.09,1.4],[8,-39,1.23,.9],[-6,-24,.76,2],[-32,-20,.91,1],[-38,15,.8,-1]])curls(...data);
   q('M-51 -60 -35 -76 -21 -79M-2 -88 15 -87 19 -81M36 -78 50 -66 62 -52',bronze,3);
   p('M-6 -10C-16 -24 -36 -13 -30 5Q-22 29 -9 18L-6 7Z',sk,i0,2.2);
   q('M-25 -3Q-16 -12 -10 -4L-17 7 -13 10',sm,3);q('M-29 -1 -26 9 -20 14',hi,3);
   if(queen){gem(-18,18,7);q('M-18 25 -18 37',sun,2);dot(-18,44,4,8,gold);dot(-18,42,2,4,sun)}
   if(ares){
      p('M-91 -66Q-99 -126 -2 -145L69 -124 86 -91 61 -100 76 -78 -4 -92 -88 -58 -109 -10 -117 -50 -138 -25 -120 -81Z',m,ink,4);
      p('M-132 -52Q-94 -134 -22 -137L52 -127 2 -120 13 -105 -47 -116 -75 -96Z',r);
      q('M-113 -78Q-41 -162 51 -126M-95 -83 -102 -100M52 -125 71 -100',l,5);
      p('M-90 -21C-73 -137 61 -118 68 -39L80 -27 61 -22 70 9 61 6 49 -10 14 -16 32 -6 19 42 0 58 -20 -4 -50 31 -90 23 -69 7Z',bronze,ink,4.6);
      p('M-78 -28Q-44 -99 13 -94L-19 -61 -28 -28 -58 -2 -41 -31Z',sm);
      p('M-12 -56 9 -81 50 -71 65 -46 53 -47 49 -33 13 -37 33 -57Z',gold);
      p('M-4 -20 23 -6 14 15 10 -3 6 40Z',gold);
      q('M-78 -20Q-17 -46 63 -31M-72 12 -43 3 -37 -13M49 -70 60 -56 67 -40M24 -7 19 30 9 44',sun,4);gem(-33,-31,15)
   }else if(hermes){
     p('M-78 -47Q-64 -115 -3 -112Q57 -111 68 -66L101 -51 75 -44 -120 -25 -128 -35Z',bronze,ink,5);
     p('M-71 -54 -56 -84 -32 -99 -7 -98 -26 -66 21 -91 38 -88 58 -67 35 -64Z',gold);
     p('M-77 -40 54 -60 72 -53 -115 -30Z',m);
     q('M-118 -35 3 -54 82 -54M-56 -86Q2 -129 52 -77',sun,4);
     pinion(-45,-50,.18,1.1)
   }else if(zeus){
     p('M-71 -11 -102 -116 -43 -70 -64 -144 -6 -86 2 -165 36 -87 67 -133 53 -48Z',bronze,ink,5);
     p('M-65 -26 -87 -95 -39 -54 -54 -126 -11 -77 5 -136 27 -76 56 -110 47 -58Z',gold);
     p('M-52 -43 -67 -77 -20 -57 -33 -96 8 -63 11 -110 27 -61 51 -85 41 -52Z',d);
     q('M-99 -111 -42 -68 -62 -138M-1 -154 34 -85 62 -127',sun,4);
     q('M-77 -16Q-21 -56 51 -47',ink,21);q('M-77 -16Q-21 -56 51 -47',gold,14);
     q('M-73 -23Q-21 -63 51 -54',sun,4);
     for(let j=0;j<4;j++)leaf(-72+14*j,-19-j*6,-1.38+.13*j,.84);
     p('M8 -80 28 -66 41 -45 24 -26 8 -34 -1 -51Z',gold,ink,4);
     p('M13 -71 31 -47 22 -33 7 -50Z','#24638a',d,3);
     p('M13 -67 18 -48 7 -50Z M21 -52 30 -47 20 -37Z','#cafffa');
     q('M11 -23 27 -22 46 -14 55 -17',i2,6);
     p('M31 -8 50 -10 47 -2 39 0Z',gather+cast>.15?'#ffffff':'#9ce8f9');
   }else if(hades){
     p('M-74 -77 -46 -60 -34 -117 -11 -82 12 -132 32 -74 61 -107 53 -40 -25 -36 -57 -19Z',bronze,i0,4);
     p('M-28 -95 -15 -73 10 -111 22 -63 44 -81 47 -52 -36 -43Z',m);
     q('M-56 -30Q2 -57 54 -47M14 -121 33 -70 58 -99',sun,4);gem(16,-56,12)
   }else if((hero&&opt.crown!==false)||queen||river){
     q('M-72 -16Q-26 -46 51 -44',ink,12);q('M-72 -17Q-22 -45 52 -44',gold,6);
     for(let j=0;j<7;j++){const f=j/6;leaf(-60+106*f,-25-18*f*(2-f),-.05-.85*f,queen?.7:1)}
     if(queen)gem(39,-45,11)
   }else if(death){
     p('M-57 36 -87 62 -91 -50 -20 -108 30 -93 77 -30 40 -42 -1 -28 -29 7Z',m,ink,4);
     p('M-88 40 -83 -44 -26 -97 30 -89 -11 -79 -48 -57 -58 -15Z',r);
     q('M-66 44 -36 3 -5 -29 38 -45 76 -31',bronze,4);
     p('M24 -5 49 -12 43 -3Z',sun)
   }
 }
 // Upper/lower limbs share sockets. Segments are painted along their local positive Y axis.
 const angle=(a,b)=>atan2(b[1]-a[1],b[0]-a[0])-PI/2;
 function boneAt(u,v,len){begin(u[0],u[1],angle(u,v),1,hypot(v[0]-u[0],v[1]-u[1])/len)}
 function ik(a,b,L,M,side){
   // At the end of a live (non-duel) stride the rear heel can sit
   // farther away. Roll the socket inside the tunic rather than scaling
   // the lower limb to reach it. Palms and heels retain their anchors.
   if(force){
     const dx=b[0]-a[0],dy=b[1]-a[1],span=hypot(dx,dy);
     if(span>L+M){
       const excess=1-(L+M)/span;
       a[0]+=dx*excess;a[1]+=dy*excess;
     }
   }
   const dx=b[0]-a[0],dy=b[1]-a[1],D=Math.max(1,hypot(dx,dy)),arc=Math.min(L,(D*D+L*L-M*M)/(2*D)),F=side*sqrt(Math.max(0,L*L-arc*arc));
   return [a[0]+(dx*arc-dy*F)/D,a[1]+(dy*arc+dx*F)/D]
 }
 // The body settles as weight transfers, then rises as the rear heel rolls up.
 // A small pelvic turn advances the leading leg and the opposite shoulder.
 const transfer=cos(TAU*2*(phase-.065)),turn=cos(TAU*(phase-.028));
 const bob=loading?-482+9*transfer:mix(-505+air*3,-506+11*transfer,pace);
 const hip=[mix(loading?-20+6*step:-27*gather+45*cast,-44,kneel),
            mix(bob+16*gather+26*cast,-283,kneel)];
 const taskLean=pose==='offer'?.16*amount:pose==='bind'?.275*amount:pose==='plead'?.2*amount:bound?.31*amount:pose==='kneel'?.12*amount:0;
 let lean=loading?mix(.756+transfer*.026+.023*step,.33,fall)+.29*sin(fall*PI):
   mix(taskLean+.016*wind,.094+.012*transfer,pace)-.15*gather+.39*cast;
 // In a clash the knees give way before the rock moves. The downward
 // impulse compresses the near arm. Hip extension then drives the stone
 // with both palms remaining on their respective points on the rim.
 if(force){
   const {x,crouch,drive,brace,hurt,ready,breath}=force;
   hip[0]+=x*(x>0?.71:1)+35*crouch+36*brace+30*hurt+18*ready;
   hip[1]+=81*crouch+37*drive+64*brace+31*hurt+22*ready+5*breath;
   lean+=.085*crouch+.149*drive-.06*brace-.147*hurt+.014*breath;
 }
 function globalAt(x,y){return [hip[0]+x*cos(lean)-y*sin(lean),hip[1]+x*sin(lean)+y*cos(lean)]}
 const shoulder=(near)=>globalAt(mix(near?-21+47*bent:42,(near?16:-16)*turn+10,pace),-255);
 function gaitFoot(near){
    // In stance the planted point moves exactly opposite the ground speed.
    // Rotate first about the heel, then about the ball of the foot. The ankle
    // follows those two fixed pivots instead of floating through a sine arc.
    const f=(phase+(near?.5:0))%1, stride=loading?660:720, lead=loading?90:195;
    const last=!loading&&remaining<=.4+1e-8;
    const z=last&&near?cl(1-remaining/.30):cl((f-.60)/.40);
    const angle=last&&!near?0:
      -(loading?.09:.16)*(1-ease(f/.09))+
      (loading?.5:.62)*(ease((f-.387)/.248)-ease((z-.17)/.68))-
      (last||(!near&&remaining<.80)?0:(loading?.09:.16)*ease((z-.65)/.28));
    // The back heel pivots on the toes through the weight transfer.
    const heel=force?angle*(1-force.ready*.75)+ease((f-.16)/.24)*ease((.77-f)/.19)*(.6*force.drive+.18*force.brace):angle;
    const pivot=heel<0?-28:79;
    const lift=(loading?40:54)*(last?.73:1)*sin(PI*z)**1.55;
    let plant=lead-stride*f+stride*ease(z);
    if(last)plant=near?mix(lead-720*.90,75,ease(z))+720*remaining:-88+720*remaining;
    else if(!near&&remaining<.80)plant+=5*ease(z);
    return [plant+pivot*(1-cos(heel))+38*sin(heel),
            -38*cos(heel)-pivot*sin(heel)-lift,heel];
 }
 function leg(near){
   const skin=near?sk:sm,lit=near?hi:sk,shade=near?sm:sh;
   const stance=[near?(zeus?135:75):(zeus?-149:-88),-38,0];
   const weight=loading||remaining<Infinity?1:pace;
   const [fx,fy,footAng]=weight?point(stance,gaitFoot(near),weight):stance;
   const foot=point([fx,fy],near?[149,-38]:[-270,-75],kneel);
   const ground=opt.footOffset?.(foot[0])||0;
   foot[1]+=ground;
   const root=[hip[0]+mix(near?16:-22,(near?-21:21)*turn,pace+bent),hip[1]];
   const knee=point(ik(root,foot,245,244,-1),near?[175,-261+ground]:[-56,-48+ground],kneel);
   boneAt(root,knee,240);
   p('M-46 -16Q-77 42 -47 138L-32 194 -24 234Q-18 272 23 259L41 219 48 120Q78 22 50 -20Z',skin,ink,4);
   p('M-54 5 -32 40 -21 95 -6 115 -4 174 30 223 40 165 52 24Z',shade);
   p('M32 63 18 166 20 185 8 164 6 98Z',sh);
   p('M-51 25 -42 55 -25 94 -30 173 -43 133 -55 78Z',lit);
   q('M-35 144 -27 174 -18 182M-20 194 -15 228 -6 239',shade,3.5);
   q('M-33 120 -24 114 M-31 128 -22 121 M-26 134 -19 127 M-24 139 -17 131 M-18 166 -10 158 M-17 174 -10 164',shade,1.8);
   q('M42 70 46 105 39 161M27 205 20 222',lit,4);end();
   boneAt(knee,foot,240);
   p('M-29 13Q-36 -22 8 -30L30 -19 28 19Q63 69 28 144L16 205 21 231 12 246 -21 246 -23 212 -24 109Z',skin,ink,4);
   p('M-17 2 4 -16 23 -8 8 21 18 48Q47 74 21 148L0 222 -11 204 -1 153 -8 77Z',shade);
   p('M-21 9 -14 -13 12 -22 11 -8 -14 14 -16 47 -9 81 -16 155Z',lit);
   p('M21 43 39 64 36 99 23 137 19 103 27 73Z',sh);
   q('M3 17 16 5M-19 57 -16 130M10 69 19 99 15 128',shade,2.8);
   if(ares){
      p('M-35 14 -7 -30 30 11 45 73 13 236 -18 224 -26 157Z',bronze,ink,4);
      p('M-20 13 -4 -16 12 109 1 188Z',gold);
      q('M-32 20 -26 113 -18 156M-15 201 18 206',sun,4)
   }else{
      p('M-24 170 -23 157 28 164 25 174 -13 216 23 208 20 227 -19 233 -24 212 16 171Z',i0);
      q('M-23 166 22 202M-17 214 22 172',sh,7);
      q('M-18 169 14 195M-20 160 20 166M-19 214 -7 211',bronze,2.7);
      if(gear.boots)q('M-20 161 23 167M-18 221 17 215M-18 171 16 199',gear.boots,7)
   }
   end();
   begin(foot[0],foot[1],mix(footAng,near?0:.55,kneel));
   p('M-21 -12 -27 9 -30 29 -13 35 77 34 81 26 69 16 46 13 20 -6 20 -17Z',skin,ink,3.7);
   p('M-21 -8 14 -4 39 21 50 12 60 15 55 26 78 23 84 33 79 39 -28 38 -32 31 -26 10Z',ink);
   q('M-28 38H79',ink,3.5);
   q('M-24 28 1 28 21 23M-16 1 5 0 26 19M39 18 52 23M62 19 72 22',bronze,4);if(hermes)pinion(-13,-12,.04,.88);end()
 }
 function hand(x,y,theta,gesture,near){
   const col=near?sk:sm,b=near?hi:sk;
   begin(x,y,theta,queen?.86:1);
   if(gesture==='push'){
     p('M-29 -1 -18 -9 -17 -31 -11 -47 -1 -47 0 -39 8 -40 12 -28 10 8 2 25 -26 24 -39 16Z',col,ink,3.4);
     p('M-20 -6 -10 -34 -4 -29 -7 1 5 18 -16 11 -30 18Z',b);
     q('M1 -36 -1 -6M6 -28 6 -11M-20 6 -11 -7',sh,2.3);
     q('M-10 -39 -14 -10 -23 3',rim,2.8)
   }else if(gesture==='offer'||gesture==='point'){
     p(gesture==='offer'?'M-7 -17 13 -18 33 -40 41 -38 31 -14 58 -17 78 -28 89 -26 75 -5 40 15 20 23 -7 16Z':'M-10 -15 14 -17 33 -29 94 -30 95 -23 54 -15 62 -4 53 15 32 23 -7 14Z',col,ink,3.3);
     q('M5 -12 17 -11 32 -24M25 -7 43 -11',b,5);
     if(gesture==='offer')q('M43 -4 66 -11 81 -23M42 3 63 -3',sm,2.2);
     else q('M49 -9 48 1 37 15M59 -2 42 16M34 -25 89 -27',sh,2.5)
   }else{
     p('M-11 -17 10 -17 33 -29 63 -13 67 13 49 26 17 24 -8 17Z',col,ink,3.4);
     p('M8 -11 27 -24 51 -15 45 2 24 8Z',b);
     q('M49 -15 38 2 57 11M59 -7 48 19M30 -13 36 9 27 17 14 -2',sh,3)
   }
   end()
 }
 function arm(near){
   const root=shoulder(near),side=near?1:-1,A=near?sk:sm,B=near?hi:sk,C=near?sm:sh;
   let def=[root[0]+(near?-53:90)+10*wind,root[1]+317],dst=def,gesture='fist',dir;
   const move=(x,y,g='fist',rot)=>{dst=point(def,[x,y],amount);if(amount>.42&&pace<.55)gesture=g;dir=rot};
   let palms;
   if(bent||pose==='fall'){
     let alpha=near?.035:.274;alpha+=.023*sin(phase*TAU*2+side*.45);
     if(force){
       const {brace,drive,crouch,hurt,twist,ready}=force;
       alpha+=side*.045*twist-.051*drive-.108*crouch+.032*hurt-.025*ready;
       alpha+=near?-.127*brace:.044*brace;
     }
     const px=1050-525*cos(alpha)+(force?.x||0),py=-525-525*sin(alpha)+(force?.y||0);
     dst=point([px-29,py+9],near?[234,-238]:[310,-419],fall);
     if(fall<.24){palms=[dst[0]+23,dst[1]-9,alpha];gesture='push'}
     else{gesture='offer';dir=near?.64:-.4}
   }else if(bound) move(near?115:19,near?-629:-572);
   else if(pose==='point'&&near){
      if(opt.sky)move(250,-971+7*air,'point',-.84);
      else move(340,-799+11*air,'point',-.1)
   }
   else if(pose==='offer')near?move(241,-636+7*air,'offer',-.13):move(162,-545,'offer',.1);
   else if(pose==='bind')near?move(361,-610+42*wind):move(378,-753+37*air);
   else if(pose==='plead')near?move(253,-750+12*air,'offer',-.32):move(218,-841+17*wind,'offer',-.81);
   else if(pose==='kneel')near?move(169,-303,'offer',.12):move(224,-476+12*wind,'offer',-.41);
   if(pace){
     // Pendulum swing from the opposite heel. The forearm lags the upper
     // arm and the elbow flexes more on the forward half of its swing.
     const swing=side*cos(TAU*(phase-.052));
     const arm=-.29+.54*swing, forearm=.34+.59*side*cos(TAU*(phase-.092));
     dst=point(dst,[root[0]+173*sin(arm)+170*sin(forearm),
                    root[1]+173*cos(arm)+170*cos(forearm)],pace)
   }
   const staff=hermes&&!near,cut=ares&&near&&pose==='strike';
   const thunder=zeus&&(pose==='idle'||pose==='strike');
   let boltAngle=0;
   if(thunder){
     if(near){
       // The wrist sweeps a continuous arc around the shoulder, so the
       // elbow never changes bend direction as it rises above the crown.
       const windup=ease(strike/.415), release=ease((strike-.42)/.2), settle=ease((strike-.685)/.315);
       const home=2.085+.024*air;
       const theta=mix(mix(mix(home,3.94,windup),5.745,release),TAU+home,settle);
       const reach=308+12*gather+8*cast-56*sin(PI*settle);
       dst=[root[0]+reach*cos(theta),root[1]+reach*sin(theta)];
       dir=theta-.42+.58*cast;
       boltAngle=mix(mix(mix(.985,-.37,windup),.50,release),.985,settle);
     }else{
       dst=point(point([178+8*air,-562+10*wind],[254,-799],gather),[18,-487],cast);
       dir=.06-.3*gather+1.07*cast;
       gesture=gather>.18?'point':'fist';
     }
   }
   if(staff){dst=[248+22*step,-603+11*air+12*step];gesture='fist';dir=-.2;caduceus(...dst)}
   if(cut){
     // Carry the blade clear of the face while marching, then lift it
     // into the existing strike pose as the last step comes to rest.
     dst=point([122+126*sin(amount*2.7),-930+468*ease(amount)],[181+39*turn,-552+29*step],pace);
     dst[0]+=66*sin(PI*pace);gesture='fist';dir=mix(amount-.62,-.18,pace)
   }
   const elbow=ik(root,dst,173+15*bent,170+12*bent,1);
   const thickness=queen?.75:death?.89:1;
   boneAt(root,elbow,170);c.scale(thickness,1);
   p('M-39 -25C-13 -60 29 -52 50 -16L49 31 40 76Q49 112 34 137L24 161Q21 189 -27 183L-42 107 -40 73Q-64 18 -39 -25Z',A,ink,4);
   p('M-37 -15Q-5 -59 25 -25L4 -20 -17 2 -27 59 -42 47 -48 23Z',B);
   p('M12 -14 34 -23 45 -9 44 30 23 56 23 36 -6 54 -15 51 8 26Z',C);
   p('M40 57 31 94 22 122 25 146 16 172 -14 165 0 139 -12 118 3 109 10 78Z',C);
   p('M-34 66 -18 65 -2 89 -5 128 -15 138 -13 123 -27 98Z',B);
   q('M36 42 21 54 9 56M-36 52 -20 71 -11 73M5 64 11 95 5 114',C,3);
   q('M8 4 16 -2M2 14 15 5M-5 24 12 11M-9 31 8 19M-8 36 6 25M-4 39 0 32',C,1.9);
   q('M-44 12 -41 -13 -29 -26M-35 73 -35 98 -26 114',near?rim:B,4);
   if(ares||hades||queen||zeus){
     p('M-45 -26Q-17 -56 34 -38L60 -4 48 53Q3 69 -50 58L-58 5Z',r,ink,4);q('M-54 40Q-20 58 47 39',gold,6);gem(-24,10,13);
     if(zeus){
       p('M-56 32 -67 -8 -27 -48 19 -55 53 -27 63 17 35 -9 39 2 9 -6 -7 12 -27 1Z',bronze,ink,4);
       p('M-55 18 -54 -7 -26 -41 8 -44 -9 -21 -15 -29Z',sun);
       p('M-20 -7 15 -40 43 -26 51 -10 32 -21 -5 1Z',gold);
       gem(-6,-5,21);
     }
   }else {
     q('M-40 62Q-6 73 40 67',ink,14);q('M-37 60Q-6 71 38 65',bronze,8);q('M-30 61 -5 66',gold,4)
   }
   end();
   boneAt(elbow,dst,170);c.scale(thickness,1);
   p('M-29 -9Q-17 -33 14 -27L31 -15 39 24 30 71 17 148 23 176 -17 181 -24 141 -41 38Z',A,ink,3.4);
   p('M2 -12 26 -7 33 21 16 79 3 146 -3 132 5 56 -13 21Z',C);
   p('M-28 9 -14 -13 0 -2 -18 15 -12 47 -17 112 -29 75 -35 33Z',B);
   q('M16 31 9 64 5 75M-19 27 -15 43 -12 71',C,2.5);
   p('M-31 88 30 82 19 150 23 160 -21 166Z',i0,ink,3);
   p('M-26 93 -5 94 -14 120 6 148 -10 150Z',i2);
   q('M-26 92 25 87M-18 155 17 150M-18 102 16 133M22 97 -16 141',bronze,5);
   if(gear.gloves)q('M-21 98 18 94M-17 147 17 142',gear.gloves,10);
   q('M-25 92 -11 91M-16 155 -3 154M-29 6 -32 33 -27 54',near?rim:hi,4);
   end();
   if(cut)blade(dst[0]+31,dst[1],mix(-1.68+amount*2.54,-1.16+.053*turn,pace));
   const forearm=angle(elbow,dst)+PI/2;
   if(thunder&&near)thunderbolt(dst[0]+34*cos(dir),dst[1]+34*sin(dir),boltAngle);
   if(palms)hand(...palms,'push',near);
   else hand(...dst,dir==null?forearm:mix(forearm,dir,staff||loading||thunder||cut?1:ease(amount)*(1-pace)),gesture,near)
 }
 function wings(){
   for (let wing=0;wing<2;wing++){
     const [sx,sy]=shoulder(false);
     begin(sx-75,sy, -.04*wind-.05- (wing?.09:-.21) - (bound?.44*amount:0),wing?1:.66,wing?1:1.22);
     p('M4 30C-184 -76 -219 -394 -586 -218Q-472 -213 -433 -117L-274 65 -89 96Z',d,'#11161e',6);
     p('M-526 -232Q-326 -338 -170 -187L-192 -182 -239 -174 -313 -201 -350 -171Z',r);
     q('M-573 -222Q-376 -318 -265 -248L-183 -181 -115 -91',bronze,4);
     for (let j=0;j<13;j++) {
       const k=j/12,sz=1.01-.38*k;
       begin(-375+k*337,-216+k*232,.57+(.68-.75*k)+wind*.054,sz,sz);
       p('M-37 -6Q17 -68 32 -6C54 193 39 314 -25 454L-12 354 -33 402 -15 298 -32 322 -44 148Z',j%3===0?m:d,'#121927',4);
       p('M-16 38 22 8 15 137 -1 240 -9 284 -6 113Z',m);
       q('M-14 55Q20 228 -18 369M8 143 24 93M4 168 28 127M8 193 28 145M-6 107 -28 80M-4 132 -26 116',r,3.5);
       q('M-28 260 -28 311M-19 331 -29 391M-13 394 -22 446',l,3);end();
     }
     for(let row=0;row<2;row++)for(let j=0;j<10;j++){
       const k=j/10;
       begin(-417+k*346+row*28,-231+k*k*190-12*sin(k*PI)-row*16,.91-k*.35,1,1-.42*row);
       p('M-21 -10Q-45 23 -10 141L-1 126 2 163C48 121 44 42 17 -10Z',row?r:m,d,3.3);
       p('M-12 21 9 48 6 99 24 63 19 113 10 135 -8 110Z',d);
       q('M-8 14 9 38M0 16 19 37',row?l:r,3);end()
     }
     p('M-541 -226Q-366 -306 -236 -210L-286 -219 -210 -170 -268 -190 -198 -126 -261 -155 -330 -194 -372 -209Z',m);
     q('M-509 -230Q-345 -278 -254 -216M-390 -228 -345 -214 -320 -198',l,5);end()
   }
 }
 function mantle(){
   const [sx,sy]=globalAt(-21,-263);
   begin(sx,sy,-.017*wind,queen?.85:hero?.93:1,hero?.75:hermes?.63:1);
   let tail=hero?mix(mix(315,457,pace),573,bent):(death?357:386);
   let sx0=-tail+35*wind-79*cast,sy0=mix(mix(hero?458:543,296,pace),132,bent)+33*air-184*cast;
   if(force){
     sx0+=74*force.crouch-103*force.drive-60*force.flare+61*force.hurt;
     sy0+=58*force.crouch-177*force.flare-79*force.brace-67*force.hurt;
   }
   let A=sin(t*3.03),B=sin(t*3.03-.74);
   pol([-9,-22,-56,-10,-119,36,-168,64+5*A,sx0*.56,sy0*.42+15*B,sx0+73,sy0-57,sx0-31,sy0-33,sx0+22,sy0-10,sx0+8,sy0+16,sx0+100,sy0-6,sx0+58,sy0+36,sx0+167,sy0+48,sx0+218,sy0+10, -92,347,-22,303,25,217,41,-27],d,ink,4.6);
   pol([-14,-17,-91,34,-149,79+14*A,sx0*.69,sy0*.57+19*B,sx0+66,sy0-58,sx0-28,sy0-33,sx0+94,sy0-39,sx0+46,sy0+9,sx0+172,sy0-27,sx0+145,sy0+30,-98,217,-78,262],m);
   pol([-17,-18,-66,6,-121,41+11*A,sx0*.58,sy0*.48+19*B,sx0+126,sy0-79,sx0+49,sy0-48,sx0+142,sy0-62,sx0+106,sy0-31,-134,144,-66,85],r);
   pol([-70,23,sx0*.56,sy0*.46+5*B,sx0+114,sy0-67,sx0+180,sy0-83,-148,67],l);
   ln([-27,-18,-94,22,-156,65+7*A,sx0*.62,sy0*.51+15*B,sx0+78,sy0-57,sx0-17,sy0-33],a,4);
   ln([-82,58,-142,119,sx0+98,sy0-13],l,3);end()
 }
 function torso(){
   begin(...hip,lean,queen?.86:1,1);
   p('M-31 -247 -23 -355 34 -392 58 -323 49 -295 78 -253Z',sm,ink,4);
   p('M-11 -338 21 -308 40 -329 36 -296 62 -255 57 -244 1 -273Z',sk);
   p('M-63 32 -59 -79 -76 -140Q-135 -211 -74 -276L-25 -307 23 -281 72 -276Q117 -258 107 -215L94 -190 96 -145 62 -74 60 -14 74 16Z',queen?r:sk,ink,5.5);
   if(queen){
     p('M-44 -286 26 -231 60 -264 90 -221 102 -173 56 -83 61 -17 -61 3 -69 -202Z',l);
     p('M-37 -256 25 -195 64 -243 79 -214 51 -139 31 -149 29 -181 1 -155 -46 -198Z',a);
     p('M47 -146 96 -187 45 -96 39 -48 18 -47 6 -138 28 -109Z',m)
   }else{
     p('M-22 -295 16 -266 53 -271 89 -250 26 -256 48 -241 -66 -202 -71 -241Z',sm);
     p('M-62 -204 12 -230 15 -184 55 -171 101 -191 52 -148 6 -149 28 -131 -22 -68 -26 -17 -59 -27 -59 -93 -76 -149Z',sm);
     p('M-52 -216 28 -208 13 -185 6 -182 35 -154 -8 -160 12 -151 -37 -95 -46 -74 -54 -125Z',sh);
     p('M20 -235 53 -247 93 -243 103 -225 93 -197 58 -186 36 -190 65 -197 73 -209Z',hi);
     p('M57 -162 81 -170 90 -148 69 -125 51 -137Z M43 -122 69 -118 62 -93 50 -88 36 -102Z M37 -88 58 -83 50 -60 39 -54 29 -66Z',hi);
     p('M10 -154 38 -140 21 -118 3 -122 -5 -112Z M9 -103 27 -99 23 -74 9 -63 -2 -72Z',sk);
     q('M41 -161 39 -144 33 -132M22 -120 32 -109M30 -93 27 -80M66 -129 75 -123M16 -247 41 -251 64 -245',sm,3.8);
     q('M65 -277 91 -263 105 -242 105 -216 94 -199M92 -170 91 -141 79 -120 70 -102',rim,5);
     q('M52 -234 77 -235 92 -225M71 -158 80 -160M57 -114 62 -113',rim,3.5)
   }
   if(ares){
     p('M-77 -47 -89 -233 -33 -301 23 -305 83 -260 117 -202 106 -124 71 -52 26 -29Z',bronze,ink,6);
     p('M-63 -63 -57 -234 3 -282 88 -254 50 -240 83 -231 107 -199 46 -168 12 -187 30 -171 7 -153 52 -118 15 -99 49 -71 -2 -43Z',sh);
     q('M-45 -178 58 -150 103 -187M31 -131 73 -105 85 -120M23 -97 56 -79 66 -84M29 -278 74 -249 102 -216',gold,6);gem(59,-213,30)
   }
   if(hades||death||river){
     p('M-79 -214 -43 -297 37 -264 113 -168 97 -112 68 -22 -51 -12Z',m,ink,3);
     p('M-54 -256 -15 -266 91 -170 44 -181 78 -145 63 -91 29 -110 -38 -153Z',r);
     p('M-61 -236 72 -119 68 -56 53 -108 4 -115 41 -117Z',l);
     q('M-20 -272Q48 -223 105 -146M-18 -257 37 -209 92 -154',gold,4)
   }
   if(zeus){
     p('M-78 -260 -47 -301 -17 -247 77 -157 58 -51 -25 -90 -73 -185Z',r,d,5);
     p('M-53 -276 -32 -253 39 -163 69 -147 62 -124 11 -153 -27 -196 -14 -160 -51 -207Z',l);
     p('M-63 -266 -19 -207 39 -161 -4 -188Z M27 -145 62 -125 55 -102Z',a);
     q('M-59 -279Q-11 -199 69 -159',bronze,11);
     q('M-51 -277Q-3 -198 74 -160',sun,4);
     p('M24 -209 75 -164 57 -134 32 -166Z',bronze,ink,3);gem(51,-168,16)
   }
   p('M-101 -239 -84 -279 -41 -295 -6 -287 60 -250 24 -242 8 -217 -16 -198 -41 -223Z',r,ink,3.7);
   p('M-90 -270 -45 -284 -3 -281 36 -261 0 -266 -36 -234 -50 -243Z',l);
   q('M-65 -266 -39 -272 -20 -266 -37 -259 -56 -260 -43 -252M-7 -279 -14 -269 6 -266',a,3);
   q('M-79 -272 -45 -289 -10 -285 33 -261',a,4);gem(13,-250,19);
   end()
 }
 function lower(){
   let baseY=hip[1]+44;
   begin(hip[0],baseY,lean*.27);
   if(robe){
     let reach=(-baseY-17)*.01;
     const hem=sin(TAU*2*(phase-.15))*pace;
     let out=39+33*(pace+bent)+wind*12+23*hem;
     let flare=66*pace+82*bent+7*wind-28*hem;
     begin(0,-43,0,1,reach);
     pol([-71,-1,-101,25,-213-out,89,-286-out,97,-214-out,96,-190-out,100,-112,97,-52,100,-5,93,47,99,98,95,167+flare,99,175+flare,86,178+flare,49,109+flare*.4,18,67,0],m,ink,2.6);
     pol([-56,3,-105,41,-194-out,92,-99,77,-134,94,-63,92,-14,56,-26,91,62,96,114,92,154+flare,94,157+flare,48,83+flare*.4,19,49,4],r);
     pol([7,9,33,5,29,40,51,35,89,86,76,91,31,80,11,37,-30,60],l);
     pol([-18,15,-29,36,-64,51,-122,80,-52,68,-37,51],l);
     ln([-186-out,93,-122,86,-62,93,2,85,47,92,109+flare,89,166+flare,93],gold,1.4);end()
   }
   if(!queen){
     p('M-86 -66Q-125 -4 -149 78L-95 96 -64 82 -42 99 -2 93 47 119 95 77 139 54 103 19 71 -74Z',d,ink,4.4);
     p('M-89 -51 -119 10 -128 61 -106 87 -72 64 -48 73 -9 55 14 80 57 97 116 57 85 13 71 -43Z',r);
     p('M-82 -37 -116 68 -90 50 -47 -8 -83 74 -25 57 4 11 18 58 65 85 44 44 85 59 73 -48Z',m);
     p('M-73 -42 -97 13 -58 -5 -80 22 -51 10 -16 -27 -27 9 5 -12 46 7 31 -31Z',l);
     q('M-85 35 -98 50M-80 38 -91 53 M-76 43 -81 53 M-39 51 -33 32 M-43 47 -38 33 M46 52 53 66 M53 56 58 64',d,2.5);
     q('M-136 60 -104 74 -77 65 -49 83 -11 71 49 104 122 55M-76 0 -113 46M-42 37 -16 2M44 26 79 49',bronze,4);
     if(gear.garment)q('M-136 60 -104 74 -77 65 -49 83 -11 71 49 104 122 55',gear.garment,9);
     q('M10 -35 36 -12 51 15M55 -43 83 -4 112 45M-90 56 -58 12',a,3.5)
   }
   p('M-86 -108 -11 -91 74 -106 84 -56 -15 -43 -100 -61Z',ink,sh,3);
   p('M-84 -94 -16 -81 68 -97 77 -66 -16 -53 -98 -72Z',sh);
   q('M-85 -107 -15 -88 68 -104M-96 -61 -21 -45 73 -54',gold,5);
   for(let j=0;j<7;j++){begin(-80+j*23,-82+14*sin(j*.46));p('M-7 -1 0 -8 7 0 0 7Z',bronze);end()}
   if(gear.armor)q('M-84 -94 -16 -81 68 -97M-92 -68 -18 -51 66 -61',gear.armor,8);
   gem(45,-74,23);
   if(!queen){
     q('M-117 64 -108 52 -96 59 -78 50 -68 58 -79 59 M-54 70 -45 55 -24 49 -21 57 -33 60 M0 69 25 86 32 76 18 68 16 72 24 77 M59 83 79 67 72 61 66 65 68 70 M99 63 105 52 97 42',a,3.25)
   }
   if(zeus){
     p('M-37 -58 -84 100 -62 160 -26 150 4 172 39 124 40 -57Z',d,ink,4);
     p('M-28 -51 -68 132 -33 81 -23 140 -2 157 20 107 33 -48Z',r);
     p('M-21 -40 -50 90 -14 55 -19 85 7 59 20 -46Z',l);
     q('M-37 -48 -74 127 -57 151 -25 139 2 157 28 116 32 -46',gold,6);
     p('M-10 -30 16 -29 0 0 15 5 -21 61 -6 16 -26 17Z',sun,bronze,3)
   }
   end()
 }
 function shackles(){
   for(let layer=0;layer<3;layer++){
     const extent=cl(amount*3-layer);
     const total=Math.floor(18*extent);
     for(let j=0;j<total;j++){
       const k=j/17, px=-54+(layer===2?171:205)*k,py=-684+layer*43+sin(PI*k)*23+4*cos(j*.6)+k*(layer===1?-72:35);
       begin(px,py,(layer===1?-.3:.125)+.32*cos(k*PI));
       dot(0,0,14,j%2?7.5:3.4,null,'#101521',10);
       dot(0,0,14,j%2?7.5:3.4,null,'#80654b',5.6);q('M-12 -3 -6 -6 5 -6',sun,2.2);end()
     }
   }
 }
 if(death)wings();
 mantle();leg(false);leg(true);arm(false);torso();lower();
 const gaze=bound?.41*amount:pose==='plead'?-.22*amount:pose==='kneel'?-.14*amount:pose==='point'?-(opt.sky?.44:.12)*amount:.4*lean+.035*air;
 const nod=force ? .24*force.crouch-.16*force.drive+.29*force.brace-.25*force.hurt-.043*force.ready : 0;
 const headAngle=(opt.headTilt||0)+nod+(loading?mix(.26+.033*step,.52,fall):
   mix(gaze,.025+.016*sin(phase*TAU*2),pace)-.14*gather-.17*cast);
 const center=globalAt(14,-372);
 const headSize=queen||hermes?.9:1;
 begin(...center,headAngle,headSize);head();end();
 arm(true);if(bound)shackles();c.restore();
}
