/* Original stone skins. One contact silhouette, four mineral/material languages.
 * Geometry is local to the boulder: centre (0, 0), sides ±42.5, underside 43.
 * The caller rotates this complete fragment. No game state, CSS, or gameplay RNG.
 */
export const STONE_SKINS = Object.freeze([
  Object.freeze({id:'granite',name:'风化原石',description:'风、雨与漫长山路留下的棱角。',accent:'#738174'}),
  Object.freeze({id:'tideglass',name:'潮汐琉璃',description:'把一小片海，推向更高的地方。',accent:'#667ab5'}),
  Object.freeze({id:'moonstone',name:'龙纹月石',description:'银白矿石里，睡着一条月光的龙。',accent:'#9b8eb3'}),
  Object.freeze({id:'amber',name:'蜂蜜琥珀',description:'小蜜蜂把一整个夏天，藏进了金色的树脂里。',accent:'#cb8431'}),
]);

const OUTLINE='M-42.5 0C-42.5-23.5-23.5-42.5 0-42.5S42.5-23.5 42.5 0C42.5 24 23.5 43 0 43S-42.5 24-42.5 0Z';

// A chipped edge, a mineral wash and a distinct inclusion occupy the same
// 86-unit orb. All pigment, engraving and mineral flecks roll with the rock.
const MATERIALS={
  granite:{ink:'#303c3d',light:'#fff2c9',wash:['#d1ccad','#98a593','#647d76','#344849'],paint:granite,seed:871},
  tideglass:{ink:'#233655',light:'#d9ffef',wash:['#aff4da','#57bbc8','#2a699c','#182f60'],paint:tideglass,seed:147},
  moonstone:{ink:'#554660',light:'#fffce7',wash:['#fffbef','#ede6f6','#b2a1cb','#705a88'],paint:moonstone,seed:370},
  amber:{ink:'#572919',light:'#fff4ad',wash:['#fff299','#ffbe37','#d56814','#813011'],paint:amber,seed:943},
};
const fill=(d,color,alpha=1)=>`<path d="${d}" fill="${color}" opacity="${alpha}"/>`;
const line=(d,color,width,alpha=1)=>`<path d="${d}" stroke="${color}" stroke-width="${width}" opacity="${alpha}" fill="none"/>`;
const dot=(cx,cy,r,color,alpha=1)=>`<circle cx="${cx}" cy="${cy}" r="${r}" fill="${color}" opacity="${alpha}"/>`;
const shine=(x,y,r)=>`<g transform="translate(${x} ${y}) scale(${r})">${fill('M0-1Q.05-.08.72 0Q.05.08 0 1Q-.05.08-.72 0Q-.05-.08 0-1Z','#fffae5')}</g>`;

// Irregular chips in three grouped paths. The seed belongs to the material,
// never the mounting id, so the wardrobe and both cameras see the same stone.
function pigment({seed,light,ink},rough){
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  let pale='',dark='',dust='';
  for(let i=0;i<(rough?160:44);i++){
    const x=Math.round(rand()*84-42),y=Math.round(rand()*84-42);
    if(x*x+y*y>1700)continue;
    const size=(rough ? .55 : .3)+rand()**2*(rough?2.2:1);
    const d=`M${x} ${y}l${size.toFixed(1)} ${(-size*rand()*.69).toFixed(1)}-.3 .72z`;
    if(i%4===0)dust+=d;
    else if(i%2)pale+=d;
    else dark+=d;
  }
  return fill(dark,ink,.38)+fill(pale,light,.57)+line(dust,light,.45,.45);
}

// Inclusions catch the light along one edge of each lens.
function bubbles(points,ink,light){
  return points.map(([x,y,r])=>`<g transform="translate(${x} ${y}) scale(${r})">
    ${dot(0,0,1,ink,.41)}${dot(.14,.12,.78,light,.84)}${dot(-.4,-.46,.36,'#fffde6')}</g>`).join('');
}

function granite({light,ink}){
  // Cleavage planes cross a branching seam of smoky quartz with gold seams.
  const crack='M-44 16-32 15-25 9-20 9-15 3-4 2 0-7 6-8 8-14 21-19 23-26 36-33M-25 9-26-1-32-6-34-16M-15 3-16-7-9-11-9-17-14-20-17-40M-4 2 3 10 13 11 17 24 26 28 26 36M17 24 10 27 3 38-3 44M21-19 34-12 39-13';
  return [
    fill('M-42-3-37-25-16-40 14-43 12-33 1-28-9-12-26-8Z',light,.29),
    fill('M-40-24-16-32-6-32 12-39 21-35 2-29-2-23-22-18-34-10Z',light,.42),
    fill('M-42 2-33-9-20-17-15-18-9-11 2-10 13-19-4 2-24 10-42 12Z','#56695b',.46),
    fill('M-36 4-29-3-20-1-5-7 4-14-11 2-23 4Z','#c9c4a3',.55),
    fill('M-45 17-33 12-25 11-12 5-4 3 2 10 16 11 19 23 28 28 12 37-21 44Z','#435c57',.58),
    fill('M-44 20-32 15-22 14-16 8-5 6-9 10-21 16-12 16-29 23-34 31Z',light,.32),
    fill('M-24 30-8 24-1 21 15 14 8 24-11 36Z','#92a397',.61),
    fill('M-9 26 7 19-2 25-15 29Z',light,.33),
    fill('M19-18 30-29 45-4 31 6 29 18 15 23 17 8 26-2Z',ink,.37),
    fill('M0-4 7-9 11-15 20-18 23-4 10 8 4 7Z','#c7baa1',.44),
    fill('M-16 42 8 36 17 27 24 25 34 11 45 1 37 35 3 46Z',ink,.49),
    line('M-36-14-25-19-21-18-16-22-7-24M-32-21-22-26-9-28M-20 29-14 26-6 25 6 19M25-5 14 3 7 4M30 21 38 3',light,.73,.57),
    line('M-39-7-31-11-23-11M-13 19 2 14 6 15 14 9M-12 34-5 31M12-35 0-29M27 16 30 6 35 3',ink,.94,.7),
    line(crack,ink,2.35,.76),
    fill('M-44 14-32 13-27 7-20 7-14 1-6-.4-2-8 4-10 7-16 20-21 22-27 35-34 29-28 24-26 23-18 10-12 7-6 2-5-2 3-13 5-20 11-24 11-31 17-42 19Z','#dfc580',.96),
    line(crack,'#efd491',.96),
    line('M-34 14-27 8-20 8-15 2-5 1-1-8 5-9 7-15 20-20 22-27M4 9 14 10 16 18M-16-7-10-12-10-16',light,1.13),
    line('M-2-8-4-3-7 2M8-10 14-16 18-17M-31 17-25 10-20 9M-13 4-6 3','#936e38',.66),
    fill('M-24 3-23 7-20 4ZM-9-35 1-37-4-35ZM18 7 24 3 20 10ZM-21 21-16 19-17 22Z','#ebc876'),
  ].join('');
}

function tideglass({light,ink}){
  // Nested curved bands of glass follow the curl of a breaking wave.
  return [
    fill('M-46 2Q-29-13-15-13C2-13 12-30 35-26L49 45H-49Z','#278698',.62),
    fill('M-46 7C-16 11-14-8 7-14Q29-20 43-8V46H-46Z','#214c87',.73),
    fill('M-43 27C-21 27-9-1 9-4Q27-7 46 8V41L5 51Z',ink,.51),
    line('M-44-2Q-36-10-24-11M-42 8Q-30 5-24 0M-34 14Q-24 12-20 7M4-12Q22-23 42-10M18-11Q26-12 36-6',light,.69,.52),
    // The flukes narrow to a twisting, ribbed neck below the surface.
    `<g transform="translate(-6 -2) rotate(-19)">`,
    fill('M0 21C2 2-23 8-26-22C-20-15-6-22 0-7C7-23 21-13 27-22C24 2 5 1 5 12L8 19Z',ink,.68),
    fill('M1 19C1 1-23 7-25-21C-18-14-6-22 0-6C8-22 19-13 26-21C21 3 2-3 4 17Z','#8ad8d2'),
    fill('M0-6C-10-13-18-9-25-21C-18-14-6-22 0-6ZM0-6Q6-17 16-16L26-21Q22-13 17-13Q7-13 0-6Z',light),
    fill('M-24-19C-15-5-3-13 0-6L1 9Q-1 2-10 0T-24-19Z','#4695ad'),
    fill('M-1-5C-7-14-20-6-25-21Q-20-8-10-8Q-3-7 0 1Z','#f2ffee',.89),
    line('M-19-12Q-16-5-9-4L-4-2M-15-10Q-13-7-7-6M-10-2Q-3-2 0 4M20-14Q15-9 11-8T3 2M18-11Q15-7 11-6T6-2M1-6V9',light,.75),
    line('M23-15Q20-8 15-5M14-10Q7-10 2-4M-20-11Q-17-4-11-3','#28758e',.74),'</g>',
    fill('M-43 20C-25 29-9 21-1 9C17-18 35-8 34 6Q29 0 23 4C14 9 11 29-9 35Q-25 38-43 23Z','#3194b4'),
    fill('M-34 25Q-8 25 2 7C16-13 34-7 34 6Q26-4 20 7Q16 14 10 17Q17 5 11 8Q-5 30-34 25Z','#83d7d2'),
    fill('M-29 25C4 21 4-17 28-6L26-6Q34-6 34 5Q29 0 24 3L27 1Q21 0 17 5Q18-2 12 4Q8 3 5 9Q-7 25-29 25Z','#e1fbe8'),
    fill('M7 7Q14-5 22-3Q15-8 7 7M17-6Q25-12 31-6Q23-8 17-6M30-3Q38 0 34 7L32 4Z',light),
    dot(32,-6,1.17,light),dot(34.8,-3.2,.88,light),dot(23,-10,.8,light),
    line('M-36 19Q-20 27-6 10M-30 29Q-13 34-2 22L6 14M-21 32Q-7 33 5 21M9 29Q15 29 20 21T33 12M14 32Q22 32 25 25',light,1.07,.76),
    fill('M-29 33Q-6 42 11 27Q24 12 39 20Q23 19 18 30L16 27Q-5 45-29 33Z','#70c8ce',.65),
    bubbles([[-22,2,1.7],[-26,6,.85],[26,-21,2.4],[21,-24,1],[14,-9,1],[30,8,1.3],[24,10,.7]],ink,light),
  ].join('');
}

function moonstone({ink,light}){
  // Pearly fractures behind a crescent carved in relief. Both the dragon's
  // spine and the opposing crescent taper to a hairline at the tail.
  const crescent='M9-30C-26-22-24 18 6 24Q18 27 30 15C13 46-33 29-32-3C-30-24-9-35 9-30Z';
  const dragon='M-11 11C-9 20 6 20 14 11Q20 5 15-4L20-3L16-9L22-10L15-14L19-17L13-18L13-27L7-21L3-31L1-21L-9-18L-8-15L-16-9L-13-4L-5-7L3-7L-1-3L5-5C14 8-3 18-11 11Z';
  return [
    fill('M-46-3-28-34-2-44 18-38-6-32-21-15Z',light,.81),
    fill('M18-40 28-25 15-13 23-8 40-10 28-27 38-24Z','#9188bb',.66),
    fill('M-42 17-28 9-4 20 7 7 13 12 28 6 37-7 48 0 35 38 0 44-37 33Z','#8c7caf',.57),
    fill('M-17 42-3 28 12 27 31 9 43-1 34 19 27 25 9 41Z','#bfc8e6',.87),
    fill('M-42 5-30-11-16-14-21 6-30 18Z','#bdd1e7',.55),
    line('M-40-19-27-16-22-21-16-22-10-39M19-39 19-30 26-26 28-18 41-10M-41 3-35 7-30 18-18 24-16 35M17 41 20 31 28 28 36 14 46 14','#b38855',.84),
    line('M-40-17-26-14-21-20-14-21-8-39M19-33 24-22 30-20 35-15M21 38 22 32 31 27 38 14',light,.99),
    `<g transform="rotate(-9)">`,
    fill(crescent,'#f6d895'),line(crescent,'#a77a4a',.8),
    fill('M-22-21C-37-4-26 22 1 28Q-16 21-22 4Q-26-7-15-23Z',light),
    line('M-23-13Q-29 7-11 21M-7 23Q0 26 7 26',light,1.45),
    fill(dragon,'#624980'),line(dragon,ink,1.03),
    fill('M-10 12Q2 22 15 9Q21 4 13-10L15 0Q14 10 9 13Q-1 19-10 12Z','#a090bf'),
    fill('M-11-11-5-16 5-19 3-15-3-12Z','#b3a0cf'),
    fill('M-6-15Q-2-16 2-16Q-2-10-6-15Z','#f7d388'),
    dot(-2.5,-14.35,.82,ink),dot(-12.6,-8.55,.74,light),
    line('M-12-6Q-3-11 1-10Q8-12 9 0M10 3Q11 10 3 13M-4 14Q0 15 2 14','#f6d694',1.1),
    line('M-10-6C-8-3-11-3-16-2S-19 6-16 4M-10-5C-11-2-7 0-4-1S0 1-1 2.5',ink,.81,.83),
    line('M14-8Q10-9 8-12M16-13Q11-13 10-16M11-17 11-20M14-3 10-5M15 2 12 1M14 6 12 5M12 10 10 9','#cbc2de',.76),
    dot(-10,3,3.2,'#b68242'),dot(-10,3,2.35,'#ffe6a4'),dot(-10.5,2.3,1,light),'</g>',
    shine(24,-4,6.4),shine(29,-11,2.5),shine(-17,-29,3.8),shine(-30,8,2.6),
  ].join('');
}

function amber({ink,light}){
  // A bee preserved in resin, with paired translucent fore- and hindwings.
  const wings=[-1,1].map(s=>`<g transform="scale(${s} 1)">
    ${fill('M4-3Q18-7 18 6C16 11 8 5 4-3Z','#eb9e36')}
    ${line('M4-3Q18-7 18 6C16 11 8 5 4-3ZM6-3 15 4','#803d12',.87)}
    ${fill('M3-5C10-13 23-23 25-13C27-4 14 1 3-3Z','#fff1a1',.87)}
    ${line('M3-5C10-13 23-23 25-13C27-4 14 1 3-3Z','#754011',1.08)}
    ${line('M5-5Q13-8 23-15M8-5 15-5 21-10 19-13M15-5 17-3M12-8 12-12M16-10 16-15','#ad6830',.72)}
    ${line('M3-8 9-12 12-19M5-3 11 2 13 8M4 0 10 9 8 16M2-12Q3-17 8-18',ink,1.1)}
  </g>`).join('');
  return [
    fill('M-44-9-27-23-19-35-2-42 20-39 8-34-5-32-26-11-40-5Z','#fff1a2',.53),
    fill('M-42 27 3 11 13 10 33-4 39-20 44-8 31 3 12 16 7 15-15 24Z','#ffc94e',.57),
    fill('M-28 31-7 31 14 22 31 14 38 7 31 23 19 31 3 33-3 37-20 36Z','#f59426',.89),
    fill('M-12 37 4 31 30 18 34 11 37 16 23 29 9 33Z','#ffe475',.89),
    line('M-17 32 18 20 32 11M-38-8-32-18-21-24M-20-26-7-32M7 38 16 34 28 30',light,.94,.84),
    `<g transform="translate(-23 14) rotate(18)" stroke="#ffdf7e" stroke-width=".92" fill="#a44816" fill-opacity=".32">`,
    '<path d="M-6-3.5 0-7 6-3.5V3.5L0 7-6 3.5Z M6-3.5 12-7 18-3.5V3.5L12 7 6 3.5M0 7V14L6 17.5 12 14V7M-6 3.5-12 7-18 3.5V-3.5L-12-7-6-3.5"/></g>',
    `<g transform="translate(4 -2) rotate(38)">${wings}`,
    fill('M-5 1Q-10 9 0 20Q10 9 5 1Z',ink),
    fill('M-5 4Q0 6 5 4L5 7Q0 9-5 7ZM-4.5 10Q0 12 4.5 10L3 13Q0 14-3 13Z','#ffc948'),
    dot(0,-11,4.2,ink),dot(0,-4,6,ink),
    fill('M-4-2Q-5-9 1-8Q-2-5-4-2Z','#b37528'),
    line('M-3-12Q-2-14 0-14M-4 1Q0 3 4 1','#ffd36a',.84),'</g>',
    bubbles([[-24,-8,2.7],[-20,-13,1.2],[-27,-14,.85],[-4,-28,1.8],[23,14,1.8],[19,16,.87],[31,-13,1.2],[0,26,1.15]],ink,light),
  ].join('');
}

// Two passes of edge lighting: a quiet reflected rim at every angle, then
// broken highlights along the individual facets of polished minerals.
function edge(material,rough){
  const {light,ink}=material;
  return [
    line(OUTLINE,ink,4,.32),
    line('M-39 4Q-39-8-33-17M-31-21Q-27-29-15-34M-12-35Q-6-38 2-38M34 17Q28 32 12 37',light,rough ? .93 : 1.15,.76),
    line('M-39-6Q-38-15-31-23M-8-39Q7-42 20-35M38-4Q40 6 36 13M-35 18Q-28 31-15 35',ink,.76,.61),
    rough ? '' : fill('M-40-3C-39-22-22-39 .5-40L-8-38C-16-37-31-31-36-12Z','#fffef4',.83)
      +fill('M-32-15Q-29-28-14-31Q-25-25-28-17Z',light,.65)
      +fill('M21 32Q35 22 36 9Q37 25 21 32Z',light,.57)
      +line('M-14-38-8-39M-35-20-32-24M-38 10-37 14M12-37 16-36','#fffff2',1.5,.9)
  ].join('');
}

/** Return a self-contained SVG fragment; give each mounted instance a distinct uid. */
export function renderStoneSkin(id='granite',uid='stone') {
  const skin=STONE_SKINS.find(item=>item.id===id)?.id||'granite';
  const prefix=`skin-${String(uid).replace(/[^A-Za-z0-9_-]/g,'-')}-${skin}`;
  const material=MATERIALS[skin],rough=skin==='granite';
  const stops=material.wash.map((color,i)=>`<stop offset="${[0,.43,.78,1][i]}" stop-color="${color}"/>`).join('');
  return `<g data-stone-skin="${skin}" stroke="none" stroke-linecap="round" stroke-linejoin="round">
    <defs>
      <clipPath id="${prefix}-clip">${fill(OUTLINE,'#fff')}</clipPath>
      <radialGradient id="${prefix}-mineral" cx=".47" cy=".47" r=".56" fx=".33" fy=".24">${stops}</radialGradient>
      <radialGradient id="${prefix}-depth" cx=".5" cy=".5" r=".51" fx=".36" fy=".33">
        <stop stop-color="${material.light}" stop-opacity=".18"/>
        <stop offset=".53" stop-color="${material.light}" stop-opacity="0"/>
        <stop offset=".69" stop-color="${material.ink}" stop-opacity=".06"/>
        <stop offset=".93" stop-color="${material.ink}" stop-opacity=".48"/>
        <stop offset="1" stop-color="${material.ink}" stop-opacity=".23"/>
      </radialGradient>
    </defs>
    ${fill(OUTLINE,'url(#'+prefix+'-mineral)')}
    <g clip-path="url(#${prefix}-clip)">
      ${material.paint(material)}${pigment(material,rough)}
      ${fill(OUTLINE,'url(#'+prefix+'-depth)')}${edge(material,rough)}
    </g>
    ${line(OUTLINE,material.ink,1.62)}
  </g>`;
}
