import {chooseRoute,routePosition} from './routes.js';

// A click can straddle a fork while the miniature climbs in the background.
// Check even the main road, whose null id would otherwise clear the next leg.
export function takePetRoute(state,mountain,visibleKey,id) {
  const leg=routePosition(state,mountain);
  if(!leg.unlocked||leg.finished||leg.key!==visibleKey)return false;
  return chooseRoute(state,mountain,id);
}

const signs={
  auto:'M3 10h12c6 0 6-7 1-7q-3 0-3 3M6 14h11c5 0 5 6 1 6q-2 0-2.5-2M2 18h7',
  click:'M14 2 4 14h8l-2 8 10-12h-8Z',
  income:'M12 2C13 8 6 8 8 13Q5 12 6 8C-3 23 20 27 20 14Q20 9 16 7Q17 11 14 12Q16 6 12 2ZM12 15Q7 20 12 21Q17 20 12 15Z',
  balance:'M3 18Q3 4 20 4Q20 21 6 21M3 21l12-12M10 14v-4M8 16h6',
  main:'M4 21 9 3M20 21 15 3M12 5v2m0 4v3m0 4v3'
};

export function petRouteSheet(leg){
  const row=(choice,kind,name,effect)=>{
    const current=(leg.selected?.id??null)===choice;
    return `<button type="button" data-pet-route="${choice??''}" data-leg="${leg.key}" aria-pressed="${current}">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="${signs[kind]}"/></svg>
      <strong>${name}</strong><span>${effect}</span>
      <svg class="pet-route-mark" viewBox="0 0 24 24" aria-hidden="true"><path d="${current?'M4 12l5 5L20 6':'M9 6l6 6-6 6'}"/></svg>
    </button>`;
  };
  return `<div class="pet-route-head"><b>山路分岔</b><span>第 ${leg.index+1} 段 · 加成至${leg.nextRatio<.98?Math.round(leg.nextRatio*100)+'%':'终点'}</span></div>
    ${leg.options.map(o=>row(o.id,o.kind,o.name,o.effect)).join('')}
    ${row(null,'main',leg.selected?'回到主路':'沿主路走','无额外加成')}`;
}
