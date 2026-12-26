# 地图地形来源

本目录用于永恒之坡 v0.6.1 的离线旅程地图。浏览器运行时没有地图 API、字体或图片请求。

## 基础地形

- Natural Earth `ne_50m_land.geojson`，1:50m 陆地轮廓。
  源文件：https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_land.geojson
  SHA-256：`e874b27a51d146452be360cafb3cc50c86001074a67d534113e6534682f9826b`
- Natural Earth `ne_110m_rivers_lake_centerlines.geojson`，1:110m 河流中心线。
  源文件：https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_110m_rivers_lake_centerlines.geojson
  SHA-256：`55aa4497405afc07cdc931b7fbe062c4d6693ba2a550c0d24899953f5d507c8d`
- 取得并核实日期：2026-12-03。
- 许可：**公共领域（public domain）**。Natural Earth 官网明确允许修改、电子分发及商业使用，无需另行取得许可。
  许可原文：https://www.naturalearthdata.com/about/terms-of-use/

## 派生制作

`earth-plates.js` 是上述源数据的投影和裁切结果。采用区域等距经纬示意投影，转换到 800×460 逻辑画布；中国、亚洲、世界分别裁切，按 0.32 px 容差简化。保留沿岸岛屿，舍弃小于约 1 px² 的碎片。河流使用同样的投影，并裁切到地图内部。

地形设色、山脉刻线、海面波纹、地图标注与无名之丘小图为本项目原创 SVG 程序插画。设色与山脉是艺术示意，不用于精确测绘；未绘行政边界。关卡锚点与地形使用同一套投影函数，避免山峰标记偏离所属陆地。
