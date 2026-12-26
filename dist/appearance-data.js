// Cosmetic preferences are separate from progression; unknown/old values fall back safely.
import {STONE_SKINS} from './stone-skins.js';
export const CHARACTER_SKINS=Object.freeze([
  {id:'deepseek-whale',name:'大肥鱼',subtitle:'DeepSeek 主题',description:'蓝发与鲸尾，带着海潮慢慢向前。',asset:'art/skins/deepseek-whale-v1.png',defaultStone:'tideglass'},
  {id:'gpt-dragon',name:'GPT 龙娘',subtitle:'白银龙族',description:'收起双翼，和你一起推向下一座山。',asset:'art/skins/gpt-dragon-v2.png',defaultStone:'moonstone'},
  {id:'naiwa',name:'奶娃',subtitle:'点我，笑一个',description:'轻轻戳戳肚子，奶娃就会捧腹大笑。',defaultStone:'amber'},
  {id:'sisyphus',name:'西西弗斯',subtitle:'山顶之约',description:'昔日的科林斯之王。卸下王冠，披着赭红的斗篷再走一程。',defaultStone:'granite'},
]);
export function normalizeAppearance(input) {
  const value=input&&typeof input==='object'&&!Array.isArray(input)?input:{};
  return {character:CHARACTER_SKINS.some(c=>c.id===value.character)?value.character:'sisyphus',stone:STONE_SKINS.some(s=>s.id===value.stone)?value.stone:'granite'};
}
export const characterById=id=>CHARACTER_SKINS.find(c=>c.id===id)||CHARACTER_SKINS.find(c=>c.id==='sisyphus');
export const stoneById=id=>STONE_SKINS.find(s=>s.id===id)||STONE_SKINS[0];
