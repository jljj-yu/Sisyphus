// One hunt per save. The clock advances in game time, including offline settlement.
// No additional timer, combat RNG stream, window state, or dependence on frame rate.
export const CRAGS=Object.freeze({
  moss:{name:'苔岩兽',gift:'破岩',effect:'自动飞石击中满血山怪时，多打 2 点。'},
  ember:{name:'烬羽',gift:'流火',effect:'金环重击从 3 点提高到 5 点。'},
  frost:{name:'霜角',gift:'凝霜',effect:'金环每次亮起 1.4 秒，更容易打出重击。'},
  star:{name:'星魇',gift:'拾星',effect:'击败精英时，额外获得 1 枚装备碎片。'}
});
const kinds=Object.keys(CRAGS);
export const CRAG_BEAT=2.4;
export const CRAG_START=90;
export const CRAG_BOND=3;
const endOfWave=3;
const cap=(v,max=1e12)=>Number.isFinite(v)?Math.max(0,Math.min(v,max)):0;
export function cragWins(h){return h.kills.moss+h.kills.ember+h.kills.frost+h.kills.star;}
export function cragsOpen(s){return s.cycle>0||s.rebirths>0||s.totalWork+1e-8>=CRAG_START;}
export function restoreCrags(raw){
  const h={enabled:raw?.enabled!==false,kills:{},wounds:0,clock:0,rest:cap(raw?.rest,endOfWave),spent:false,bond:'',
    heavy:Math.floor(cap(raw?.heavy)),fragments:Math.floor(cap(raw?.fragments))};
  for(const id of kinds)h.kills[id]=Math.floor(cap(raw?.kills?.[id]));
  chooseBond(h,raw?.bond);
  if(!h.rest){
    h.wounds=Math.floor(cap(raw?.wounds,cragWins(h)%5===4?11:5));
    h.clock=cap(raw?.clock,CRAG_BEAT-1e-6);
    h.spent=raw?.spent===true;
  }
  return h;
}
export function chooseBond(h,id){
  if(id===''||(kinds.includes(id)&&h.kills[id]>=CRAG_BOND)){h.bond=id;return true;}
  return false;
}
function habitat(theme){
  if(['mars','savanna','huashan','babel','city','fuji'].includes(theme))return 'ember';
  if(['snow','alpine','denali','everest','vinson'].includes(theme))return 'frost';
  if(['asteroid','cosmos','library','endless-library','memory-archive','universe-spine'].includes(theme))return 'star';
  return 'moss';
}
// Local creatures recur. Three visitors rotate through the other habitats
// in a save-specific order, guaranteeing that none are permanently missing.
export function cragTarget(s,theme){
  const h=s.crags,n=cragWins(h),elite=n%5===4,home=habitat(theme);
  const local=kinds.indexOf(home);
  const offset=((s.routes.seed>>>0)+s.cycle+Math.floor(n/6))%3;
  const kind=n%2===0?home:kinds[(local+1+(Math.floor(n%6/2)+offset)%3)%4];
  const max=elite?12:6;
  return {kind,elite,max,hp:max-h.wounds,n,weak:!h.spent&&!h.rest&&h.clock+1e-8>=CRAG_BEAT-(h.bond==='frost'?1.4:.7)};
}
function strike(s,theme,manual,income){
  const h=s.crags,t=cragTarget(s,theme);
  const critical=manual&&t.weak;
  const damage=critical?(h.bond==='ember'?5:3):!manual&&!h.wounds&&h.bond==='moss'?3:1;
  if(critical){h.spent=true;h.heavy=Math.min(h.heavy+1,1e12);}
  h.wounds+=damage;
  const won=h.wounds>=t.max;
  let power=0,fragments=0,discovered=false;
  if(won){
    h.kills[t.kind]=Math.min(h.kills[t.kind]+1,1e12);
    discovered=h.kills[t.kind]===CRAG_BOND;
    h.wounds=h.clock=0;h.spent=false;h.rest=endOfWave;
    power=Math.max(1,Math.round(income*(t.elite?3:1)));
    s.power=Math.min(1e150,s.power+power);
    if(t.elite){
      fragments=Math.min(h.bond==='star'?2:1,1e12-s.gear.fragments);
      s.gear.fragments+=fragments;
      h.fragments=Math.min(1e12,h.fragments+fragments);
    }
  }
  return {type:'crag-hit',manual,damage,critical,won,power,fragments,discovered,kind:t.kind,elite:t.elite};
}
export function advanceCrags(s,peak,beforeWork,delta,income){
  const h=s.crags;
  if(!h.enabled||!cragsOpen(s)||s.paused)return null;
  let seconds=delta.seconds||0;
  if(s.cycle===0&&s.rebirths===0&&beforeWork<CRAG_START){
    // A long tick can cross the introductory stretch. Credit only the part after it.
    if(delta.clicks)return null;
    seconds*=Math.max(0,s.totalWork-CRAG_START)/Math.max(1e-10,s.totalWork-beforeWork);
  }
  if(delta.clicks)return h.rest?null:strike(s,peak.theme,true,income);
  // A corrupt or extreme imported distance must never produce an unbounded loop.
  seconds=cap(seconds,8*3600);
  let hit=null;
  // Jump between impact times. Once between waves there is no target to hit.
  while(seconds>1e-9){
    if(h.rest>0){
      const used=Math.min(h.rest,seconds);seconds-=used;h.rest-=used;
      if(h.rest<1e-8)h.rest=0;
      continue;
    }
    const left=CRAG_BEAT-h.clock;
    if(seconds+1e-9<left){h.clock+=seconds;break;}
    seconds-=left;h.clock=0;h.spent=false;
    hit=strike(s,peak.theme,false,income);
  }
  // Only render the last impact after a slow frame, never replay an offline backlog.
  return hit;
}
