// One encounter in each chapter of the web trial. The lines recall the
// bargain, the broken chain and the journey back from the underworld in 山顶之约.
const encounters=[
  {
    id:'death',level:0,title:'死神',name:'塔纳托斯',
    quote:'还要我演示一遍，锁链怎么用吗？',
    skill:'锁魂',effect:'命中使下次自动推击延后 0.7 秒',
    relic:'断命锁',bonus:'击杀回复 +2',stats:{heal:2}
  },
  {
    id:'ares',level:3,title:'战神',name:'阿瑞斯',
    quote:'你锁住死神那天，整个战场都乱了套。',
    skill:'战意',effect:'每次出手后伤害增加 15%，至多增加 60%',
    relic:'铜锋矛',bonus:'反击倍率 +0.5',stats:{guard:.5}
  },
  {
    id:'hermes',level:9,title:'神使',name:'赫尔墨斯',
    quote:'上次押你回冥府，你可没走得这么快。',
    skill:'折返',effect:'每一对连击的第二击，蓄力时间减半',
    relic:'风翼履',bonus:'自动攻速 +15%',stats:{tempo:.15}
  },
  {
    id:'hades',level:13,title:'冥王',name:'哈迪斯',
    quote:'借你几天操办葬礼，你却拿走了一生。',
    skill:'冥河渡资',effect:'命中后回复与伤害等量的生命',
    relic:'冥河币',bonus:'减伤 +8%',stats:{armor:.08}
  },
  {
    id:'zeus',level:20,title:'众神之王',name:'宙斯',
    quote:'一眼泉水，就值得你说出我的名字？',
    skill:'双雷',effect:'每第二击落下重雷，伤害翻倍',
    relic:'雷霆楔',bonus:'追加伤害 +20%',stats:{echo:.2}
  }
];

export const MYTH=Object.fromEntries(encounters.map(g=>[g.id,g]));
export function godForLevel(level){
  return encounters.find(g=>g.level===level)??null;
}
