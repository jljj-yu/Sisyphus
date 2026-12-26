// Trails follow the actual line of contact, including on short mobile screens.
const colors={
  granite:['#ffdf87','#934c35'],moonstone:['#f8eaff','#816ed9'],
  tideglass:['#acfcff','#1d84a8'],amber:['#fff3a4','#de8c23'],
  hostile:['#ffb173','#b73023'],parry:['#ffffcf','#e89523']
};
export function throwShard(scene,from,to,theme,delay,heavy){
  const x=to.x-from.x,y=to.y-from.y,dist=Math.hypot(x,y);
  if(dist<3)return;
  const [edge,core]=colors[theme]||colors.granite;
  const size=Math.min(1.15,Math.max(.54,dist/340))*(heavy?1.32:1);
  const node=document.createElement('i');
  node.className='tr-splinter';
  node.style.cssText=`left:${from.x}px;top:${from.y}px;color:${edge}`;
  node.innerHTML=`<svg viewBox="-96 -20 116 40" width="116" height="40" style="position:absolute;left:-96px;top:-20px;overflow:visible">
    <path d="M-93 0Q-49 -8 -11 -4L-29 -12L8 -3L4 4L-68 10L-37 4Z" fill="${edge}" opacity=".76" stroke="none"/>
    <path d="M-12 5L-9 -6L4 -10L13 0L2 9Z" fill="${core}" stroke="${edge}" stroke-width="2"/>
    <path d="M-9 -6L4 -10L1 0L-12 5ZM-80 -9L-60 -8L-52 -11ZM-51 14L-41 10L-34 13Z" fill="${edge}" stroke="none"/>
    </svg>`;
  const hoop=document.createElement('i');
  hoop.className='tr-splinter';
  hoop.style.cssText=`left:${to.x}px;top:${to.y}px;color:${edge}`;
  hoop.innerHTML=`<svg viewBox="-50 -50 100 100" width="100" height="100" style="position:absolute;left:-50px;top:-50px"><circle r="21" stroke="${edge}" stroke-width="2" fill="none"/>
    ${Array.from({length:9},(_,i)=>`<path transform="rotate(${i*40+7})" d="M-2 13L1 ${i%2?48:34}L4 16Z" stroke="none" fill="${edge}"/>`).join('')}</svg>`;
  scene.append(node,hoop);
  const dir=Math.atan2(y,x);
  const tr=(u,b,turn,k)=>`translate(${u*x}px,${u*y-b}px) rotate(${dir+turn}rad) scale(${k*size})`;
  const span=Math.min(delay,152);
  node.animate([{transform:tr(0,0,-.2,.26),opacity:0},{transform:tr(.25,12,-.06,.8),opacity:1,offset:.28},{transform:tr(.73,10,.08,1),opacity:1,offset:.77},{transform:tr(1,0,.26,.6),opacity:0}],{duration:span,delay:delay-span,fill:'both'});
  hoop.animate([{transform:'scale(.1)',opacity:0},{opacity:1,offset:.18},{transform:'scale('+size+')',opacity:0}],{delay,duration:228,fill:'both',easing:'ease-out'});
  setTimeout(()=>{node.remove();hoop.remove();},delay+270);
}
