/* Original engraved plates, composed in logical 800 × 460 units.
 * Grammar: restrained mineral ink, fine structural strokes, one-sided hatching,
 * seeded stipple, and distinctive silhouettes. Rendering never consumes game RNG.
 * Nodes, labels, routes and the outer map furniture belong to journey-map.js.
 */
const P = Object.freeze({
  paper: '#f6f1e5', cream: '#eee7d2', ink: '#283739', muted: '#656656',
  ocean: '#283f48', line: '#829593', star: '#c8ceb8', gold: '#d5b88a',
  copper: '#b77755', copperDark: '#91543f', copperLight: '#dca77f',
  land: '#c9c7aa', relief: '#b0b59c', green: '#657a72', deepGreen: '#496364',
  ochre: '#a68a5f', paleBlue: '#b8c6bf', book: '#f0dfb7',
});
const n = value => Number(value.toFixed(2));
const path = (d, stroke=P.line, width=1, fill='none', extra='') => `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}" ${extra}/>`;
const circle = (x,y,r,fill,extra='') => `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="${fill}" ${extra}/>`;
const text = (x,y,value,color=P.star,size=12,extra='') => `<text x="${x}" y="${y}" fill="${color}" stroke="none" font-family="var(--serif,serif)" font-size="${size}" ${extra}>${value}</text>`;
function random(seed) { let value=seed>>>0; return () => {value=(Math.imul(value,1664525)+1013904223)>>>0;return value/4294967296;}; }
function starField(seed, dense=false) {
  const rand=random(seed), stars=[];
  for(let i=0;i<(dense?155:88);i++) {
    const x=28+rand()*744,y=32+rand()*377;
    if((x>705&&y<108)||(y>375&&x<380)) continue;
    const r=i%23===0?1.65:i%6===0?1:.5;
    stars.push(circle(x,y,r,i%6===0?P.gold:P.star,`opacity="${i%6===0?.8:.34}"`));
    if(i%23===0)stars.push(path(`M${n(x-4)} ${n(y)}h8M${n(x)} ${n(y-4)}v8`,P.gold,.55,'none','opacity=".65"'));
  }
  return stars.join('');
}
function engravingDefs(uid) {
  return `<defs>
    <pattern id="${uid}-night-engrave" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(-25)"><path d="M0 0V5" stroke="${P.ocean}" stroke-width="1" opacity=".4"/></pattern>
    <pattern id="${uid}-paper-engrave" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><path d="M0 0V4" stroke="${P.green}" stroke-width=".7" opacity=".42"/></pattern>
    <pattern id="${uid}-book-engrave" width="4" height="4" patternUnits="userSpaceOnUse"><path d="M0 1H4" stroke="${P.ochre}" stroke-width=".65" opacity=".42"/></pattern>
    <clipPath id="${uid}-mars-disc"><circle cx="426" cy="188" r="48"/></clipPath>
    <clipPath id="${uid}-earth-disc"><circle cx="270" cy="281" r="23"/></clipPath>
  </defs>`;
}
function orbit(cx,cy,rx,ry,offset=0) {
  const ticks=[];
  for(let i=0;i<96;i++) {
    const a=i*Math.PI*2/96+offset, x=cx+Math.cos(a)*rx,y=cy+Math.sin(a)*ry;
    if(x<24||x>774||y<34||y>419||(x>714&&y<107))continue;
    const len=i%8===0?5.5:2.5;
    ticks.push(path(`M${n(x)} ${n(y)}l${n(Math.cos(a)*len)} ${n(Math.sin(a)*len*.7)}`,P.line,.65,'none',`opacity="${i%8===0?.6:.34}"`));
  }
  return `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="none" stroke="${P.line}" stroke-width=".7" opacity=".32"/>${ticks.join('')}`;
}
function sun() {
  const rays=Array.from({length:40},(_,i)=>{
    const a=i*Math.PI/20, x=80+Math.sin(a)*43,y=248-Math.cos(a)*43,rad=i%2?48:53;
    return path(`M${n(x)} ${n(y)}L${n(80+Math.sin(a)*rad)} ${n(248-Math.cos(a)*rad)}`,P.gold,i%2?.6:1,'none','opacity=".65"');
  }).join('');
  let marks='';
  for(let i=0;i<8;i++) {const y=225+i*6;marks+=path(`M${50+i%3*3} ${y}q26 -8 57 0`,P.copperDark,.6,'none','opacity=".35"');}
  return `<g>${rays}${circle(80,248,37,P.gold,`stroke="${P.copperLight}" stroke-width="1.5"`)}${circle(80,248,32,'none',`stroke="${P.cream}" stroke-width=".65" opacity=".6"`)}${marks}${circle(68,240,2.5,P.ochre,'opacity=".65"')}${circle(92,257,1.6,P.ochre,'opacity=".65"')}</g>`;
}
function mars(uid) {
  const rand=random(5849),craters=[];
  for(let i=0;i<25;i++) {
    const x=386+rand()*84,y=145+rand()*89,r=1+rand()*4;
    if((x-426)**2+(y-188)**2>45**2||(x>398&&x<424&&y>156&&y<180))continue;
    craters.push(`<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(r)}" ry="${n(r*.6)}" fill="${P.copperDark}" opacity=".46"/>`);
    craters.push(path(`M${n(x-r)} ${n(y+.5)}q${n(r)} ${n(r)} ${n(r*2)} 0`,P.copperLight,.65));
  }
  return `<g>${circle(426,188,48,P.copper,`stroke="${P.copperLight}" stroke-width="1.15"`)}<g clip-path="url(#${uid}-mars-disc)">
    ${path('M421 137C441 150 452 182 445 210Q438 229 421 239H477V132Z',P.copperDark,0,P.copperDark,'opacity=".44"')}
    ${path('M435 140C454 163 467 201 435 239H480V133Z','none',0,`url(#${uid}-night-engrave)`)}
    ${path('M382 177q18-18 36-14t46 6M386 215q19-11 30-1t46-8',P.copperDark,2,'none','opacity=".32"')}
    ${path('M390 194q14 7 30-1t22 0l-8 7-18 3-9-3-12 2',P.copperDark,1.8,'none','opacity=".68"')}
    ${craters.join('')}
    <g transform="translate(409 169) rotate(-16)">
      <ellipse rx="13" ry="8" fill="${P.copperLight}" opacity=".65"/>
      <ellipse rx="10" ry="6" fill="none" stroke="${P.copperDark}" stroke-width=".65"/>
      <ellipse rx="6.8" ry="4.2" fill="none" stroke="${P.copperDark}" stroke-width=".7"/>
      <ellipse rx="3.2" ry="1.9" fill="${P.copperDark}"/>
      ${path('M-8 4l-4 4M4 4l4 5M6-3l5-2',P.copperDark,.6)}
    </g>
    ${path('M411 140q13-2 22 3l-5 5-12-1Z','none',0,P.cream,'opacity=".65"')}
  </g></g>`;
}
function asteroid(uid) {
  return `<g transform="translate(621 276)">
    ${path('M-31-4 -25-23 -9-32 12-28 28-16 34 6 22 27 3 33-18 24-30 9Z',P.star,1.1,'#8e938b')}
    ${path('M4-29 23-17 28 4 17 25 3 33 22 27 34 6 28-16 12-28Z','none',0,P.ocean,'opacity=".4"')}
    ${path('M4-29 23-17 28 4 17 25 3 33 22 27 34 6 28-16 12-28Z','none',0,`url(#${uid}-night-engrave)`)}
    <ellipse cx="-8" cy="-10" rx="14" ry="10" fill="#657a72" stroke="${P.star}" stroke-width=".75" transform="rotate(-19)"/>
    ${path('M-19-8q11-10 21-2M-20-3q10-9 21-2',P.ocean,.6)}
    ${circle(-17,10,4,P.green,`stroke="${P.star}" stroke-width=".6"`)}
    ${circle(13,-17,3,P.green,`stroke="${P.star}" stroke-width=".6"`)}
    ${path('M2 13l7 5 2 8M-21-20l8 3M16 2l8 4',P.ocean,.8,'none','opacity=".6"')}
  </g>`;
}
function solar(uid) {
  const dustRand=random(624),dust=Array.from({length:72},(_,i)=>{
    const a=-.6+dustRand()*1.65,r=510+dustRand()*26;
    const x=80+Math.cos(a)*r,y=248+Math.sin(a)*r*.54;
    return circle(x,y,.5+dustRand(),P.star,'opacity=".32"');
  }).join('');
  return `${starField(618)}<g>${orbit(80,248,178,95)}${orbit(80,248,280,151)}${orbit(80,248,405,210)}${orbit(80,248,583,286)}${dust}</g>
    ${sun()}
    ${circle(183,182,6,P.relief,`stroke="${P.star}" stroke-width=".7"`)}
    ${circle(222,346,10,P.ochre,`stroke="${P.gold}" stroke-width=".8"`)}
    ${circle(270,281,23,'#567b82',`stroke="#91b2a7" stroke-width="1"`)}
    <g clip-path="url(#${uid}-earth-disc)">
      ${path('M255 264l8-7 7 5 1 6 9 2 7 8-4 5-11-3-5 7-8-3-7-9Z M264 288l10 3 2 14-7 3-8-9Z','none',0,P.relief)}
      ${path('M273 255q13 26-2 52h25v-53Z','none',0,P.ocean,'opacity=".33"')}
      ${path('M247 274q24-7 46 1M249 287q20-7 43 0',P.cream,.55,'none','opacity=".5"')}
    </g>
    ${mars(uid)}${asteroid(uid)}
    ${text(80,315,'太 阳',P.gold,13,'text-anchor="middle" letter-spacing="2"')}
    ${text(270,322,'地 球',P.star,12,'text-anchor="middle" letter-spacing="2"')}
    ${text(426,120,'火 星',P.gold,14,'text-anchor="middle" letter-spacing="3"')}
    ${text(621,229,'灶神星',P.star,12,'text-anchor="middle"')}
    ${path('M460 163l37-26h40',P.line,.65)}${text(504,129,'盾状火山',P.star,10)}
    ${text(71,70,'SYSTEMA SOLARE',P.gold,12,'letter-spacing="3" opacity=".85"')}
    ${path('M70 82h147',P.gold,.55,'none','opacity=".65"')}
    ${text(71,101,'从一颗尘埃，走向另一颗星。',P.star,11,'opacity=".85"')}
    ${text(527,382,'小 行 星 带',P.star,11,'letter-spacing="3" opacity=".65"')}`;
}
function galaxy() {
  const rand=random(907),arms=[],dust=[];
  for(let arm=0;arm<4;arm++) {
    for(let strand=0;strand<5;strand++) {
      const pts=[];
      for(let i=0;i<95;i++) {
        const a=.3+i*.057,r=7+i*1.85+strand*2.1;
        const theta=a+arm*Math.PI/2;
        pts.push(`${i===0?'M':'L'}${n(Math.cos(theta)*r)} ${n(Math.sin(theta)*r*.47)}`);
      }
      arms.push(path(pts.join(''),strand===2?P.gold:P.star,strand===2?1.5:.55,'none',`opacity="${strand===2?.38:.23}"`));
    }
    for(let i=0;i<135;i++) {
      const a=.4+rand()*5.1,r=(a-.1)*32+(rand()-.5)*24,theta=a+arm*Math.PI/2;
      dust.push(circle(Math.cos(theta)*r,Math.sin(theta)*r*.47,.35+rand()*.9,i%5===0?P.gold:P.star,`opacity="${n(.2+rand()*.5)}"`));
    }
  }
  return `<g transform="translate(284 245) rotate(-23)">
    <ellipse rx="185" ry="96" fill="none" stroke="${P.line}" stroke-width=".55" stroke-dasharray="2 5" opacity=".5"/>
    <ellipse rx="197" ry="104" fill="none" stroke="${P.line}" stroke-width=".45" opacity=".25"/>
    ${arms.join('')}${dust.join('')}
    <ellipse rx="25" ry="13" fill="${P.gold}" opacity=".16"/>
    <ellipse rx="18" ry="9" fill="${P.gold}" opacity=".35"/>
    <ellipse rx="9" ry="5" fill="${P.cream}" opacity=".9"/>
  </g>`;
}
function cosmicBook(uid) {
  let pages='';
  for(let i=0;i<6;i++) pages+=path(`M-39 ${-13+i*5}q18-7 37 2m4 0q19-9 37-2`,P.ochre,.75);
  return `<g transform="translate(591 158) rotate(-16)">
    <ellipse cx="0" cy="8" rx="64" ry="41" fill="none" stroke="${P.gold}" stroke-width=".7" opacity=".4"/>
    <ellipse cx="0" cy="8" rx="74" ry="47" fill="none" stroke="${P.line}" stroke-width=".55" stroke-dasharray="1 5" opacity=".6"/>
    ${path('M-48-21q24-10 48 2 24-12 48-2v56q-24-7-48 5-24-12-48-5Z',P.gold,1.1,P.ochre)}
    ${path('M-44-27q24-9 44 4 20-13 44-4v57q-23-8-44 5-21-13-44-5Z',P.gold,.8,P.book)}
    ${path('M0-23v58',P.ochre,1.3)}${pages}
    ${path('M-43 21q21-6 42 7m3 0q21-13 42-7',P.ochre,.7)}
    ${path('M-29-31q-9-17-2-27 11 3 18 17Z',P.star,.8,P.cream,'opacity=".6"')}
    ${path('M18-30q11-18 24-16l-2 19-21 10Z',P.gold,.8,P.book,'opacity=".6"')}
    ${circle(-57,3,2,P.gold)}${circle(59,12,2,P.gold)}
  </g>`;
}
function cosmos(uid) {
  const nodes=[[416,314],[464,277],[500,288],[535,238],[593,256],[650,230],[709,263],[685,318],[616,337],[534,355]];
  const line=nodes.map(([x,y],i)=>`${i?'L':'M'}${x} ${y}`).join('');
  const constellations=`${path(line,P.line,.75,'none','opacity=".65"')}${path('M464 277 479 349 534 355M593 256 616 337 685 318M650 230 653 178',P.line,.6,'none','opacity=".4"')}${nodes.map(([x,y],i)=>circle(x,y,i%3===0?2.1:1.2,i%3===0?P.gold:P.star)).join('')}`;
  return `${starField(1827,true)}${galaxy()}${constellations}${cosmicBook(uid)}
    ${text(116,91,'银河的潮汐',P.gold,15,'letter-spacing="4"')}
    ${path('M117 103h126M163 112l27 29',P.line,.75)}
    ${text(109,363,'旋 臂 · 尘 埃 · 星 光',P.star,11,'letter-spacing="2" opacity=".8"')}
    ${text(525,394,'此处以后，地图尚未写完。',P.star,11,'opacity=".8"')}
    ${path('M66 198v-18h18M68 180l26 17M391 354v18h-18',P.line,.65,'none','opacity=".6"')}`;
}
function cloud(x,y,w=1) {
  return `<g transform="translate(${x} ${y}) scale(${w})" opacity=".55">
    ${path('M-38 4q-6-9 6-13 7-3 12 1 0-13 13-14 14-2 19 12 12-7 18 5 12 0 12 9H-34',P.green,.8,P.paper)}
    ${path('M-22 0q11-5 18-1m12-4q8-3 14 2M-32 10h39m9 0h12',P.green,.6)}
  </g>`;
}
function island(x,y,seed,uid) {
  const rand=random(seed),hatching=[];
  for(let i=0;i<13;i++) {
    const xx=-44+i*7,yy=8+Math.abs(xx)*.1;
    hatching.push(path(`M${xx} ${n(yy)}l${n((rand()-.5)*5)} ${n(7+rand()*12)}`,P.green,.6,'none','opacity=".6"'));
  }
  return `<g transform="translate(${x} ${y})">
    <ellipse cy="53" rx="33" ry="4" fill="${P.paleBlue}" opacity=".3"/>
    ${path('M-54 5-40 27-25 35-12 43 0 32 13 47 23 31 43 25 55 6Z',P.green,.9,P.relief)}
    ${path('M-54 5-40 27-25 35-12 43 0 32 13 47 23 31 43 25 55 6Z','none',0,`url(#${uid}-paper-engrave)`)}
    ${path('M-56 3-43-9-20-13 3-10 20-14 45-5 57 5 41 16 18 18-4 15-25 20-44 12Z',P.green,1,P.land)}
    ${path('M-50 6-30 10-11 7 10 10 33 6 50 9',P.paper,.75)}
    ${hatching.join('')}
  </g>`;
}
function city(x,y,uid) {
  const blocks=[[-39,-18,18,42],[-18,-9,20,72],[5,-10,19,54],[28,-17,15,33]];
  return `<g transform="translate(${x} ${y})">
    ${blocks.map(([bx,by,w,h],i)=>{
      const top=by-h,lines=[];
      for(let row=top+8;row<by-4;row+=9)for(let col=bx+4;col<bx+w-2;col+=6)lines.push(path(`M${col} ${row}v3`,i%2?P.book:P.paper,1.7));
      return `${path(`M${bx} ${by}V${top}l${w} -6v${h}Z`,P.deepGreen,.85,i%2?P.green:P.relief)}${path(`M${bx+w} ${top-6}l7 5v${h}l-7-5Z`,P.deepGreen,.8,P.deepGreen)}${path(`M${bx} ${top}l7 4 ${w}-5-7-5Z`,P.deepGreen,.7,P.land)}${lines.join('')}`;
    }).join('')}
    ${path('M-10-88v-16m-3 7h6M-49 7l21-5M24 9l20-6',P.deepGreen,.8)}
    ${path('M-39-19l0-23 13 0',P.ochre,2)}
    ${path('M15-57v21h7',P.ochre,1.7)}
    ${path('M-42 6l11-6 14 8 20-9 20 7 17-9',P.paper,.85)}
  </g>`;
}
function babel(x,y,uid) {
  let windows='';
  for(let floor=0;floor<4;floor++) {
    const yy=-15-floor*18,w=33-floor*5;
    for(let col=-w+5;col<w;col+=10)windows+=path(`M${col} ${yy}v-6q2-4 4-1v5`,P.ochre,.8,'none');
  }
  return `<g transform="translate(${x} ${y})">
    ${path('M-43 3-38-18-31-22-28-39-22-42-18-58-10-61-9-76 8-76 10-61 19-58 22-42 29-39 32-22 38-18 43 3Z',P.ochre,1,P.book)}
    ${path('M8-76 10-61 19-58 22-42 29-39 32-22 38-18 43 3H7V-76Z','none',0,`url(#${uid}-book-engrave)`)}
    ${path('M-43 3q38-18 82-5M-38-18q34-15 71-5M-28-39q25-11 53-4M-18-58q17-8 35-3',P.ochre,1.5)}
    ${windows}
    ${path('M-44 8q45 9 88 0M-8 1v-10q8-10 16 0V1',P.ochre,1)}
    ${path('M-8-76v-6h16v6M0-82v-9',P.ochre,1)}
    ${path('M-42 14h83M-35 18h70',P.green,.7)}
  </g>`;
}
function bookStack(x,y,uid) {
  const books=[[-38,1,74,12,-8],[-32,-12,65,11,5],[-22,-25,51,12,-6],[-11,-40,39,10,7]];
  return `<g transform="translate(${x} ${y})">
    ${books.map(([bx,by,w,h,a],i)=>`<g transform="rotate(${a} ${bx+w/2} ${by})">
      ${path(`M${bx} ${by}l${w} -10v${h}l-${w} 10Z`,P.ochre,.8,i%2?P.cream:P.book)}
      ${path(`M${bx} ${by+2}l${w} -10v${h-3}l-${w} 10Z`,'none',0,`url(#${uid}-book-engrave)`)}
      ${path(`M${bx-3} ${by-2}l${w+6}-10m-${w+6} ${h+3}l${w+6}-10`,i%2?P.green:P.ochre,2)}
      ${path(`M${bx} ${by}v${h}`,P.ochre,2.5)}
    </g>`).join('')}
    ${path('M-10-52q19-5 33-21l-1 22q-15 14-30 13Z',P.ochre,.8,P.paper)}
    ${path('M-5-47q11-4 21-13m-19 18q9-3 18-10',P.ochre,.6)}
    ${path('M27-63q4-16 18-13l-6 21-12-8Z',P.ochre,.7,P.cream)}
    ${path('M-36-55q-10-13-21-6l11 17Z',P.ochre,.65,P.paper)}
  </g>`;
}
function library(x,y,uid) {
  let arches='',books='';
  for(let floor=0;floor<2;floor++)for(let col=0;col<5;col++) {
    const xx=-35+col*15,yy=-39+floor*23;
    arches+=path(`M${xx} ${yy}v-12q5-9 10 0v12Z`,P.ochre,.8,P.cream);
    books+=path(`M${xx+2} ${yy-1}v-10m3 10v-8m3 8v-11`,P.green,1);
  }
  return `<g transform="translate(${x} ${y})">
    ${path('M-46 7V-61L0-80 46-61V7Z',P.green,1,P.book)}
    ${path('M-46-61 0-80 46-61 0-67Z',P.green,1,P.relief)}
    ${path('M0-67 46-61V7H0Z','none',0,`url(#${uid}-paper-engrave)`)}
    ${arches}${books}
    ${path('M-48-37h96M-48-14h96M-45 9h90M-49 14h98M-54 19H54',P.green,1)}
    ${path('M-8 7v-15q8-12 16 0V7',P.green,1,P.deepGreen)}
    ${path('M-43-61v69M-17-64v70M17-64v70M43-61v69',P.green,1.5)}
    ${path('M-10-74v-9l10-5 10 5v9',P.green,.8,P.book)}
    ${path('M-58-41q-10-12-19-7l9 18Z',P.ochre,.6,P.paper)}
  </g>`;
}
function memory(x,y,uid) {
  const blocks=[[-34,-3,63,16],[-27,-24,54,15],[-19,-44,43,14],[-9,-63,30,12]];
  return `<g transform="translate(${x} ${y})">
    ${blocks.map(([bx,by,w,h],i)=>`<g>
      ${path(`M${bx} ${by}l${w*.48} -10 ${w*.52} 10v${h}l-${w*.52} 11-${w*.48}-11Z`,P.green,.9,i%2?P.land:P.book)}
      ${path(`M${bx} ${by}l${w*.48} 10 ${w*.52}-10M${n(bx+w*.48)} ${by+10}v${h+1}`,P.green,.75)}
      ${path(`M${n(bx+w*.48)} ${by+10}l${w*.52}-10v${h}l-${w*.52} 11Z`,'none',0,`url(#${uid}-paper-engrave)`)}
      ${path(`M${bx+7} ${by+8}l8 3m-7 1 6 2`,P.ochre,.75)}
    </g>`).join('')}
    ${path('M-6-88q9-9 18 0v12q-9 9-18 0Z',P.ochre,.9,P.book)}
    ${circle(3,-81,2,P.ochre)}${path('M3-80v5',P.ochre,.85)}
    ${path('M-34-39q-12-3-17 6t6 17m38-80v-9m-15 9-5-5m33 5 5-5',P.ochre,.7)}
  </g>`;
}
function dream(uid) {
  const thread='M47 359C95 336 71 204 180 235S238 347 322 298 364 161 454 184 519 317 602 289 664 164 756 200';
  return `<g>
    ${path(thread,P.paleBlue,19,'none','opacity=".27"')}
    ${path(thread,P.green,.6,'none','stroke-dasharray="2 5" opacity=".38"')}
    ${cloud(81,124,.8)}${cloud(369,102,.7)}${cloud(661,122,.85)}${cloud(249,356,1.2)}${cloud(525,347,1)}
    ${island(126,284,42,uid)}${city(126,280,uid)}
    ${island(265,176,96,uid)}${babel(265,172,uid)}
    ${island(404,276,123,uid)}${bookStack(404,269,uid)}
    ${island(541,175,186,uid)}${library(541,168,uid)}
    ${island(681,279,200,uid)}${memory(681,271,uid)}
    ${text(65,393,'万物皆可攀，故事自有山脊。',P.muted,12,'letter-spacing="1"')}
    ${path('M591 389h150m-119-5 10 10m8-10 10 10m8-10 10 10',P.ochre,.6,'none','opacity=".55"')}
  </g>`;
}
/** Render a decorative SVG fragment only; all interaction stays in the map controller. */
export function renderCelestialArt(id,uid='celestial-map') {
  const safeUid=String(uid).replace(/[^a-zA-Z0-9_-]/g,'-');
  const content=id==='solar'?solar(safeUid):id==='cosmos'?cosmos(safeUid):id==='imagination'?dream(safeUid):'';
  return content?`<g class="jm-celestial-art" aria-hidden="true" pointer-events="none" stroke-linecap="round" stroke-linejoin="round">${engravingDefs(safeUid)}${content}</g>`:'';
}
