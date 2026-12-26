// One player per document. Audio is unlocked by a gesture, and the music
// source is created once, even if the first clicks overlap loading.
const settingsKey='sisyphus.sound.v1';
export function readLevels(raw){
  let v;
  try{v=JSON.parse(raw);}catch{}
  const volume=Number.isFinite(v?.volume)?Math.max(.05,Math.min(1,v.volume)):.55;
  return {enabled:v?.enabled!==false,volume,effects:v?.effects!==false};
}
export function createSoundscape(track,button,onFailure){
  let raw;try{raw=localStorage.getItem(settingsKey);}catch{}
  const levels=readLevels(raw);
  let ctx,master,music,effects,source,loading,reported=false,started=false;
  let petSwitch;
  function change(gain,value,seconds=.05){
    if(!gain)return;
    gain.gain.cancelScheduledValues(ctx.currentTime);
    gain.gain.setTargetAtTime(value,ctx.currentTime,seconds);
  }
  function sync(persist=false){
    if(persist)try{localStorage.setItem(settingsKey,JSON.stringify(levels));}catch{}
    button.setAttribute('aria-pressed',String(levels.enabled));
    button.title=levels.enabled?'静音':'开启音乐和音效';
    button.setAttribute('aria-label',button.title);
    const slash=button.querySelector('.sound-off');
    if(slash)slash.hidden=levels.enabled;
    const check=document.getElementById('setting-sound');
    if(check)check.checked=levels.enabled;
    if(petSwitch)petSwitch.checked=levels.enabled;
    change(master,levels.enabled&&!document.hidden?1:0);
    change(music,.64*levels.volume,.12);
    change(effects,levels.effects?.42:0);
  }
  async function loadScore(){
    const packed=document.getElementById('score-'+track);
    let bytes;
    if(packed){
      const binary=atob(packed.textContent);
      const data=new Uint8Array(binary.length);
      for(let i=0;i<data.length;i++)data[i]=binary.charCodeAt(i);
      bytes=data.buffer;
    }else{
      const response=await fetch('music/'+track+'.mp3');
      if(!response.ok)throw Error('Missing music');
      bytes=await response.arrayBuffer();
    }
    const song=await ctx.decodeAudioData(bytes);
    source=ctx.createBufferSource();
    source.buffer=song;
    source.loop=true;
    source.connect(music);
    source.start();
    button.dataset.track=track;
    change(music,.64*levels.volume,.28);
  }
  function fail(){
    if(!reported)onFailure('音乐未能播放，请检查游戏文件是否完整，再点击声音图标。');
    reported=true;
    button.dataset.playback='error';
  }
  function activate(){
    if(!levels.enabled||document.hidden)return;
    try{
      if(!ctx){
        const Audio=window.AudioContext||window.webkitAudioContext;
        ctx=new Audio();master=ctx.createGain();music=ctx.createGain();effects=ctx.createGain();
        master.gain.value=1;music.gain.value=0;effects.gain.value=levels.effects?.42:0;
        music.connect(master);effects.connect(master);master.connect(ctx.destination);
        ctx.onstatechange=()=>{button.dataset.playback=ctx.state;};
      }
      if(ctx.state!=='running')ctx.resume().catch(fail);
      if(!source&&!loading)loading=loadScore().catch(()=>{loading=null;fail();});
      started=true;
    }catch{fail();}
  }
  function setEnabled(on){
    levels.enabled=on;
    if(on){activate();sync(true);}
    else{
      sync(true);
      if(ctx)setTimeout(()=>{if(!levels.enabled)ctx.suspend().catch(()=>{});},270);
    }
  }
  function unlock(e){
    if(e.target.closest?.('#sound,#tr-music,#setting-sound,.pet-audio'))return;
    if(!started||ctx?.state!=='running')activate();
  }
  document.addEventListener('click',unlock,true);
  document.addEventListener('keydown',e=>{if(e.code==='Space'||e.code==='KeyF'||e.code==='Enter')unlock(e);},true);
  document.addEventListener('visibilitychange',()=>{
    sync();
    if(!ctx||!levels.enabled)return;
    if(!document.hidden)activate();
    else ctx.suspend().catch(()=>{});
  });
  window.addEventListener('pagehide',()=>{if(ctx)ctx.suspend().catch(()=>{});});
  window.addEventListener('pageshow',()=>{if(ctx)activate();});
  button.addEventListener('click',()=>setEnabled(!levels.enabled));
  function settingMarkup(){
    return `<div class="setting-row"><span>游戏声音<small>《山顶之约》原声 · 攀登与试炼</small></span><input type="checkbox" id="setting-sound" ${levels.enabled?'checked':''} aria-label="游戏声音"></div>
      <label class="setting-row"><span>配乐音量 <output id="volume-percent">${Math.round(levels.volume*100)}%</output></span><input id="score-volume" type="range" min="5" max="100" step="1" value="${Math.round(levels.volume*100)}" style="accent-color:var(--scene-accent);width:42%"></label>
      <label class="setting-row"><span>动作音效<small>推石、反击与角色互动</small></span><input id="score-fx" type="checkbox" ${levels.effects?'checked':''}></label>`;
  }
  function bindSettings(){
    document.getElementById('setting-sound').onchange=e=>setEnabled(e.target.checked);
    document.getElementById('score-volume').oninput=e=>{
      levels.volume=Number(e.target.value)/100;
      document.getElementById('volume-percent').textContent=e.target.value+'%';
      setEnabled(true);
    };
    document.getElementById('score-fx').onchange=e=>{levels.effects=e.target.checked;sync(true);};
  }
  function bindPet(input){
    petSwitch=input;input.checked=levels.enabled;
    input.onchange=()=>setEnabled(input.checked);
  }
  function effect(fn){if(levels.enabled&&levels.effects&&ctx?.state==='running'&&!document.hidden)fn(ctx,effects);}
  // Short effects always terminate. Leave the sustained notes to the score.
  function hit(kind,delay=0){
    effect((context,bus)=>{
      const t=context.currentTime+delay,guard=kind==='parry',hurt=kind==='injury',soft=kind==='step';
      const len=guard?.23:soft?.08:.13;
      const wave=context.createOscillator(),gain=context.createGain();
      wave.type=guard?'triangle':'sine';
      wave.frequency.setValueAtTime(guard?1540:hurt?182:soft?175:248,t);
      wave.frequency.exponentialRampToValueAtTime(guard?745:hurt?44:soft?78:52,t+len);
      gain.gain.setValueAtTime(0,t);gain.gain.linearRampToValueAtTime(soft?.06:guard?.115:.16,t+.006);
      gain.gain.exponentialRampToValueAtTime(.0001,t+len);
      wave.connect(gain);gain.connect(bus);wave.start(t);wave.stop(t+len+.02);
    });
  }
  sync();
  return {effect,hit,settingMarkup,bindSettings,bindPet};
}
