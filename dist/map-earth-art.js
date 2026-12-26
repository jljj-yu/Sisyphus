/* Refactoring UI §2.4 / §7.2: quiet geographic detail supports the journey markers.
   Art grammar: public-domain coasts; mineral washes; thin engraved ridges; blue river ink.
   All geometry is deterministic. This module only draws; it never accesses game state. */
import { EARTH_PLATES } from './art/maps/earth-plates.js';

const fmt = n => Math.round(n * 10) / 10;
export function projectEarth(id, longitude, latitude) {
  const { bounds: [west, south, east, north], rect: [x, y, width, height] } = EARTH_PLATES[id].view;
  return [fmt(x + (longitude - west) / (east - west) * width), fmt(y + (north - latitude) / (north - south) * height)];
}
const coordinates = {
  taishan:[117.10,36.26],huangshan:[118.16,30.13],huashan:[110.08,34.48],emei:[103.33,29.52],
  fuji:[138.73,35.36],everest:[86.925,27.988],'mont-blanc':[6.865,45.833],
  'puncak-jaya':[137.158,-4.078],vinson:[-85.617,-78.525],kilimanjaro:[37.355,-3.067],
  denali:[-151.007,63.069],aconcagua:[-70.011,-32.653],olympus:[22.358,40.086],
};
const node = (layer,id,dx=18,dy=-17,anchor='start') => { const [x,y]=projectEarth(layer,...coordinates[id]);return Object.freeze({id,x,y,dx,dy,anchor}); };
export const EARTH_POINTS = Object.freeze({
  china:Object.freeze([{id:'first-hill',x:118,y:363,dx:0,dy:29,anchor:'middle'},node('china','taishan',20,-18),node('china','huangshan',21,21),node('china','huashan',-21,-17,'end'),node('china','emei',-19,24,'end')]),
  asia:Object.freeze([node('asia','taishan',-20,-19,'end'),node('asia','fuji',20,23),node('asia','everest',-20,30,'end')]),
  world:Object.freeze([node('world','fuji',17,-18),node('world','mont-blanc',-17,-20,'end'),node('world','puncak-jaya',18,25),node('world','vinson',-18,-18,'end'),node('world','kilimanjaro',19,20),node('world','denali',18,-17),node('world','aconcagua',-17,24,'end'),node('world','everest',-18,-18,'end')]),
});
export const EARTH_LEGACY_POINT = Object.freeze(node('world','olympus',19,20));
const path = (id,coords) => coords.map((p,i)=>(i?'L':'M')+projectEarth(id,...p).join(',')).join('');
const shape = (id,coords) => path(id,coords)+'Z';

// Original terrain regions are illustrative washes, not administrative boundaries.
const washes = [
 {tone:'high',area:[[69,40],[78,45],[91,43],[105,35],[105,28],[96,26],[82,28],[73,33]]},
 {tone:'high',area:[[84,49],[98,55],[111,55],[117,48],[110,41],[98,39],[86,42]]},
 {tone:'sand',area:[[73,39],[80,43],[91,43],[96,39],[90,36],[81,36]]},
 {tone:'sand',area:[[91,43],[100,46],[109,45],[115,42],[107,38],[99,38]]},
 {tone:'plain',area:[[106,42],[120,44],[128,51],[139,52],[134,39],[125,32],[119,23],[110,20],[101,25],[105,33]]},
 {tone:'sand',area:[[-17,31],[8,33],[30,29],[34,18],[16,12],[-10,16]]},
 {tone:'sand',area:[[35,29],[49,33],[59,24],[51,15],[42,17]]},
 {tone:'high',area:[[-164,69],[-145,63],[-128,57],[-110,46],[-102,30],[-113,28],[-125,45],[-150,59]]},
 {tone:'high',area:[[-80,9],[-72,3],[-65,-20],[-65,-52],[-75,-55],[-79,-23],[-80,-6]]},
 {tone:'plain',area:[[-75,3],[-53,7],[-35,-7],[-50,-23],[-68,-19]]},
 {tone:'plain',area:[[7,8],[27,5],[33,-10],[20,-15],[11,-9]]},
 {tone:'sand',area:[[116,-20],[136,-16],[146,-30],[135,-34],[118,-30]]},
];
const ridgeLines = [
 {coords:[[72,37],[78,34],[84,31],[90,29],[95,29],[101,31]],size:9},
 {coords:[[76,42],[82,43],[88,43],[93,44]],size:8},
 {coords:[[80,36],[86,36],[92,35],[98,35]],size:7},
 {coords:[[98,27],[100,30],[101,33],[102,36]],size:7},
 {coords:[[88,48],[94,50],[101,52]],size:7},
 {coords:[[109,34],[112,34],[115,32]],size:5},
 {coords:[[126,51],[123,46],[121,41]],size:6},
 {coords:[[139,38],[137,36],[132,33]],size:6},
 {coords:[[5,45],[9,47],[14,47]],size:6},
 {coords:[[-153,64],[-144,60],[-130,54],[-120,46],[-112,39],[-107,32]],size:7},
 {coords:[[-75,5],[-77,-4],[-73,-16],[-69,-29],[-72,-43],[-71,-52]],size:7},
 {coords:[[31,2],[35,-7],[32,-15]],size:5},
 {coords:[[134,-3],[139,-5],[145,-7]],size:5},
 {coords:[[-91,-78],[-82,-77],[-75,-73]],size:6},
];
const labelSets = {
 china:[['天 山',83.3,46.5,14],['塔里木盆地',83.6,39.7,11],['青 藏 高 原',85.6,31.0,15],['内 蒙 古 高 原',107.8,43.1,12],['东北平原',129.1,47,11],['长 江',111.5,29.1,11,'river'],['东 海',130,27,15,'ocean'],['黄 海',125.5,35,13,'ocean'],['南 海',121,18.4,14,'ocean']],
 asia:[['西 伯 利 亚',98,65,16],['青 藏 高 原',88,33,12],['阿拉伯半岛',45,23,11],['印 度 洋',76,1,16,'ocean'],['太 平 洋',146,13,16,'ocean'],['南 海',115,12,12,'ocean'],['贝加尔湖',110,55,10],['中 南 半 岛',100,18,11]],
 world:[['北 美 洲',-105,37,14],['南 美 洲',-55,-14,13],['欧 洲',30,58,13],['非 洲',17,9,14],['亚 洲',94,54,16],['大 洋 洲',137,-29,13],['南 极 洲',38,-78,13],['太 平 洋',-139,-8,16,'ocean'],['大 西 洋',-35,21,16,'ocean'],['印 度 洋',75,-22,15,'ocean']],
};
function inPlate(id,x,y,padding=12) { const [a,b,w,h]=EARTH_PLATES[id].view.rect;return x>a+padding&&x<a+w-padding&&y>b+padding&&y<b+h-padding; }
function nearNode(id,x,y,padding=25) {return EARTH_POINTS[id].some(p=>Math.hypot(p.x-x,p.y-y)<padding);}
function mountainRidges(id) {
  const scale=id==='china'?1:id==='asia'?.75:.58;
  const marks=[];
  ridgeLines.forEach((ridge,ri)=>{
    const screen=ridge.coords.map(p=>projectEarth(id,...p));let serial=0;
    for(let j=1;j<screen.length;j++){
      const [ax,ay]=screen[j-1],[bx,by]=screen[j],length=Math.hypot(bx-ax,by-ay),n=Math.max(1,Math.round(length/(12*scale)));
      for(let k=0;k<n;k++){
        const t=k/n,x=fmt(ax+(bx-ax)*t),y=fmt(ay+(by-ay)*t+Math.sin(serial*1.7+ri)*2.5*scale);serial++;
        if(!inPlate(id,x,y,15)||nearNode(id,x,y,24))continue;
        const size=fmt(ridge.size*scale*(.82+(serial%3)*.12));
        marks.push(`<g transform="translate(${x} ${y})"><path d="M${-size} 4L-1 ${-size}L${size} 4" fill="var(--map-relief,#91977c)" fill-opacity=".16" stroke="var(--map-coast,#818a73)" stroke-width=".65"/><path d="M-1 ${-size}L2 4H${size}Z" fill="var(--map-relief,#91977c)" fill-opacity=".22"/><path d="M1 ${fmt(2-size)}L${fmt(size-2)} 3M-2 ${fmt(5-size)}L-4 1" fill="none" stroke="var(--map-coast,#818a73)" stroke-width=".5" opacity=".5"/></g>`);
      }
    }
  });
  return marks.join('');
}
function mapLabels(id) {
 return labelSets[id].map(([text,lon,lat,size,kind='land'])=>{const [x,y]=projectEarth(id,lon,lat);return `<text x="${x}" y="${y}" text-anchor="middle" fill="${kind==='river'?'var(--map-coast,#818a73)':'var(--map-muted,#656656)'}" font-size="${size}" font-family="var(--serif)" letter-spacing="${kind==='ocean'?2:1}" opacity="${kind==='ocean'?.8:.84}" style="paint-order:stroke" stroke="var(--map-ground,#e9e3d1)" stroke-opacity=".65" stroke-width="2">${text}</text>`}).join('');
}
function graticule(id) {
 const {bounds:[w,s,e,n]}=EARTH_PLATES[id].view;const step=id==='china'?10:id==='asia'?20:30;let lines='';
 for(let lon=Math.ceil(w/step)*step;lon<e;lon+=step)lines+=`<path d="${path(id,[[lon,s],[lon,n]])}"/>`;
 for(let lat=Math.ceil(s/step)*step;lat<n;lat+=step)lines+=`<path d="${path(id,[[w,lat],[e,lat]])}"/>`;
 return `<g fill="none" stroke="var(--map-coast,#818a73)" stroke-width=".5" stroke-dasharray="2 6" opacity=".19">${lines}</g>`;
}
function mythInset() {
 return `<g aria-hidden="true"><path d="M61 328H176L184 336V405H61Z" fill="var(--map-ground,#e9e3d1)" stroke="var(--map-coast,#818a73)" stroke-width=".6"/><path d="M67 334H170M67 399H178" stroke="var(--map-coast,#818a73)" stroke-width=".5"/><text x="78" y="344" fill="var(--map-muted,#656656)" font-family="var(--serif)" font-size="10" letter-spacing="2">神话的起点</text><path d="M77 377Q91 350 106 367Q129 331 160 377" fill="var(--map-land,#c9c7aa)" stroke="var(--map-coast,#818a73)" stroke-width=".8"/><path d="M138 354l7 16m-2-12 8 17" stroke="var(--map-relief,#91977c)" stroke-width=".7"/></g>`;
}
export function renderEarthArt(id,uid) {
 const plate=EARTH_PLATES[id];if(!plate)return '';
 const prefix=String(uid).replace(/[^\w-]/g,'')+'-earth';
 const [x,y,width,height]=plate.view.rect;
 const terrain=washes.map(w=>`<path d="${shape(id,w.area)}" fill="${w.tone==='sand'?'#c4b58b':w.tone==='high'?'var(--map-relief,#91977c)':'#b9c3a1'}" opacity="${w.tone==='sand'?.3:w.tone==='high'?.22:.34}"/>`).join('');
 return `<defs><clipPath id="${prefix}-frame"><rect x="${x}" y="${y}" width="${width}" height="${height}" rx="1"/></clipPath><clipPath id="${prefix}-land"><path d="${plate.land}"/></clipPath><pattern id="${prefix}-waves" width="38" height="26" patternUnits="userSpaceOnUse"><path d="M4 14q4-3 8 0t8 0m5-8h5" fill="none" stroke="var(--map-coast,#818a73)" stroke-width=".55" opacity=".18"/></pattern><pattern id="${prefix}-hatch" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(-25)"><path d="M0 0v3M5 5v1" stroke="var(--map-coast,#818a73)" stroke-width=".55" opacity=".2"/></pattern></defs><g class="jm-earth-art" clip-path="url(#${prefix}-frame)" aria-hidden="true"><rect x="${x}" y="${y}" width="${width}" height="${height}" fill="var(--map-sea,#dce2d7)" opacity=".48"/><rect x="${x}" y="${y}" width="${width}" height="${height}" fill="url(#${prefix}-waves)"/><path d="${plate.land}" fill="none" stroke="var(--map-coast,#818a73)" stroke-width="9" opacity=".12"/><path d="${plate.land}" fill="none" stroke="var(--map-ground,#e9e3d1)" stroke-width="5"/><path d="${plate.land}" fill="var(--map-land,#c9c7aa)" stroke="var(--map-coast,#818a73)" stroke-width=".95"/><g clip-path="url(#${prefix}-land)">${terrain}<rect x="${x}" y="${y}" width="${width}" height="${height}" fill="url(#${prefix}-hatch)"/><path d="${plate.rivers}" fill="none" stroke="var(--map-river,#97b3b0)" stroke-width="${id==='china'?1.65:id==='asia'?1.2:.75}" opacity=".9"/>${mountainRidges(id)}</g>${graticule(id)}${mapLabels(id)}${id==='china'?mythInset():''}</g>`;
}
