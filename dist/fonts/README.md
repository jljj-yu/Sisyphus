# 本地艺术字体

游戏名称统一使用 **Ma Shan Zheng**。标题、山名、能力、神明、装备、角色、巨石与地图地名均使用同一手写字体，字重固定为 400；正文和数值使用系统字体。

- 来源：[Google Fonts 官方仓库](https://github.com/google/fonts/tree/main/ofl/mashanzheng)
- 原文件：`MaShanZheng-Regular.ttf`；作者：The Ma Shan Zheng Project Authors。
- 授权：SIL Open Font License 1.1，完整许可见 `MaShanZheng-OFL.txt`。
- `MaShanZheng-game.woff2`：覆盖当前所有运行资源中使用的汉字，以及字体支持的拉丁字母与标点。
- `MaShanZheng-full.woff2`：完整字库。若未来名称新增字形，浏览器自动使用这份相同字体，避免个别汉字退回宋体。
- 两份文件均从官方完整字体生成，**不依赖在线字体服务**。来源哈希、字形数量和输出文件校验值见 `source.json`。
- `../typography.css` 应在界面主题样式之后加载；独立桌宠窗口也需要加载。

核验实际 cmap 字形覆盖，而非仅检查 CSS `font-family`：

```sh
python3 dist/fonts/verify-coverage.py
```

核验脚本需要 fontTools 和 Brotli，仅用于开发检查；游戏运行无需 Python 或额外依赖。将新文案加入当前字集时，从官方 TTF 使用 fontTools subset，保留完整备用字库，并更新 `source.json`。
