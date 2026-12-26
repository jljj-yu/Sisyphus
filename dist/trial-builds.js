// Trial items only carry identities. Their stats and descriptions come from the
// same tables even after reloading a save or replacing part of a set.
import {GEAR_SLOTS,RARITIES} from './gear.js';
import {MYTH} from './myth.js';

const heroes=[
  {id:'sisyphus',name:'西西弗斯',trait:'背山',description:'体力上限 +20，精准格挡的反击倍率 +0.5。',
    condition:'初始旅人',stats:{maxHp:20,guard:.5}},
  {id:'deepseek-whale',name:'大肥鱼',trait:'潮生',description:'每击追加 15% 伤害，击败山怪额外回复 3 点体力。',
    condition:'累计击败 6 只山怪',track:'kills',need:6,stats:{echo:.15,heal:3}},
  {id:'gpt-dragon',name:'GPT 龙娘',trait:'龙息',description:'推击 +2，暴击率 +15%。',
    condition:'击败 1 位章末首领',track:'bosses',need:1,stats:{power:2,crit:.15}},
  {id:'naiwa',name:'奶娃',trait:'肚皮鼓',description:'受伤时反弹 8 点伤害，受到的伤害降低 10%。',
    condition:'累计击败 3 位小首领',track:'minis',need:3,stats:{thorns:8,armor:.10}}
];
export const HEROES=heroes.map(({id,name,trait,description,condition})=>({id,name,trait,description,condition}));
export function heroOpen(id,meta){
  const hero=heroes.find(h=>h.id===id);
  if(!hero)return false;
  const count=meta?.[hero.track];
  return !hero.track||(Number.isFinite(count)&&count>=hero.need);
}

const sets={
  burst:{power:3,crit:.12},
  echo:{echo:.15,tempo:.12},
  guard:{armor:.08,thorns:6}
};
const arts=[
  ['split','劈山','burst',{power:2}],
  ['flint','引火','burst',{power:1,crit:.05}],
  ['retort','回马石','burst',{guard:.25,crit:.04}],
  ['twin','双潮','echo',{echo:.07,maxHp:3}],
  ['wind','踏风','echo',{tempo:.1,power:1}],
  ['spring','饮泉','echo',{siphon:.005,heal:1}],
  ['pine','老松根','guard',{maxHp:12,heal:1}],
  ['thorn','荆棘甲','guard',{thorns:4,armor:.03}],
  ['wall','叠嶂','guard',{armor:.03,power:1,guard:.2}]
];
const names={power:'推击',tempo:'自动攻速',crit:'暴击率',echo:'追加伤害',guard:'反击倍率',
  maxHp:'体力上限',heal:'击杀回复',thorns:'反伤',armor:'减伤',siphon:'吸血'};
const caps={tempo:2.4,armor:.65,crit:.8,echo:1,siphon:.16};
const rounded=v=>Math.round(v*1000)/1000;
const describe=stats=>Object.entries(stats).map(([key,v])=>
  names[key]+' +'+(Object.hasOwn(caps,key)?rounded(v*100)+'%':rounded(v))).join(' · ');
export const SCHOOLS={
  burst:{name:'破势',color:'#f7a36e',bonus:describe(sets.burst)},
  echo:{name:'回响',color:'#8edaca',bonus:describe(sets.echo)},
  guard:{name:'磐石',color:'#eec679',bonus:describe(sets.guard)}
};
export const ARTS=arts.map(([id,name,school,bonus])=>({id,name,school,description:describe(bonus)}));
const artStats=new Map(arts.map(([id,,,stats])=>[id,stats]));
const gearNames={
  burst:['赤砂履','斩岩护手','熔铜甲','燧火袍'],
  echo:['潮音靴','流云指套','碧波鳞甲','引泉披风'],
  guard:['青苔靴','镇山护腕','玄武重甲','松针斗篷']
};
const knownSchool=s=>typeof s==='string'&&Object.hasOwn(SCHOOLS,s);
const safeLevel=v=>Number.isFinite(v)?Math.min(21,Math.max(0,Math.floor(v))):0;
function itemStats(slot,school,level,quality){
  const scale=quality+Math.floor(level/5);
  const stats={
    boots:{tempo:(7+scale)/100},
    gloves:{power:2+Math.floor(scale/2)},
    armor:{armor:(5+scale)/100},
    garment:{maxHp:12+scale*2}
  }[slot];
  if(school==='burst')stats.crit=(3+scale)/100;
  if(school==='echo')stats.echo=(4+scale)/100;
  if(school==='guard')stats.thorns=2+scale;
  return stats;
}
function inspect(item){
  if(!item||!knownSchool(item.school))return null;
  const index=GEAR_SLOTS.findIndex(s=>s.id===item.slot);
  const rarity=RARITIES.findIndex(r=>r.id===item.rarity);
  if(index<0||rarity<0)return null;
  return itemStats(item.slot,item.school,safeLevel(item.level),rarity);
}
export function restoreLoot(item){
  const stats=inspect(item);
  if(!stats)return null;
  const {slot,school,rarity}=item,index=GEAR_SLOTS.findIndex(s=>s.id===slot);
  return {name:gearNames[school][index],slot,rarity,school,description:describe(stats),level:safeLevel(item.level)};
}
export function trialLoot(seed,level,tier,school){
  // Use independent bits of the same encounter draw. An elite guarantees
  // uncommon or better, a chapter boss guarantees rare or better.
  const bits=Math.imul((Number.isFinite(seed)?seed:0)^0x58245d1f,0x9e3779b1)>>>0;
  const slot=GEAR_SLOTS[bits>>>30].id;
  const weights=tier==='boss'?[0,0,56,35,9]:tier==='mini'?[0,55,30,12,3]:RARITIES.map(r=>r.weight);
  let roll=(bits&0x3fffffff)*100/0x40000000;
  const rarity=RARITIES[weights.findIndex(w=>(roll-=w)<0)].id;
  return restoreLoot({slot,school:knownSchool(school)?school:'burst',rarity,level});
}

export function trialStats(run){
  const result={maxHp:100,power:10,tempo:1,armor:0,heal:2,thorns:0,crit:.05,echo:0,guard:0,siphon:0};
  function add(bonus){
    if(bonus)for(const key in bonus)result[key]+=bonus[key];
  }
  add(heroes.find(h=>h.id===run?.hero)?.stats);
  if(Array.isArray(run?.arts))for(const id of run.arts.slice(0,44))add(artStats.get(id));
  const worn={burst:0,echo:0,guard:0};
  for(const {id} of GEAR_SLOTS){
    const item=run?.equipment?.[id];
    if(item?.slot!==id)continue;
    const bonus=inspect(item);
    if(!bonus)continue;
    add(bonus);
    if(++worn[item.school]===2)add(sets[item.school]);
  }
  for(const key of Object.keys(result))result[key]=Math.min(rounded(result[key]),caps[key]??Infinity);
  // Relics bypass ordinary gear/skill caps so even a capped build earns a
  // benefit. Read each unique effect from the catalog, never the saved data.
  if(Array.isArray(run?.relics)){
    for(const {id,stats} of Object.values(MYTH)){
      if(run.relics.includes(id)){
        for(const key in stats)result[key]=rounded(result[key]+stats[key]);
      }
    }
  }
  return result;
}
