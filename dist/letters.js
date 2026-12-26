import { getMountain } from './engine.js';
import { sceneArtwork } from './scenery.js';

// A share code is a portable postcard, never a game save or a network address.
// Its checksum catches copy errors. Sender names are chosen by the player.
const prefix = 'SIS1';
const maxLetters = 24;
const idFormat = /^[0-9a-f]{16}$/;
const exemplars = [
  ['打气', '这一程有风，借你一把力。'],
  ['邀约', '下次过这道山脊，一起看日出吧。'],
  ['问候', '风把松香带了过来。你那边也起风了吗？'],
];
const clean = (value, limit) => typeof value === 'string'
  ? [...value.replace(/[\p{Cc}\p{Cs}\u2028\u2029\u202a-\u202e\u2066-\u2069]/gu,' ').replace(/\s+/gu,' ').trim()].slice(0, limit).join('')
  : '';
const safe = (s) => String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const localDay = date => [date.getFullYear(),date.getMonth()+1,date.getDate()].map(n=>String(n).padStart(2,'0')).join('-');
function newId(){
  return [...crypto.getRandomValues(new Uint8Array(8))].map(n=>n.toString(16).padStart(2,'0')).join('');
}
function checksum(text){
  let hash=2166136261;
  for(let i=0;i<text.length;i++)hash=Math.imul(hash^text.charCodeAt(i),16777619);
  return (hash>>>0).toString(36);
}
function valid(letter){
  if(!letter || typeof letter!=='object') return false;
  const {id,reply,cycle,legacy,day,height,name,message,route}=letter;
  if(typeof id!=='string'||!idFormat.test(id)||typeof reply!=='string'||(reply&&(!idFormat.test(reply)||reply===id)))return false;
  if(!Number.isInteger(cycle)||cycle<0||cycle>1000000||typeof legacy!=='boolean'||(legacy&&cycle!==4))return false;
  if(typeof day!=='string'||!/^\d{4}-\d\d-\d\d$/.test(day)||!Number.isFinite(Date.parse(day))||new Date(day).toISOString().slice(0,10)!==day)return false;
  if(!name||!message||clean(name,12)!==name||clean(message,56)!==message||clean(route,24)!==route)return false;
  return Number.isSafeInteger(height)&&height>=0&&height<=Math.round(peakOf(letter).height);
}
const peakOf = letter => getMountain({cycle:letter.cycle,legacyMountain:letter.legacy?'olympus':undefined});
export function makeLetter({state,name,message,route='',reply='',day=localDay(new Date()),id=newId()}){
  const card={id,reply,cycle:state.cycle,legacy:getMountain(state).id==='olympus',day,height:Math.round(state.height),name:clean(name,12),message:clean(message,56),route:clean(route,24)};
  if(!valid(card))throw new Error('请填写署名和寄语。');
  return card;
}
export function encodeLetter(card){
  if(!valid(card))throw new Error('这张明信片缺少信息。');
  const {id,reply,cycle,legacy,day,height,name,message,route}=card;
  const bytes=new TextEncoder().encode(JSON.stringify([id,reply,cycle,legacy,day,height,name,message,route]));
  const body=btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
  return [prefix,body,checksum(body)].join('.');
}
export function decodeLetter(input){
  if(typeof input!=='string'||input.length>1024) return null;
  const parts=input.replace(/\s/g,'').split('.');
  if(parts.length!==3||parts[0]!==prefix||!/^[\w-]+$/.test(parts[1])||checksum(parts[1])!==parts[2])return null;
  try{
    const raw=atob(parts[1].replaceAll('-','+').replaceAll('_','/'));
    const data=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(raw,c=>c.charCodeAt(0))));
    if(!Array.isArray(data)||data.length!==9)return null;
    const [id,reply,cycle,legacy,day,height,name,message,route]=data;
    const card={id,reply,cycle,legacy,day,height,name,message,route};
    return valid(card)?card:null;
  }catch{return null;}
}

export function readPostbox(value){
  const box={name:clean(value?.name,12),received:[],written:[]};
  const known=new Set();
  for(const field of ['written','received']){
    if(!Array.isArray(value?.[field])) continue;
    for(const code of value[field].slice(0,maxLetters)){
      const item=decodeLetter(code);
      if(item&&!known.has(item.id)){box[field].push(item);known.add(item.id);}
    }
  }
  return box;
}
export function addToPostbox(box,field,card){
  if(!['received','written'].includes(field)||!valid(card))return 'invalid';
  if([...box.received,...box.written].some(item=>item.id===card.id))return 'duplicate';
  if(box[field].length>=maxLetters)return 'full';
  box[field].unshift(card);
  if(field==='written')box.name=card.name;
  return 'added';
}
function writePostbox(box){
  return {name:box.name,received:box.received.map(encodeLetter),written:box.written.map(encodeLetter)};
}
function postmark(day){
  return `<svg class="postmark" viewBox="0 0 135 84" aria-hidden="true">
    <g transform="rotate(-11 94 42)" fill="none" stroke="currentColor" stroke-width="1.4">
      <circle cx="94" cy="42" r="38"/><circle cx="94" cy="42" r="34" stroke-width=".7"/>
      <path d="M66 36h56M66 50h56M77 31l10-12 7 8 6-5 10 9H77M83 24l4 1 2-2M93 16h5"/>
      <text x="94" y="46.2" text-anchor="middle" fill="currentColor" stroke="none" font-size="10" font-family="Georgia,serif">${day.replaceAll('-','.')}</text>
      <path d="M81 56q12 13 26 0M86 64q8 6 16 0"/><circle cx="77" cy="54" r="1"/><circle cx="111" cy="54" r="1"/>
    </g>
    <path d="M4 38c16-14 33 9 50-3M4 44c16-14 33 9 50-3M4 50c16-14 33 9 50-3" fill="none" stroke="currentColor" stroke-width="1.3"/>
  </svg>`;
}
function postcard(card){
  const peak=peakOf(card);
  return `<article class="letter-postcard" aria-label="山景明信片">
    <div class="letter-view"><img src="${sceneArtwork(peak.theme)}" alt="" draggable="false">${postmark(card.day)}
      <div class="letter-landmark"><span>${safe(peak.name)}</span><small>${card.height.toLocaleString('zh-CN')} ${safe(peak.unit||'m')}${card.route?' · '+safe(card.route):''}</small></div>
    </div>
    <div class="letter-paper"><div id="letter-handwriting">${safe(card.message)}</div><footer><time datetime="${card.day}">${card.day.replaceAll('-',' / ')}</time><span id="letter-signature">${safe(card.name)}</span></footer></div>
  </article>`;
}
const action=(id,caption,style='plain')=>`<button type="button" class="letter-button ${style}" id="letter-${id}">${caption}</button>`;
export function createLetters({getState,getPreferences,savePreferences,openModal,getRoute=()=>''}){
  let box,draft,tab,place,selection,importText='',folder='received';
  const $=id=>document.getElementById('letter-'+id);
  const save=()=>{getPreferences().letters=writePostbox(box);savePreferences();};
  const status=message=>{if($('status'))$('status').textContent=message;};
  const bind=(id,callback)=>{const el=$(id);if(el)el.onclick=callback;};
  function startLetter(reply){
    const {height,cycle,legacyMountain}=getState();
    place={state:{height,cycle,legacyMountain},route:getRoute(),day:localDay(new Date()),id:newId()};
    draft={name:box.name||'无名旅人',message:reply?'收到你的山景了。下一段路，一起走。':exemplars[0][1],reply:reply?.id||''};
    selection=null;
  }
  function writeView(){
    const card=makeLetter({...place,...draft,name:clean(draft.name,12)||'无名旅人',message:clean(draft.message,56)||'写下想说的话…'});
    const parent=box.received.find(item=>item.id===draft.reply);
    return `<div class="letter-pair"><div>${postcard(card)}</div>
      <div class="letter-script">${parent?`<div class="letter-relation">回信给 ${safe(parent.name)} ${action('cancel-reply','改写新信')}</div>`:''}
        <label class="letter-field"><span>署名</span><input id="letter-name" maxlength="12" value="${safe(draft.name)}" autocomplete="off" placeholder="留个名字"></label>
        <label class="letter-field"><span>给旅人的话 <small id="letter-count">${draft.message.length} / 56</small></span>
          <textarea id="letter-message" rows="3" maxlength="56" placeholder="写一句想和朋友分享的话">${safe(draft.message)}</textarea></label>
        <div class="letter-presets">${exemplars.map(([title],i)=>action('preset-'+i,title)).join('')}</div>
        <p>朋友在「收信」里粘贴分享码就能读到。</p>
        ${action('generate','生成分享码','primary')}
      </div></div>`;
  }
  function readView(){
    return `<div class="letter-read"><label class="letter-field"><span>朋友的分享码</span>
      <textarea rows="4" id="letter-import" maxlength="1024" spellcheck="false" autocomplete="off" autocorrect="off" autocapitalize="none" placeholder="粘贴以 SIS1. 开头的完整分享码">${safe(importText)}</textarea></label>
      <p>拆信后可以收藏山景，也可以写一张明信片回赠朋友。</p>
      ${action('open','拆信','primary')}</div>`;
  }
  function archiveView(){
    const items=box[folder],mine=folder==='written';
    return `<div class="letter-folders">${['received','written'].map((f,i)=>`<button type="button" id="letter-${f}" aria-pressed="${folder===f}">${i?'写好的':'收藏的'} ${box[f].length}</button>`).join('')}</div>
      ${items.length?`<div class="letter-list">${items.map(item=>`<button type="button" data-mail="${item.id}">
        <img src="${sceneArtwork(peakOf(item).theme)}" alt="" loading="lazy"><span><b>${safe(item.name)}${item.reply?' · 回信':''}</b><small>${safe(item.message)}</small></span>
        <span class="letter-place">${safe(peakOf(item).name)}<time>${item.day.slice(5).replace('-',' / ')}</time></span>
      </button>`).join('')}</div><p>只保存在本机，每栏可留 ${maxLetters} 张。</p>`:`<div class="letter-empty"><h3>${mine?'留一张沿途的风景':'还没有收藏的明信片'}</h3><p>${mine?'写好的明信片会留在这里，随时可以重新复制分享码。':'拿到朋友的分享码后，去「收信」拆开看看吧。'}</p>${action('first',mine?'开始写信':'去收信','primary')}</div>`}`;
  }
  function details(){
    const {card,kind}=selection;
    const mine=kind==='written',incoming=kind==='new';
    const original=card.reply&&box[mine?'received':'written'].find(item=>item.id===card.reply);
    const replies=box[mine?'received':'written'].filter(item=>item.reply===card.id);
    const relation=original?`<div class="letter-relation">回复${mine?safe(original.name):'我'}的明信片<q>${safe(original.message)}</q></div>`:card.reply?'<div class="letter-relation">这是一封回信</div>':'';
    return `<div class="letter-pair"><div>${postcard(card)}</div><div class="letter-script">
      ${relation}
      ${mine?`<h3>${card.reply?'回信':'明信片'}已写好</h3><p>复制分享码发给朋友。朋友打开「山间来信」，点「收信」就能拆开。</p>
        ${action('copy','复制分享码','primary')}
        <details id="letter-code-panel"><summary>查看分享码</summary><textarea id="letter-code" aria-label="分享码" rows="3" readonly spellcheck="false">${encodeLetter(card)}</textarea></details>`:`<h3>${incoming?'收到了新明信片':'收藏的明信片'}</h3>
          <p>${safe(card.name)}把${safe(peakOf(card).name)}的风景捎给了你。</p>
          <div class="letter-options">${incoming?action('save','收藏到信匣','primary'):''}${action('reply','写回信',incoming?'secondary':'primary')}</div>`}
      ${replies.length?`<div class="letter-relation"><span>${mine?'收到的':'写好的'}回信</span>${replies.map(reply=>`<button type="button" data-reply="${reply.id}">${safe(reply.name)} · ${safe(reply.message)}</button>`).join('')}</div>`:''}
      <div class="letter-options">${action('back',incoming?'再收一封':'回到信匣')}${!incoming?action('remove','删除这张'):''}</div>
      <div id="letter-delete" hidden>删除后将从本机信匣移除。${action('keep','保留')}${action('confirm','确认删除')}</div>
    </div></div>`;
  }
  function render({notice='',focus}={}){
    openModal(`<section id="letters" aria-label="山间来信"><header class="letter-head"><h2>山间来信</h2><nav aria-label="来信与收藏">
      ${[['write','写信'],['read','收信'],['archive','信匣']].map(([id,name])=>`<button type="button" id="letters-tab-${id}" aria-pressed="${tab===id}">${name}</button>`).join('')}
      </nav></header>${selection?details():tab==='write'?writeView():tab==='read'?readView():archiveView()}
      <div id="letter-status" role="status"></div></section>`);
    const host=document.getElementById('letters');
    const modal=host.closest('dialog');if(modal)modal.scrollTop=0;
    for(const id of ['write','read','archive'])document.getElementById('letters-tab-'+id).onclick=()=>go(id);
    if(selection)bindDetails();
    else if(tab==='write')bindWrite();
    else if(tab==='read')bindRead();
    else {
      for(const id of ['received','written'])bind(id,()=>{folder=id;render({focus:id});});
      host.querySelectorAll('[data-mail]').forEach(button=>button.onclick=()=>view(box[folder].find(card=>card.id===button.dataset.mail),folder));
      bind('first',()=>go(folder==='received'?'read':'write'));
    }
    if(focus)$(focus)?.focus({preventScroll:true});
    status(notice);
  }
  function go(next){
    tab=next;selection=null;
    if(next==='write'&&!draft)startLetter();
    render();
    document.getElementById('letters-tab-'+next)?.focus({preventScroll:true});
  }
  function view(card,kind,notice=''){
    if(!card)return;
    selection={card,kind};tab=kind==='new'?'read':'archive';
    if(kind!=='new')folder=kind;
    render({notice});
  }
  function bindWrite(){
    const update=()=>{
      draft.name=$('name').value;draft.message=$('message').value;
      $('handwriting').textContent=clean(draft.message,56)||'写下想说的话…';
      $('signature').textContent=clean(draft.name,12)||'无名旅人';
      $('count').textContent=draft.message.length+' / 56';
      $('generate').disabled=!clean(draft.name,12)||!clean(draft.message,56);
    };
    $('name').oninput=$('message').oninput=update;
    exemplars.forEach(([,message],i)=>bind('preset-'+i,()=>{$('message').value=message;update();}));
    bind('cancel-reply',()=>{draft.reply='';render();});
    bind('generate',()=>{
      update();if($('generate').disabled)return;
      const card=makeLetter({...place,...draft});
      if(addToPostbox(box,'written',card)!=='added')return status('写好的信已满。请去「信匣」删除一张，再生成分享码。');
      save();draft=null;view(card,'written');
    });
    update();
  }
  function bindRead(){
    $('import').oninput=()=>{importText=$('import').value;status('');};
    bind('open',()=>{
      const card=decodeLetter($('import').value);
      if(!card)return status('没能拆开这封信。请重新粘贴完整的分享码。');
      importText='';
      for(const kind of ['received','written']){
        const match=box[kind].find(item=>item.id===card.id);
        if(match)return view(match,kind,kind==='written'?'这是你写好的明信片。':'这张明信片已经收藏过了。');
      }
      view(card,'new');
    });
  }
  function bindDetails(){
    const {card,kind}=selection;
    function collect(){
      if(kind!=='new')return true;
      if(addToPostbox(box,'received',card)!=='added'){
        status('收藏已满。请去信匣删除一张，再粘贴分享码。');return false;
      }
      save();return true;
    }
    bind('save',()=>{if(collect())view(card,'received','已收藏到本机信匣。');});
    bind('reply',()=>{if(!collect())return;startLetter(card);go('write');});
    bind('back',()=>go(kind==='new'?'read':'archive'));
    bind('remove',()=>{$('delete').hidden=false;$('keep').focus();});
    bind('keep',()=>{$('delete').hidden=true;$('remove').focus();});
    bind('confirm',()=>{
      box[kind]=box[kind].filter(item=>item.id!==card.id);save();
      if(draft?.reply===card.id)draft.reply='';
      selection=null;render({notice:'已从本机信匣移除。'});
    });
    document.querySelectorAll('#letters [data-reply]').forEach(button=>button.onclick=()=>{
      const other=kind==='written'?'received':'written';
      view(box[other].find(item=>item.id===button.dataset.reply),other);
    });
    bind('copy',async()=>{
      const code=$('code'),output=$('status'),button=$('copy');
      try{await navigator.clipboard.writeText(code.value);button.textContent='已复制分享码';output.textContent='分享码已复制，可以发给朋友了。';}
      catch{
        if(!code.isConnected)return;
        $('code-panel').open=true;
        code.focus();code.select();code.setSelectionRange(0,code.value.length);
        output.textContent='已选中分享码，请按住文字或用键盘复制。';
      }
    });
  }
  function open(){
    box=readPostbox(getPreferences().letters);
    startLetter();importText='';tab='write';folder='received';render();
  }
  return {open};
}
