// node promo/build-offline.mjs [--release 0.12.0]  ·  Node 22+ and zip/unzip.
// Player needs only a browser. All work happens outside dist.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {constants, copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, writeFileSync} from 'node:fs';
import {dirname, join, posix} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {Script} from 'node:vm';
import {MOUNTAINS} from '../dist/engine.js';
import {sceneArtwork} from '../dist/scenery.js';
import {CHARACTER_SKINS} from '../dist/appearance-data.js';
import {STONE_SKINS} from '../dist/stone-skins.js';

const home=fileURLToPath(new URL('.',import.meta.url)), dist=join(home,'../dist');
const {version}=JSON.parse(readFileSync(join(home,'../package.json'),'utf8'));
const args=process.argv.slice(2);
const release=args.length!==0;
if(release){
  assert(args.length===2 && args[0]==='--release' && /^\d+\.\d+\.\d+$/.test(args[1]),
    'Usage: node promo/build-offline.mjs [--release VERSION]');
  assert.equal(args[1],version,'Release must match package.json');
}
const name=`Eternal-Ascent-v${version}`;
const staging=tmpdir();
const dest=release?join(home,'../release',version):join(home,'download');
const archive=name+'-offline.zip',output=join(dest,archive);
if(release) assert(!existsSync(output),'A release already exists: '+output);
for(const d of [staging,dest]) mkdirSync(d,{recursive:true});
const work=mkdtempSync(join(staging,'bundle-'));
const folder=join(work,name);
const read=id=>readFileSync(join(dist,id),'utf8');
function write(id,content) {
  const target=join(folder,id);
  mkdirSync(dirname(target),{recursive:true});
  if(content===undefined) copyFileSync(join(dist,id),target);
  else writeFileSync(target,content);
}

// This game uses only named imports and immutable exports. Preserve each module
// scope, share each dependency once and reject unrecognised future syntax.
const built=new Map(),loading=new Set(),code=[];
function bundle(id){
  if(built.has(id)) return built.get(id);
  assert(!loading.has(id),'Circular dependency: '+id);
  assert(/^[\w/-]+\.js$/.test(id),id);
  loading.add(id);
  const exposed=new Set();
  const binding=spec=>bundle(posix.join(posix.dirname(id),spec));
  let src=read(id)
    .replace(/^import\s*\{([\w,\s]+)\}\s*from\s*'(\.[^']+)';[ \t]*$/gm,
      (_,fields,spec)=>`const {${fields}}=${binding(spec)};`)
    .replace(/^export\s*\{\s*(\w+)\s*\}\s*from\s*'(\.[^']+)';[ \t]*$/gm,(_,field,spec)=>{
      // engine.js imports GODS for its own use and re-exports that same binding.
      assert.equal(field,'GODS');assert.equal(spec,'./encounters.js');
      exposed.add(field);
      return '';
    })
    .replace(/^export (const|function) (\w+)/gm,(_,kind,field)=>{
      exposed.add(field);
      return kind+' '+field;
    });
  if(id==='pet.js')src=src.replace(/'([\w-]+\.css)'/g,(entry,file)=>petSheets.includes(file)?"'styles/"+file+"'":entry);
  assert(!/^\s*(?:import|export)\b/m.test(src),id+' has unsupported module syntax');
  const label='__offlineModule'+built.size;
  built.set(id,label);loading.delete(id);
  code.push(`// ${id}\nconst ${label}=(()=>{\n${src}\nreturn {${[...exposed].join(',')}};\n})();`);
  return label;
}
const petSheets=['pet.css','appearance.css','typography.css','crag-art.css','crags.css'];
bundle('app.js');
const js=`(()=>{\n"use strict";\n${code.join('\n')}\n})();`;
assert(!/<\/script\b/i.test(js));
new Script(js,{filename:'offline-game.js'});
assert.equal(MOUNTAINS.length,22);assert.equal(CHARACTER_SKINS.length,4);assert.equal(STONE_SKINS.length,4);
const assets=new Set(MOUNTAINS.map(m=>sceneArtwork(m.theme)));
assert.equal(assets.size,22);
for(const c of CHARACTER_SKINS) if(c.asset) assets.add(c.asset);
for(const id of ['art','scenes','.']){
  for(const file of readdirSync(join(dist,id))) if(/\.(?:png|svg)$/.test(file)) assets.add(posix.join(id,file));
}
for(const id of assets) write(id);
for(const id of ['fonts/MaShanZheng-OFL.txt','fonts/source.json','art/maps/SOURCES.md']) write(id);
const uri=(id,type)=>`data:${type};base64,${readFileSync(join(dist,id)).toString('base64')}`;
// file:// fonts and SVG masks are subject to opaque-origin restrictions.
write('fonts/art-type.css',read('fonts/art-type.css').replace(/url\('([\w-]+\.woff2)'\)/g,
  (_,file)=>`url('${uri('fonts/'+file,'font/woff2')}')`));
// Inline scene CSS at the document URL. Custom properties such as
// --scene-artwork resolve paths relative to the sheet that consumes them.
// The separate picture-in-picture window reuses three external sheets.
const entry='<script type="module" src="app.js"></script>';
const html=read('index.html').replace(/<link rel="stylesheet" href="([\w-]+\.css)">/g,(_,file)=>{
  const pip=petSheets.includes(file);
  const css=read(file).replace(/url\(['"]([^'"]+)['"]\)/g,(_,url)=>{
    assert(assets.has(url),'Unexpected stylesheet reference '+url);
    const href=url.endsWith('.svg')?uri(url,'image/svg+xml'):(pip?'../':'')+url;
    return 'url("'+href+'")';
  });
  assert(!/<\/style\b/i.test(css));
  if(pip){
    write('styles/'+file,css);
    return '<link rel="stylesheet" href="styles/'+file+'">';
  }
  return '<style>\n'+css+'\n</style>';
});
assert(html.includes(entry));
// Inline binary audio for local file URLs, where fetch is origin-restricted.
const scores=['ascent','trial'].map(key=>{
  const bytes=readFileSync(join(dist,'music',key+'.mp3'));
  return `<script type="application/octet-stream" id="score-${key}">${bytes.toString('base64')}</script>`;
}).join('');
write('index.html',html.replace(entry,()=>`${scores}<script>\n${js}\n</script>`));
write('山巅试炼.html','<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=index.html?trial=1"><title>山巅试炼</title><a href="index.html?trial=1">进入山巅试炼</a></html>');
const guide=`永恒之坡　·　v${version} 离线版

山巅试炼
从网页左上角的「山巅试炼」进入独立冒险。每座山的半途有一位小首领，五章的最后一座山各有章末首领。
无名之丘等五座山的 73% 处有神明拦路。击败神明可获得专属神物，自动生效，不占装备格，重开后清空。
接战时，巨石会靠在坡上的挡石上，腾手和格挡不会掉进度。
用空格或「推一把」加攻。金光亮起时按 F 或点格挡，免伤并反击。过岔路后，可挑修行与战利品。
离开试炼会保存本局。战败后可从第一座山重开，角色解锁记录会保留。试炼存档与原挂机存档独立。
桌宠沿用挂机模式，点小窗中的路牌选路，装备会照常掉落。
首次操作开始播放原创配乐。点扬声器静音，在挂机设置里可调音乐音量和动作音效。

开玩
把压缩包完整解压到一个固定文件夹，再双击 index.html。
推荐使用新版 Chrome 或 Edge。在 Mac 上也可用新版 Safari。
请保留同目录的 art、styles、fonts 等文件。无需联网、安装运行环境或启动服务器。

从第一步开始
点击「推一把」或按空格。走过 20 步，旅人学会自己推石，右上角也会出现桌宠。
走过 60 步后可以锤炼身体。点「角色与巨石」换装，试试戳一下奶娃的肚子。
接近峰顶时巨石会坠落。收下星火，去下一座山。

桌宠
支持网页画中画的浏览器可打开悬浮小窗，其他环境会在网页内显示桌宠。
请让主页面保持打开。点击桌宠山景可返回完整界面。
在小窗内移动鼠标，点旅人打招呼，点巨石助推，点小兔看它跳起来。也可以在角色身上来回轻抚。
点齿轮可关闭视线跟随或开启「偶尔打盹」。打盹时进度照常累计，碰一下就醒。
左下角可暂停和继续。关闭「自动换关」后，需点山景返回主界面，收下星火再出发。

沿途打怪
累计 90 步后，巨石会自动弹出飞石。点山怪也能帮推，趁金环亮起时出手可打出重击。
每五只遇到一位精英，击败它可以拿到装备碎片。同一种击败三次后，可以在「山怪志」里邀它同行。
点山怪名字或进入设置打开「山怪志」。在桌宠里，点齿轮可以查看图鉴或关闭战斗。

保存进度
进度自动保存在当前浏览器中。避免使用隐私窗口，也请勿同时开启多个游戏页面。
更换电脑、浏览器、游戏路径或清理浏览器数据前，请先点右上角「设置」导出 JSON 存档。
若有旧版或网页版进度，可从原页面导出，再在此版本的「设置」里导入。
存档记录攀登进度，外观及其他本机偏好可在新环境内重新设置。

素材
22 幅山景及各角色、美术和音效均随包提供。游戏带有 AI 辅助创作的画作和角色。
手写字体为 Ma Shan Zheng，作者 The Ma Shan Zheng Project Authors。
两份 WOFF2 字库已内嵌在 fonts/art-type.css，依 SIL Open Font License 1.1 分发。
完整许可证见 fonts/MaShanZheng-OFL.txt，字体来源见 fonts/source.json。
地图采用 Natural Earth 公共领域地形，来源见 art/maps/SOURCES.md。地图仅供游戏示意。
`;
write('README.txt','\uFEFF'+guide.replaceAll('\n','\r\n'));
const temporary=join(work,archive);
execFileSync('zip',['-q','-X','-r',temporary,name],{cwd:work});
execFileSync('unzip',['-tq',temporary],{stdio:'inherit'});
if(release) copyFileSync(temporary,output,constants.COPYFILE_EXCL);
else renameSync(temporary,output);
const data=readFileSync(output);
console.log(JSON.stringify({output,folder,modules:built.size,bytes:data.length,sha256:createHash('sha256').update(data).digest('hex')},null,2));
