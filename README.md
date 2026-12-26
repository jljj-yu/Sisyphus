# 永恒之坡 · Sisyphus

巨石快到山顶时，总会滚回山脚。你能留下的，是练出来的力量、路上结识的伙伴，还有下一座更高的山。

一款从手动推石开始的中文放置游戏。可以在浏览器里玩，也可以让西西弗斯在 Mac 桌面的一角继续攀登。

![泰山实机画面，巨石前方的山怪亮起金环](preview/v097-attack.png)

## 第一次上山

1. 点「推一把」。随着行程推进，锤炼、自动攀登、装备和神明试炼会逐步出现。
2. 在岔路选择走法，遇到神明时接下试炼。到达山峰高度的 98% 时，巨石会滚落。用获得的星火强化下一次攀登。
3. 想把游戏放到桌面一角时，在 Mac 应用里选择「旅程 → 进入桌宠模式」。点山景即可回到完整界面。

## v0.9.7 · 山怪同行

<img src="preview/v097-pet.png" alt="桌宠里的旅人和金冠首领" width="420">

累计 90 步后，巨石每 2.4 秒射出一枚飞石。金环亮起时，点山怪或「推一把」能打出重击。每五只会遇到一位金冠首领，击败它可获得装备碎片。战斗不会挡住山路。

击败同一种山怪三次，就能在[山怪志](preview/v097-journal.png)里邀请它同行。苔岩兽让第一击更强，烬羽提高重击伤害，霜角延长金环时间，星魇帮你多捡一枚首领碎片。想安静爬山时，打开[桌宠齿轮](preview/v097-settings.png)或主界面设置，关掉「沿途打怪」即可。

## 从源码运行

在仓库根目录启动本地服务器，需要 Python 3。

```sh
python3 -m http.server 4174 --bind 127.0.0.1 --directory dist
```

用浏览器打开 [127.0.0.1:4174](http://127.0.0.1:4174/)。源码通过 ES 模块加载，直接双击 `dist/index.html` 无法启动。

浏览器和 Mac 应用各自保存进度。换设备、浏览器或端口前，请先从设置导出 JSON 存档，再到新环境导入。自动攀登解锁后，离线收益最多结算 8 小时。

## 测试与打包

使用 Node.js 22 或更新版本。游戏和核心测试都无需安装 npm 依赖。

```sh
npm run check
npm test
```

| 目标 | 在仓库根目录执行 | 环境 |
| --- | --- | --- |
| 浏览器离线 ZIP | `node promo/build-offline.mjs --release 0.9.7` | Node.js、zip、unzip |
| Mac 本机应用 | `zsh desktop/build.sh` | Apple 芯片 Mac、Xcode 命令行工具、Python 3 |
| Mac 通用安装包 | `zsh desktop/build.sh --release 0.9.7` | macOS、Xcode 命令行工具、Python 3 |

发布构建写入 `release/0.9.7/`。离线 ZIP 需完整解压，再双击其中的 `index.html`。Mac 通用版适用于 macOS 12 及以上的 Apple 芯片和 Intel Mac，采用本地签名，未经 Apple 公证。详见[桌宠与存档说明](desktop/README.md)。

## 美术与数据

- [旅人外观与动作](dist/art/skins/README.md)
- [地图数据来源](dist/art/maps/SOURCES.md) · Natural Earth 公共领域地形数据
- [Ma Shan Zheng 字体](dist/fonts/README.md) · [SIL Open Font License 1.1](dist/fonts/MaShanZheng-OFL.txt)
