/* Character Design: silhouette and face first, two independent tangent grips, planted feet.
   Refactoring UI: character choices → stone choices → one return action, warm paper tokens.
   PNG atlases are original illustrations; SVG viewports select frames without altering pixels. */
import {CHARACTER_SKINS,normalizeAppearance,characterById,stoneById} from './appearance-data.js';
import {STONE_SKINS,renderStoneSkin} from './stone-skins.js';
import {naiwaMarkup,createNaiwaAnimator} from './naiwa.js';
import {LAUGH_MS} from './naiwa-motion.js';
import {SPRITE_LAYOUTS} from './skin-layouts.js';
import {soleProfile} from './push-motion.js';
import {createKingAnimator,kingPortrait} from './king.js';
import {createHumanAnimator} from './push-rig.js';
import {skinRigMarkup,createSkinAnimator} from './skin-rig.js';
import {createCombatMotion} from './combat-motion.js';
import {sampleFallReaction} from './fall-reaction.js';
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const NS='http://www.w3.org/2000/svg';
const namespaced=(source,prefix)=>source.replace(/id="([^"]+)"/g,(_,id)=>`id="${prefix}-${id}"`).replace(/url\(#([^)]+)\)/g,(_,id)=>`url(#${prefix}-${id})`);
// One registration rule for the complete scene, wardrobe thumbnails and the desktop companion.
export function spritePose(id,frame=0) {
  const layout=SPRITE_LAYOUTS[id];if(!layout)return null;
  const index=((Math.floor(frame)%layout.frames.length)+layout.frames.length)%layout.frames.length;
  const f=layout.frames[index],scale=layout.scale;
  return {index,x:layout.contact[0]-f.hand[0]*scale,y:-2-f.ground*scale,width:f.rect[2]*scale,height:f.rect[3]*scale,viewBox:f.rect.join(' '),sheet:layout,frame:f};
}
function spriteMarkup(id,prefix,frame=0) {
  const pose=spritePose(id,frame);if(!pose)return '';
  // hand coordinates are local to the atlas cell; viewport source rect can start elsewhere.
  return `<svg id="${prefix}-viewport" x="${pose.x}" y="${pose.y}" width="${pose.width}" height="${pose.height}" viewBox="${pose.viewBox}" preserveAspectRatio="none" overflow="hidden"><image href="${characterById(id).asset}" width="${pose.sheet.width}" height="${pose.sheet.height}"/></svg>`;
}
export function createAppearance({getPreferences,savePreferences,openModal,closeModal,onChange,onNotice}) {
  const person=document.getElementById('person'),actor=document.getElementById('actor'),boulder=document.getElementById('boulder');
  const original=person.outerHTML;
  const human=createKingAnimator(person,createHumanAnimator(person));
  const skin=document.createElementNS(NS,'g');skin.id='skin-person';person.after(skin);
  let stamp='',animateSkin=()=>{},dialogSequence=0,phase=0,pressure=0,ground=null,lastPose=null,lastTheme=null;
  const runner=document.getElementById('runner'),shade=document.getElementById('runner-shade');
  const breath=document.getElementById('lost-breath'),strokes=breath.querySelectorAll('path');
  let laughStart=null,reacting=false;
  const motion=createCombatMotion();
  // Nested transforms leave the normal stone spin, fall and pet hit area
  // untouched. Named groups are mirrored by the desktop companion.
  function nest(node,id){
    const layer=document.createElementNS(NS,'g');
    layer.id=id;node.before(layer);layer.append(node);return layer;
  }
  const thrust=nest(document.getElementById('boulder-position'),'combat-thrust');
  const spin=nest(boulder,'combat-roll');
  const resting={x:0,y:0,roll:0};
  let combatOffset=resting,fighting=false;
  function offsetStone(force){
    const next=force?.x?force:resting;
    if(next.x===combatOffset.x&&next.y===combatOffset.y)return;
    combatOffset=next;
    thrust.setAttribute('transform',`translate(${next.x} ${next.y})`);
    spin.setAttribute('transform',`rotate(${next.roll})`);
  }
  function resetCombat(){
    if(!motion.active&&combatOffset===resting&&!fighting)return;
    motion.reset();fighting=false;offsetStone(null);
    if(!reacting&&laughStart===null)animateSkin(phase,pressure,ground);
  }
  function combat(kind,critical=false){
    if(!reacting&&laughStart===null)motion.strike(kind,critical,performance.now());
  }
  function draw(){
    if(reacting||laughStart!==null)return;
    const {phase:p,combat:pose}=motion.frame(performance.now(),phase,fighting,ground,actor.dataset.character);
    offsetStone(pose);
    if(actor.dataset.character==='naiwa')animateSkin(p,pressure,ground,-1,false,false,null,pose);
    else animateSkin(p,pressure,ground,null,pose);
  }
  function react(progress,theme,pet,pose){
    reacting=true;laughStart=null;resetCombat();
    const id=actor.dataset.character;
    const r=sampleFallReaction(id,progress,phase,theme,pet,pose);
    runner.setAttribute('transform',r.transform);
    shade.setAttribute('transform',r.shadow);
    shade.setAttribute('opacity',1-.58*r.hop);
    const sigh=r.turned;
    const marks=sigh?'M0 0q-6-6-11-2t-11 0M-3 5q-3-3-8 0':'M-5-2l-7-4M1-6l-2-9M6-5l4-7';
    const height=id==='naiwa'?105:id==='sisyphus'?100:111;
    breath.setAttribute('transform',sigh
      ?`translate(${r.x-37-10*r.drop} ${r.level-height*.69}) rotate(17)`
      :`translate(${r.x-7} ${r.level-height-4*r.signal}) rotate(10)`);
    for(const p of strokes)p.setAttribute('d',marks);
    breath.setAttribute('opacity',r.signal);
    if(id==='naiwa')animateSkin(r.gait,0,r.ground,-1,false,false,r);
    else animateSkin(r.gait,0,r.ground,r);
  }
  function resetReaction(){
    if(!reacting)return;
    reacting=false;
    runner.setAttribute('transform','translate(0 0)');
    shade.setAttribute('transform','translate(0 0)');
    shade.setAttribute('opacity',1);breath.setAttribute('opacity',0);
    animateSkin(phase,pressure,ground);
  }
  const current=()=>normalizeAppearance(getPreferences().appearance);
  function apply(){
    const value=current(),key=value.character+':'+value.stone;
    if(key!==stamp){
      resetCombat();stamp=key;
      laughStart=null;
      const id=value.character,classic=id==='sisyphus',naiwa=id==='naiwa';
      person.style.display=classic?'':'none';
      skin.style.display=classic?'none':'';
      skin.innerHTML=classic?'':naiwa?naiwaMarkup():skinRigMarkup(id,'skin');
      animateSkin=classic?human:naiwa?createNaiwaAnimator(skin):createSkinAnimator(skin,id);
      animateSkin(phase,pressure,ground);
      boulder.innerHTML=renderStoneSkin(value.stone,'scene-stone');
      actor.dataset.appearance=key;actor.dataset.character=id;actor.dataset.stone=value.stone;
      document.getElementById('scene').dataset.character=id;
    }
    document.getElementById('appearance-launch').title=`当前：${characterById(value.character).name} · ${stoneById(value.stone).name}`;
  }

  // A laugh follows the display clock even while the climb is paused or manual.
  // A second tap mid-chuckle never queues extra timers or rewinds a planted foot.
  function laugh(){
    if(reacting||actor.dataset.character!=='naiwa'||laughStart!==null)return false;
    resetCombat();laughStart=performance.now();
    return true;
  }
  function tickLaugh(reduced){
    if(laughStart===null)return false;
    const ms=performance.now()-laughStart;
    if(ms>=LAUGH_MS)laughStart=null;
    animateSkin(phase,pressure,ground,ms,reduced);
    return true;
  }
  function setCostume(gear){
    person.costume=gear;
    if(actor.dataset.character==='sisyphus')draw();
  }
  function setPhase(value,extra=0,inFight=false){
    phase=value;pressure=extra;fighting=inFight;
    draw();
  }
  function setGround(theme,pose,stationary){
    if(theme===lastTheme&&lastPose?.x===pose?.x&&lastPose?.rigScale===pose?.rigScale)return;
    // A static redraw is necessary after resizing or switching between the
    // full and miniature worlds. Keep still while reduced motion is enabled.
    const redraw=stationary||!pose||!lastPose||theme!==lastTheme||pose.rigScale!==lastPose.rigScale;
    lastTheme=theme;lastPose=pose;
    ground=pose?soleProfile(theme,pose):null;
    if(redraw)draw();
  }
  function characterPreview(character,uid){
    if(character.id==='naiwa')return `<svg class="wardrobe-portrait" viewBox="-120 -106 108 112" aria-hidden="true">${naiwaMarkup(uid)}</svg>`;
    if(character.id==='sisyphus'&&typeof Path2D!=='undefined')return kingPortrait();
    if(character.id==='sisyphus')return `<svg class="wardrobe-portrait" viewBox="-112 -98 113 104" aria-hidden="true">${namespaced(original,uid)}</svg>`;
    return `<svg class="wardrobe-portrait" viewBox="-115 -110 118 118" aria-hidden="true">${spriteMarkup(character.id,uid)}</svg>`;
  }
  function open(){
    const uid='wardrobe-'+(++dialogSequence);
    openModal(`<div class="wardrobe" id="appearance-dialog"><header class="wardrobe-heading"><span class="eyebrow">旅人衣橱</span><h2>选一副模样，继续向上。</h2><p>角色与巨石可以自由搭配。选择即生效，自动保存。</p></header><section class="wardrobe-section"><div class="wardrobe-section-title"><h3>同行的旅人</h3><span>${CHARACTER_SKINS.length} 位旅人</span></div><div class="character-choices">${CHARACTER_SKINS.map(c=>`<button type="button" class="character-choice" data-character="${c.id}" aria-pressed="false"><span class="appearance-check" aria-hidden="true">✓</span><span class="wardrobe-art">${characterPreview(c,uid+'-'+c.id)}</span><span class="character-name">${c.name}</span><small>${c.subtitle}</small><span class="character-description">${c.description}</span><span class="choice-state">选择角色</span></button>`).join('')}</div></section><section class="wardrobe-section"><div class="wardrobe-section-title"><h3>手中的巨石</h3><button type="button" class="text-button wardrobe-match" data-match-stone>搭配角色主题</button></div><div class="stone-choices">${STONE_SKINS.map(s=>`<button type="button" class="stone-choice" data-stone="${s.id}" aria-pressed="false"><svg viewBox="-50 -50 100 100" aria-hidden="true">${renderStoneSkin(s.id,uid+'-'+s.id)}</svg><span>${esc(s.name)}</span><small class="stone-choice-state">选择巨石</small></button>`).join('')}</div></section><p class="wardrobe-note">点奶娃的肚子，逗它笑一笑。换装不会改变攀登速度、装备或祝福。</p><footer class="wardrobe-footer"><div><span>当前搭配</span><strong class="wardrobe-current"></strong></div><button type="button" class="primary" id="appearance-done">继续推石头 →</button></footer><p class="wardrobe-status" role="status" aria-live="polite"></p></div>`);
    const dialog=document.getElementById('appearance-dialog');
    const portrait=createNaiwaAnimator(dialog,uid+'-naiwa');
    portrait(0,0,null,-1,false,true);
    let previewing=false;
    function previewLaugh(){
      if(previewing)return;
      previewing=true;
      const start=performance.now();
      const reduced=getPreferences().reducedMotion||matchMedia('(prefers-reduced-motion: reduce)').matches;
      function frame(){
        if(!dialog.isConnected||!dialog.closest('dialog[open]'))return;
        const ms=current().character==='naiwa'?performance.now()-start:LAUGH_MS;
        portrait(0,0,null,ms,reduced,true);
        if(ms<LAUGH_MS)requestAnimationFrame(frame);
        else previewing=false;
      }
      frame();
    }
    function update(){const value=current();for(const button of dialog.querySelectorAll('[data-character]')){const chosen=button.dataset.character===value.character;button.setAttribute('aria-pressed',String(chosen));button.querySelector('.choice-state').textContent=chosen?'使用中':'选择角色';}for(const button of dialog.querySelectorAll('[data-stone]')){const chosen=button.dataset.stone===value.stone;button.setAttribute('aria-pressed',String(chosen));button.querySelector('.stone-choice-state').textContent=chosen?'使用中':'选择巨石';}dialog.querySelector('.wardrobe-current').textContent=characterById(value.character).name+' · '+stoneById(value.stone).name;}
    dialog.addEventListener('click',event=>{
      const button=event.target.closest('[data-character],[data-stone],[data-match-stone],#appearance-done');if(!button)return;
      if(button.id==='appearance-done'){closeModal();return;}
      const value=current();if(button.dataset.character)value.character=button.dataset.character;else if(button.dataset.stone)value.stone=button.dataset.stone;else value.stone=characterById(value.character).defaultStone;
      getPreferences().appearance=normalizeAppearance(value);savePreferences();apply();update();onChange?.();
      if(button.dataset.character==='naiwa')previewLaugh();
      dialog.querySelector('.wardrobe-status').textContent='已换上 '+characterById(value.character).name+' 与 '+stoneById(value.stone).name;
    });update();
  }
  apply();
  return {apply,combat,resetCombat,setCostume,characterPreview,setPhase,setGround,open,laugh,tickLaugh,react,resetReaction,
    get combatOffset(){return combatOffset;},get laughing(){return laughStart!==null;},get value(){return current();}};
}
