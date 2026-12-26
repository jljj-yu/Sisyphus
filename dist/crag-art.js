/* The four ridge spirits share an illuminated eye, an ink contour and an
 * upper-left rim light. The painted silhouette stays inside a 100-unit cell.
 * Each plate is self-contained so the same creature can be in both cameras
 * and a field guide, even if one of the windows gets detached. */
const pigments = {
  moss:  {ink:'#243a39', shade:'#425356', mid:'#7b8580', light:'#d9d3a9', glow:'#ffd669'},
  ember: {ink:'#562131', shade:'#932734', mid:'#e8522d', light:'#ffd270', glow:'#ffd66b'},
  frost: {ink:'#253454', shade:'#5a73aa', mid:'#bdd9f4', light:'#fffdf3', glow:'#73efef'},
  star:  {ink:'#24203f', shade:'#544390', mid:'#8f80cd', light:'#e2cfff', glow:'#ffe887'}
};
const gold = {ink:'#633f2c',shade:'#ad6428',mid:'#f3b739',light:'#fff7ae'};
const path=(d,fill,opacity=1)=>`<path d="${d}" fill="${fill}" opacity="${opacity}"/>`;
const outline=(d,fill,ink,w=2.8)=>`<path d="${d}" fill="${fill}" stroke="${ink}" stroke-width="${w}"/>`;
const line=(d,ink,w=1.4)=>outline(d,'none',ink,w);
const spot=(x,y,r,fill)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const group=(name,parts)=>`<g class="crag-${name}">${parts.join('')}</g>`;
const place=(x,y,art,s=1)=>`<g transform="translate(${x} ${y}) scale(${s})">${art}</g>`;
const star=(x,y,r,color)=>place(x,y,path('M0-1Q.12-.14.8 0Q.1.13 0 1Q-.12.12-.8 0Q-.13-.13 0-1Z',color),r);

function eye(x,y,p,r=1){
  return place(x,y,[
    path('M-8 0a8 9 0 1 0 16 0a8 9 0 1 0-16 0',p.glow,.15),
    outline('M-5 0Q-5-7 .5-7Q6-6 5 1Q4 7-.5 7Q-5 7-5 0Z',p.glow,p.ink,1.9),
    path('M-.9-4Q1-6 1 .2Q1 5-1 4Q-3 3-2-1Z',p.ink),
    spot(-2.3,-3.2,1.7,'#fffef4')
  ].join(''),r);
}

// The hammered gold crest has three large notches, legible at 38px.
function crest(x,y,gem){
  return place(x,y,[
    outline('M-14-1L-17-15-7-9 0-21 7-9 17-15 14-1Q0-5-14-1Z',gold.mid,gold.ink),
    path('M-15-12L-9-7-11-4-13-4ZM0-19L5-9 0-5ZM15-12L13-4 8-4 10-8Z',gold.shade),
    line('M-14-12L-8-8M-6-10L0-19M7-8L14-12M-12-4Q-1-7 12-4',gold.light),
    outline('M-4-7L0-13 4-7 0-2Z',gem,gold.ink,1.5),
    star(-.8,-8.5,2.5,'#fffad3'),
    group('glint',[star(13,-12,5,'#fffad3')])
  ].join(''));
}

function moss(p,elite){
  const stone=(d)=>outline(d,p.mid,p.ink);
  return [
    // Each paw has a planted pivot while the shoulder carries the shell.
    group('forepaw',[
      stone('M18 69L39 68 43 80 38 93 13 93 11 85Z'),
      path('M13 85L28 82 39 71 42 80 37 92 28 92 28 86Z',p.shade),
      line('M20 92L21 87M27 92L28 86',p.ink,1.8)
    ]),
    group('hindpaw',[
      stone('M55 74L79 72 85 86 81 93 58 93 54 86Z'),
      path('M57 85L72 82 78 74 84 86 80 92 72 92 70 87 58 89Z',p.shade),
      line('M65 92L64 88M73 92L71 87',p.ink,1.8)
    ]),
    outline('M16 72Q8 69 8 54L17 36 33 25 48 23 72 30 84 46 85 71 72 81 39 85Z',p.shade,p.ink),
    path('M11 55L18 37 35 32 38 48 25 56 23 66 15 69ZM44 79L58 65 61 46 73 39 82 54 75 76Z',p.mid),
    path('M20 50L32 43 51 46 59 56 53 72 36 77 17 69 14 59Z',p.ink),
    group('gauntlet',[
      outline('M60 59L72 46 86 48 93 60 90 77 80 85 66 82 60 71Z',p.mid,p.ink),
      path('M61 60L72 48 84 49 79 55 71 62Z',p.light),
      path('M88 54L92 61 89 76 80 84 67 80 68 74 78 72 84 65Z',p.shade),
      line('M61 60L70 63 68 72M80 82L80 75 86 72M69 69L75 66M32 77L31 82',p.ink),
      line('M70 64L77 61M74 56L80 54M64 65L64 69M17 87L24 85M60 87L64 86',p.light,1.1),
      elite?outline('M78 58L84 64 75 76 70 68Z',gold.mid,gold.ink,1.4)+path('M73 68L78 61 76 69Z',gold.light):''
    ]),
    outline('M14 45Q4 39 8 23L25 32 24 43Z','#ecca8a',p.ink,2.5),
    path('M10 27L14 39 21 42 23 37Z','#a27d50'),
    outline('M12 44Q5 41 16 33Q12 24 26 25Q34 13 48 22Q57 15 68 25Q79 22 83 34Q96 44 87 54L73 52Q65 60 60 48Q53 51 47 43Q37 48 31 43Q18 51 12 44Z','#467453',p.ink),
    path('M13 40Q12 37 19 34Q17 26 28 28Q37 17 47 25Q54 20 66 27Q79 25 80 36L70 33 65 42 46 36Q38 44 32 37L24 43Z','#88ae4e'),
    path('M18 36Q19 26 29 29Q37 19 47 26L43 29Q33 26 29 33L25 31ZM49 26Q58 21 65 29L60 28 56 31Z','#e2d968'),
    path('M26 41L20 47 15 43ZM65 42L77 37 82 41 75 44 70 51Z','#304f42'),
    line('M30 33L32 29M34 32L36 30M70 32L68 35M16 40L17 39M38 41L40 38','#375943',1.25),
    path('M12 41L15 37 13 42ZM17 35Q22 30 26 33L22 33 19 36ZM47 25L52 23 53 24 49 27Z','#daec83'),
    outline('M42 43Q58 35 61 22Q69 36 57 48L49 51Z','#f2d795',p.ink,2.35),
    path('M45 44Q58 38 61 26L59 36 51 47Z','#fff1c6'),
    path('M50 49Q60 40 62 30Q66 46 51 49Z','#ab7850'),
    elite?crest(35,27,'#339b8b'):group('sprout',[
      line('M43 27Q49 21 52 11',p.ink,3.5),
      outline('M48 18Q49 6 69 7Q65 21 48 18Z','#a2c349',p.ink,2.2),
      path('M50 16Q59 9 66 9L61 8 54 10Z','#f0ec83'),
      outline('M47 21Q31 20 31 9Q46 5 47 21Z','#68a65c',p.ink,2.1),
      line('M34 11L44 17M53 16L62 11','#38643c')
    ]),
    group('eyes',[eye(22,58,p,.87),eye(45,58,p,1.05)]),
    line('M30 69L34 68 38 69','#d6c8a1',1.9),
    path('M19 50L26 52 28 55 21 53ZM39 53L50 49 48 52 38 56Z',p.light),
    path('M17 75L28 78 23 80 16 79ZM42 79L51 75 49 78 41 81Z',p.light),
    spot(74,32,2.6,'#e38c38'),spot(78,36,1.7,'#f9cb4c'),spot(84,40,1.4,p.light),
    group('glint',[star(23,30,5,'#fffacd')])
  ].join('');
}

function ember(p,elite){
  return [
    group('plume',[
      outline('M50 76Q64 61 71 47Q71 23 85 15Q79 30 86 37Q92 33 93 29C100 55 78 57 78 68L91 61Q90 84 64 85Z',p.mid,p.ink),
      path('M54 74Q74 53 75 42Q76 28 82 23Q79 38 86 42L92 36Q86 52 80 52Q74 57 72 69Q71 76 54 74Z','#ffac30'),
      path('M65 71Q74 64 77 49L82 40Q85 50 78 53Q74 69 65 71Z',p.light),
      path('M57 77Q70 86 86 70Q79 85 59 82Z',p.shade),
      path('M72 78L87 66Q84 73 72 78Z',p.light)
    ]),
    group('wing-back',[
      outline('M28 43Q11 38 6 17Q23 22 35 34L42 52Z',p.shade,p.ink),
      path('M10 21L25 29 30 37 17 33Z','#f38337')
    ]),
    outline('M35 74L49 74 47 86 42 88 37 85 31 89 27 86Z','#eda638',p.ink,2),
    outline('M51 76L59 77 63 88 56 84 52 89 47 87Z','#eda638',p.ink,2),
    outline('M26 31Q18 16 32 9Q33 18 41 17Q52 20 63 9Q64 20 59 24L70 21Q68 30 58 35Q74 48 64 62Q73 72 66 78Q51 89 31 78L24 81 26 75Q13 70 14 54Q10 48 16 38Z',p.mid,p.ink),
    path('M29 29Q25 20 30 14Q36 29 58 16Q51 26 39 26L50 29Z','#ffb52e'),
    path('M29 31L37 25 46 23 39 32 47 33 33 45 21 46 17 55 16 42Z','#fc862b'),
    path('M40 77Q64 75 61 59L54 42 60 35Q71 47 63 63Q69 75 65 77Q55 84 40 77Z',p.shade),
    path('M22 48Q30 45 34 53L50 49 44 59Q51 60 54 69Q54 80 40 80Q18 77 17 60Z',p.light),
    path('M24 66L31 62 38 66 35 70 40 73Q29 76 24 66Z','#fff7cf'),
    path('M43 68Q49 81 55 76L53 78 40 80 46 75Z','#f29836'),
    outline('M16 44Q23 34 32 42Q44 28 58 33L52 39 56 40Q41 57 25 54Q13 54 16 44Z',p.ink,p.shade,1.2),
    line('M24 30Q28 28 31 28M21 33L22 32M18 38L19 36M30 20L29 17M49 23L54 21',p.light,1.2),
    group('eyes',[eye(22,44,p,.77),eye(40,44,p,1.03)]),
    outline('M17 48Q26 45 30 53L21 59 8 56Z','#ef9c28',p.ink,2.3),
    path('M11 55L18 49Q24 49 26 52Z','#fff794'),
    path('M27 54L12 56 22 57Z','#cc4c22'),
    line('M29 58L32 60 36 58M37 61L40 62 42 60M31 72L34 73 37 72','#e79a39',1.2),
    group('wing',[
      outline('M49 64C55 49 75 45 78 32C86 38 82 51 78 54L85 51Q84 61 75 65L80 67Q60 83 49 64Z',p.mid,p.ink),
      path('M54 62Q64 63 80 41Q77 54 63 60Q72 60 80 56Q76 65 63 65L73 68Q60 77 54 62Z',p.shade),
      path('M52 61Q57 52 66 50L77 38Q71 54 52 61Z',p.light),
      path('M55 61L70 52 63 59ZM56 65L71 62 66 66ZM60 69L70 68 66 70Z',elite?gold.light:'#f49430')
    ]),
    elite?crest(33,27,'#f9533e')+outline('M28 54Q40 60 49 53L44 59 38 66 35 61Z',gold.mid,gold.ink,1.6)+star(38,59,4,gold.light):path('M31 35L35 29 39 31 33 37Z',p.light),
    group('glint',[star(69,33,4,p.light),star(80,10,4.5,'#ffca43')])
  ].join('');
}

function frost(p,elite){
  return [
    group('tail',[
      outline('M50 68Q72 69 71 46L77 49Q81 24 93 21Q87 32 93 44L95 40Q99 76 77 84Q59 89 47 79Z',p.mid,p.ink),
      path('M76 67Q78 56 82 47L87 53Q91 44 88 30Q84 34 79 54L74 50Z',p.light),
      path('M59 74Q75 81 86 67L79 69Q88 60 93 49Q90 74 78 79L80 76Q73 85 57 81Z',p.shade),
      path('M56 72Q64 73 72 63L71 70 88 61Q80 71 68 74Z','#72c2ef'),
      line('M80 58L84 49M82 55L84 56 89 52',p.light)
    ]),
    outline('M33 63L56 52Q69 52 72 71L79 82 69 83 66 93 53 93 54 85 39 85 37 92 20 92 25 78Z',p.shade,p.ink),
    path('M24 89L28 82 34 84 35 90ZM57 90L62 85 67 85 65 91Z',p.mid),
    path('M61 70L70 66 68 71 74 78 68 76 65 83 60 79 58 84 56 79Z','#87b2dd'),
    group('forepaw',[
      outline('M32 63Q49 53 62 57L69 67 65 64 66 74 55 73 49 94 32 94 34 86 38 82 32 80Z',p.mid,p.ink,2.5),
      path('M38 91L41 85 47 87 46 93 35 93Z',p.light),
      path('M48 64L59 62 55 71 49 83 42 85 39 74Z',p.shade),
      line('M39 89L38 92M44 90L44 92M61 89L61 90M28 88L27 90',p.shade,1.25)
    ]),
    group('brow',[
      outline('M13 37L11 44 8 56 15 56 12 62 28 67 29 75 39 73 45 79 63 69 58 66 73 61 66 53 72 50 63 41 72 16Q56 15 47 31L32 29Q18 14 7 17Q7 32 13 37Z',p.mid,p.ink),
      path('M11 21L18 38 28 32Z',p.ink),
      path('M15 25L20 31 18 33Z','#c4789b'),
      path('M51 36Q55 24 68 19L61 41 58 34Z',p.ink),
      path('M57 32L65 23 60 33Z','#f9bccb'),
      path('M15 52L20 39 34 32 44 35 53 55 62 55 52 63 57 68 44 75 40 71 31 72 33 65 19 61Z',p.light),
      path('M23 39L33 47 43 34 52 39 41 53 31 56Z',p.mid),
      path('M56 42L66 49 59 52 67 59 50 63 55 58 47 60Z',p.shade),
      path('M16 49L9 55 20 54 14 50ZM35 59L43 68 42 63 54 62 45 69Z','#87abd7'),
      line('M52 45L56 43M53 47L59 45M53 50L58 48M56 58L60 56M43 71L46 71',p.light,1.25),
      elite?outline('M32 71L43 73 58 65 46 80 40 84 38 78Z',gold.mid,gold.ink,1.65)+star(42,77,4.5,gold.light):'',
      path('M13 42Q26 40 28 50L23 55 15 51ZM33 54Q34 42 52 40L49 49Q44 56 33 54Z',p.ink),
      group('eyes',[eye(20,48,p,.77),eye(40,48,p,.91)]),
      path('M21 56L30 55Q32 56 28 60Q26 63 21 56Z',p.ink),
      line('M26 59V61Q29 64 33 60',p.ink,1.3),
      path('M19 38L27 40 27 43 19 40ZM36 39L47 35 43 39 36 42Z',p.shade),
      outline('M21 35L16 24 18 10 23 22 33 17 27 28 30 35Z','#59b0e5',p.ink,2.4),
      path('M18 23L19 15 24 30 27 33 23 33Z','#bafaff'),
      outline('M38 33L46 20 44 7 52 13 53 18 62 10 59 23 51 27 48 36Z','#72d6fd',p.ink,2.4),
      path('M40 32L48 21 46 11 51 17 48 28 45 34ZM52 24L59 15 57 21Z','#e0feff'),
      elite?crest(34,32,'#6fb9fb'):outline('M29 35L33 29 36 35 32 40Z','#7ff0ff',p.shade,1.1)
    ]),
    group('glint',[star(54,19,6,'#ffffff'),star(85,38,5,p.light)])
  ].join('');
}

function starImp(p,elite){
  return [
    group('wing-back',[
      outline('M27 57Q10 42 12 28Q5 37 5 68Q10 60 18 70Z',p.mid,p.ink),
      path('M11 42Q8 52 8 61L15 61Z',p.shade)
    ]),
    group('tail',[
      line('M51 73Q60 95 86 73',p.ink,7),
      line('M53 73Q63 93 86 73',p.mid,3.5),
      outline('M78 73L85 71 88 64 91 72 96 74 89 77 85 84 83 78Z',p.glow,p.ink,1.7)
    ]),
    outline('M32 60Q22 74 27 81L34 80Q32 86 27 91Q44 94 52 82L57 90 66 85 61 77Q71 73 63 51Z',p.shade,p.ink),
    path('M33 74Q40 83 53 68L50 82 39 86 32 88 38 81Z',p.mid),
    star(45,79,6,p.glow),
    group('wing',[
      outline('M53 54Q64 35 91 23L85 34Q97 44 95 64Q81 58 76 70Q71 64 60 75Z',p.mid,p.ink),
      path('M65 50L82 36Q92 45 92 59Q82 55 75 66L67 65Z',p.shade),
      line('M89 26L81 36Q77 51 76 63M80 40L69 57',p.ink,1.9),
      path('M65 45L85 29 81 35 66 49Z',p.light),
      star(86,51,4,p.light)
    ]),
    group('mask',[
      outline('M19 35Q12 24 19 12L35 24 49 22Q55 11 70 9Q72 25 65 32Q74 48 61 62L65 66Q54 71 43 70L36 76 31 71Q15 70 10 56L14 55Q9 46 19 35Z',p.shade,p.ink),
      path('M21 18L31 25 23 32ZM55 26L67 14 63 30Z','#dc8fbc'),
      line('M21 16L32 24M19 19L18 24M54 22L60 16 66 13M15 43L17 39',p.light,1.65),
      path('M15 48Q14 36 33 28L48 26 61 33 42 35 33 41 28 38Z',p.mid),
      path('M13 53Q18 36 31 46Q49 35 60 43Q61 58 48 64L35 67Q12 64 13 53Z',p.ink),
      group('eyes',[eye(22,52,p,.94),eye(43,51,p,1.12)]),
      path('M27 60Q33 64 39 59L37 65 34 62 31 63 29 66Z','#f5ebff'),
      path('M17 58L23 60 21 61 17 60ZM47 58L55 55 53 58 47 60Z','#da81af'),
      path('M37 25C20 21 22 45 38 40L42 35Q28 39 37 25Z',p.glow),
      line('M32 26Q26 28 27 34',gold.light,1.6),
      spot(60,32,1.4,p.glow),spot(56,39,.9,p.light),spot(22,39,1,p.light),
      elite?outline('M34 72Q51 76 62 66L58 74 45 80Z',gold.mid,gold.ink,1.5):'',
      elite?crest(37,25,'#b17bdd'):star(41,29,3.8,p.light)
    ]),
    group('glint',[star(52,35,5,p.glow),star(13,75,5,p.glow),star(78,17,5.5,p.light)])
  ].join('');
}

const painters={moss,ember,frost,star:starImp};
export function cragArt(kind,elite=false){
  const key=typeof kind==='string'&&Object.prototype.hasOwnProperty.call(painters,kind)?kind:'moss';
  return `<svg xmlns="http://www.w3.org/2000/svg" class="crag-art crag-art-${key}${elite?' crag-art-elite':''}" viewBox="0 0 100 100" aria-hidden="true" focusable="false" stroke="none" stroke-linecap="round" stroke-linejoin="round">${group('pose',[painters[key](pigments[key],elite)])}</svg>`;
}
