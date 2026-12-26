/* Content hierarchy: geographic/stellar plate → selected destination → browsing tools.
   Existing warm paper, mineral ink and vermilion tokens; 8/12/16/24 px spacing.
   Public-domain coastlines with original engraved terrain; no administrative boundaries or runtime requests.
   Rendering is read-only: previewing a destination never changes the player's route. */
import { MOUNTAINS, getMountain } from './engine.js';
import { renderEarthArt, EARTH_POINTS, EARTH_LEGACY_POINT } from './map-earth-art.js';
import { renderCelestialArt } from './map-celestial-art.js';

const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const peaks = new Map(MOUNTAINS.map((m,i) => [m.id,{...m,index:i}]));
const names = { 'first-hill':'无名之丘', huangshan:'黄山', huashan:'华山', emei:'峨眉山', 'mont-blanc':'勃朗峰', 'puncak-jaya':'查亚峰', kilimanjaro:'乞力马扎罗', 'olympus-mons':'奥林帕斯山', rheasilvia:'雷亚希尔维亚', 'memory-archive':'记忆的堆栈', 'universe-spine':'宇宙的书脊' };
const point = (id,x,y,dx=18,dy=-15,anchor='start') => ({id,x,y,dx,dy,anchor});
export const MAP_LAYERS = Object.freeze([
  {id:'china',name:'中国',title:'一国山河',subtitle:'松风与石阶',kind:'earth',points:EARTH_POINTS.china},
  {id:'asia',name:'亚洲',title:'越过东方的雪线',subtitle:'从大陆走向海岛',kind:'earth',points:EARTH_POINTS.asia},
  {id:'world',name:'世界',title:'七洲的风',subtitle:'一颗星球上的漫长旅程',kind:'earth',points:EARTH_POINTS.world},
  {id:'solar',name:'太阳系',title:'红尘与星屑',subtitle:'越过地球，石头仍在前行',kind:'space',points:[point('olympus-mons',426,202,0,55,'middle'),point('rheasilvia',621,285,0,48,'middle')]},
  {id:'imagination',name:'想象之山',title:'万物皆可攀',subtitle:'楼宇、书页与记忆的地形',kind:'dream',points:[point('neon-city',126,284,0,72,'middle'),point('babel',265,176,0,-106,'middle'),point('paper-mountain',404,276,0,72,'middle'),point('endless-library',541,175,0,-98,'middle'),point('memory-archive',681,279,0,72,'middle')]},
  {id:'cosmos',name:'宇宙星图',title:'想象之外，仍有远方',subtitle:'把一段旅程，写进星海',kind:'space',points:[point('galactic-stair',284,245,0,52,'middle'),point('universe-spine',591,160,0,55,'middle')]},
]);
const layerById = (id,current=null) => { const base=MAP_LAYERS.find(l=>l.id===id)||MAP_LAYERS[0]; const layer={...base,points:EARTH_POINTS[base.id]||base.points}; if(current&&!peaks.has(current.id)&&currentLayer(current.id)===layer.id)return {...layer,points:[...layer.points,current.id==='olympus'?EARTH_LEGACY_POINT:point(current.id,714,347,-18,-18,'end')]};return layer; };
const currentLayer = id => id.startsWith('beyond-')?'cosmos':id==='olympus'?'world':id==='fuji'?'asia':peaks.get(id)?.chapterId==='world'?'world':peaks.get(id)?.chapterId==='solar'?'solar':['galactic-stair','universe-spine'].includes(id)?'cosmos':peaks.get(id)?.chapterId==='imagination'?'imagination':'china';
const statusFor = (peak,s,current) => peak.id===current.id?'current':peak.index<s.cycle?'passed':'future';
const statusText = {current:'正在攀登',passed:'已经走过',future:'尚未抵达'};
// Refactoring UI §2.4 / §7.2: geography is the focal layer; future routes stay optional.
// Art grammar: fine engraved lines, paper grain, restrained mineral washes, vermilion waymarks.
const plateNames={china:'九州山水',asia:'东方舆图',world:'寰宇山川',solar:'日心星历',imagination:'异想地志',cosmos:'群星之卷'};
const volumeNames=['壹','贰','叁','肆','伍','陆'];
function plateFurniture(layer) {
  const ticks=Array.from({length:39},(_,i)=>{const x=20+i*20;return `<path d="M${x} 10v${i%4?3:6}m0 434v-${i%4?3:6}"/>`;}).join('');
  return `<g class="jm-engraved-frame" aria-hidden="true"><path d="M10 10H790V450H10Z M16 16H784V444H16Z"/>${ticks}<path d="M10 42V10H42 M758 10h32v32 M790 418v32h-32 M42 450H10v-32" class="jm-corner"/></g><g class="jm-compass" transform="translate(748 66)" aria-hidden="true"><circle r="22"/><circle r="16"/><path d="M0-28V28M-28 0H28M-16-16 16 16M-16 16 16-16"/><path class="jm-compass-dark" d="M0-23 6 0 0 23-6 0Z"/><path class="jm-compass-light" d="M0-23V23L6 0Z"/><text y="-33" text-anchor="middle">${layer.kind==='space'?'✦':'北'}</text></g><g class="jm-map-caption"><text x="28" y="432">${layer.kind==='earth'?'山川示意 · 旅程依次开启':layer.kind==='space'?'天文幻想图 · 星体与距离未按比例':'异想地形 · 万物皆可攀'}</text><text x="770" y="432" text-anchor="end">永恒之坡 · 山河志</text></g>`;
}
function routeInk(points,s,current,showRoutes) {
  const ordered=points.filter(p=>p.id!=='first-hill').slice().sort((a,b)=>(peaks.get(a.id)?.index??s.cycle)-(peaks.get(b.id)?.index??s.cycle));
  return ordered.slice(1).map((p,i)=>{const prev=ordered[i],m=p.id===current.id?current:peaks.get(p.id),visited=(peaks.get(m?.id)?.index??s.cycle)<=s.cycle;if(!visited&&!showRoutes)return '';const dx=p.x-prev.x,dy=p.y-prev.y,dist=Math.hypot(dx,dy),bend=Math.min(36,dist*.14)*(i%2?1:-1),cx=(p.x+prev.x)/2-dy/(dist||1)*bend,cy=(p.y+prev.y)/2+dx/(dist||1)*bend;return `<path class="jm-route-line ${visited?'travelled':'untravelled'}" d="M${prev.x} ${prev.y} Q${cx.toFixed(1)} ${cy.toFixed(1)} ${p.x} ${p.y}"/>`;}).join('');
}
function mapPlate(layer,selected,s,current,uid,showRoutes) {
  const points=layer.points;
  return `<svg class="jm-canvas" viewBox="0 0 800 460" role="group" aria-label="${esc(layer.title)}关卡地图" xmlns="http://www.w3.org/2000/svg"><defs><pattern id="${uid}-grain" width="47" height="43" patternUnits="userSpaceOnUse"><path d="m3 6 2-1m22 28 3-1m8-23 1 2M11 35h2" class="jm-paper-fiber"/><circle cx="20" cy="13" r=".5" class="jm-paper-dot"/><circle cx="40" cy="38" r=".5" class="jm-paper-dot"/></pattern></defs><rect class="jm-map-ground" width="800" height="460"/>${layer.kind==='earth'?renderEarthArt(layer.id,uid):renderCelestialArt(layer.id,uid)}<rect width="800" height="460" fill="url(#${uid}-grain)" pointer-events="none"/><g class="jm-routes" aria-hidden="true">${routeInk(points,s,current,showRoutes)}</g>${points.map(p=>{const m=p.id===current.id?{...current,index:s.cycle}:peaks.get(p.id),status=statusFor(m,s,current),name=names[m.id]||m.name;return `<g class="jm-node ${status} ${selected===p.id?'selected':''}" data-map-node="${m.id}" transform="translate(${p.x} ${p.y})" tabindex="0" role="button" aria-label="${esc(m.name)}，${statusText[status]}，查看关卡" aria-pressed="${selected===p.id}"><title>${esc(m.name)} · ${statusText[status]}</title><circle class="jm-hit" r="26"/><circle class="jm-focus-ring" r="22"/><circle class="jm-node-halo" r="16"/><circle class="jm-node-dot" r="10"/>${status==='passed'?'<path class="jm-tick" d="m-4 0 3 3 5-6"/>':status==='current'?'<path class="jm-mountain-icon" d="m-5 3 5-8 5 8Z"/>':`<text class="jm-node-number" y="4" text-anchor="middle">${m.index+1}</text>`}<text class="jm-node-label" x="${p.dx}" y="${p.dy}" text-anchor="${p.anchor}">${esc(name)}</text>${status==='current'?`<text class="jm-you" x="${p.dx}" y="${p.dy+17}" text-anchor="${p.anchor}">此刻在这里</text>`:''}</g>`;}).join('')}${plateFurniture(layer)}</svg>`;
}

let mapSequence=0;
export function createJourneyMap({mount,getState}) {
  if(!mount||typeof getState!=='function')throw new TypeError('A map mount and getState are required.');
  const uid=`journey-map-${++mapSequence}`;
  let lastCurrent='',lastCycle=-1,layerId=currentLayer(getMountain(getState()).id),selectedId=getMountain(getState()).id,follow=true,destroyed=false,showRoutes=false,zoom=1;
  mount.classList.add('journey-map');
  mount.innerHTML=`<nav class="jm-scales" aria-label="地图范围">${MAP_LAYERS.map((l,i)=>`<button type="button" data-map-scale="${l.id}" aria-pressed="false"><small>${String(i+1).padStart(2,'0')}</small>${l.name}</button>`).join('')}</nav><div class="jm-heading"><div><span class="jm-volume"></span><h4></h4><p></p></div><button type="button" class="jm-locate" data-map-locate><span aria-hidden="true">◎</span> 回到此刻</button></div><div class="jm-map-frame"><div class="jm-plate-bar"><span class="jm-plate-title"></span><span class="jm-plate-count"></span></div><div class="jm-viewport" tabindex="0" aria-label="关卡地图，可横向和纵向滚动"><div class="jm-plate"></div></div><div class="jm-map-tools"><button type="button" class="jm-routes-toggle" data-map-routes aria-pressed="false">显示未来路线</button><span class="jm-pan-hint">拖动滚动条或滑动查看</span><div class="jm-zoom"><button type="button" data-map-zoom="out" aria-label="缩小地图">−</button><output aria-label="地图缩放比例">100%</output><button type="button" data-map-zoom="in" aria-label="放大地图">＋</button></div></div></div><div class="jm-under-map"><span class="jm-reading-note">点选山峰，翻阅沿途故事</span><div class="jm-legend" aria-label="地图图例"><span class="passed">✓ 已走过</span><span class="current">▲ 此刻</span><span class="future">○ 未抵达</span></div></div><section class="jm-destination" aria-live="polite" aria-atomic="true"></section><div class="jm-step-nav"><button type="button" data-map-prev>← 上一站</button><span></span><button type="button" data-map-next>下一站 →</button></div>`;
  const find=q=>mount.querySelector(q);
  const activeLayer=()=>layerById(layerId,getMountain(getState()));
  function chosen(){const current=getMountain(getState()),layer=activeLayer();return selectedId===current.id?{...current,index:getState().cycle}:peaks.get(selectedId)||peaks.get(layer.points[0].id);}
  function renderDetail(){
    const s=getState(),current=getMountain(s),m=chosen(),status=statusFor(m,s,current),label=statusText[status],position=activeLayer().points.findIndex(p=>p.id===m.id);
    const height=new Intl.NumberFormat('zh-CN',{maximumFractionDigits:2}).format(m.height);
    find('.jm-destination').innerHTML=`<span class="jm-entry-number" aria-hidden="true">${String(m.index+1).padStart(2,'0')}</span><div class="jm-detail-heading"><div><span class="jm-destination-state ${status}">${label} · 第 ${m.index+1} 程</span><h4>${esc(m.name)}</h4></div><strong>${height} <small>${m.unit||'m'}</small></strong></div><p class="jm-location">${esc(m.location)} · ${esc(m.scaleLabel)}</p><p class="jm-description">${esc(m.description)}</p><p class="jm-travel-note">${status==='current'?'脚步就在这段路上。登顶前的滚落，将带你前往下一站。':status==='passed'?'这段山路已经走过，成长会随你抵达更远的地方。':'一处尚未抵达的远方。沿当前旅程继续攀登，逐站开启。'}</p>`;
    find('[data-map-prev]').disabled=position<=0;
    find('[data-map-next]').disabled=position>=activeLayer().points.length-1;
    find('.jm-step-nav span').textContent=`${position+1} / ${activeLayer().points.length} 处地点`;
  }
  function panToSelected(){const p=activeLayer().points.find(p=>p.id===selectedId),viewport=find('.jm-viewport'),plate=find('.jm-canvas');if(!p||!plate)return;const rect=plate.getBoundingClientRect();viewport.scrollLeft=Math.max(0,p.x/800*rect.width-viewport.clientWidth/2);viewport.scrollTop=Math.max(0,p.y/460*rect.height-viewport.clientHeight/2);}
  function sizePlate(){const viewport=find('.jm-viewport'),base=Math.max(720,viewport.clientWidth);find('.jm-plate').style.width=`${base*zoom}px`;viewport.style.height=`${Math.min(base*460/800,500)}px`;find('.jm-zoom output').textContent=`${Math.round(zoom*100)}%`;find('[data-map-zoom="out"]').disabled=zoom<=1;find('[data-map-zoom="in"]').disabled=zoom>=2;}
  function render(){
    if(destroyed)return;
    const s=getState(),current=getMountain(s),layer=activeLayer();
    if(!layer.points.some(p=>p.id===selectedId))selectedId=layer.points.find(p=>p.id===current.id)?.id||layer.points[0].id;
    mount.dataset.mapLayer=layer.id;mount.dataset.mapKind=layer.kind;
    mount.querySelectorAll('[data-map-scale]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mapScale===layer.id)));
    find('.jm-volume').textContent=`山河手册 / 卷${volumeNames[MAP_LAYERS.findIndex(l=>l.id===layer.id)]}`;find('.jm-plate-title').textContent=plateNames[layer.id];find('.jm-plate-count').textContent=`${layer.points.filter(p=>(peaks.get(p.id)?.index??s.cycle)<=s.cycle).length} / ${layer.points.length} 处已抵达`;find('[data-map-routes]').setAttribute('aria-pressed',String(showRoutes));find('[data-map-routes]').textContent=showRoutes?'隐藏未来路线':'显示未来路线';find('.jm-heading h4').textContent=layer.title;find('.jm-heading p').textContent=layer.subtitle;
    find('.jm-plate').innerHTML=mapPlate(layer,selectedId,s,current,uid,showRoutes);renderDetail();sizePlate();
    requestAnimationFrame(()=>{if(!destroyed)panToSelected();});
  }
  function selectNode(id){if(!activeLayer().points.some(p=>p.id===id))return;selectedId=id;follow=false;render();}
  function click(e){
    const target=e.target.closest('[data-map-scale],[data-map-node],[data-map-locate],[data-map-prev],[data-map-next],[data-map-routes],[data-map-zoom]');if(!target||!mount.contains(target))return;
    if(target.hasAttribute('data-map-routes')){showRoutes=!showRoutes;render();}
    else if(target.hasAttribute('data-map-zoom')){zoom=Math.max(1,Math.min(2,Math.round((zoom+(target.dataset.mapZoom==='in'?.25:-.25))*100)/100));sizePlate();panToSelected();}
    else if(target.hasAttribute('data-map-scale')){zoom=1;layerId=target.dataset.mapScale;follow=false;const current=getMountain(getState());selectedId=activeLayer().points.find(p=>p.id===current.id)?.id||activeLayer().points[0].id;render();}
    else if(target.hasAttribute('data-map-node'))selectNode(target.dataset.mapNode);
    else if(target.hasAttribute('data-map-locate')){const current=getMountain(getState());layerId=currentLayer(current.id);selectedId=current.id;follow=true;zoom=1;render();}
    else{const points=activeLayer().points,index=points.findIndex(p=>p.id===selectedId),next=index+(target.hasAttribute('data-map-next')?1:-1);if(points[next])selectNode(points[next].id);}
  }
  function keydown(e){if(e.target.matches('[data-map-node]')&&['Enter',' '].includes(e.key)){e.preventDefault();selectNode(e.target.dataset.mapNode);requestAnimationFrame(()=>find(`[data-map-node="${selectedId}"]`)?.focus({preventScroll:true}));}}
  mount.addEventListener('click',click);mount.addEventListener('keydown',keydown);
  function update(force=false){if(destroyed)return;const s=getState(),current=getMountain(s),changed=current.id!==lastCurrent||s.cycle!==lastCycle;if(follow&&changed){layerId=currentLayer(current.id);selectedId=current.id;}if(force||changed){lastCurrent=current.id;lastCycle=s.cycle;render();}}
  const observer=typeof ResizeObserver==='function'?new ResizeObserver(()=>{if(!destroyed){sizePlate();panToSelected();}}):null;observer?.observe(mount);
  update(true);
  return {update,destroy(){destroyed=true;observer?.disconnect();mount.removeEventListener('click',click);mount.removeEventListener('keydown',keydown);mount.replaceChildren();mount.classList.remove('journey-map');delete mount.dataset.mapLayer;delete mount.dataset.mapKind;}};
}
