# 永恒之坡 · macOS 桌宠

构建后，双击 `desktop/release/永恒之坡.app` 运行。发布构建的通用包适用于 Apple 芯片和 Intel Mac，macOS 12 或更高版本。游戏自带运行环境，本地服务仅绑定 `127.0.0.1:4188`。

桌宠沿用普通挂机进度，试炼首领和战败机制仅在网页试炼出现。首山前进到 100 m 后，点击小窗的路牌即可选路。之后在每个路口都可以调整，路径选择与主画面同步。

累计 90 步后开启沿途打怪。点山怪助推，趁金环亮时出手可打出重击。桌宠齿轮里的「山怪志」可查看记录、选择同行伙伴。关闭战斗不会暂停攀登。

在小窗里轻抚或点按角色，点石头可以帮推，点山路上的兔子会看到它蹦跳。点山景或右上角的展开键回到游戏。齿轮里可以关闭指针跟随，或开启偶尔打盹。打盹不停止进度。手动暂停后请点左下角的播放键继续。

先在完整界面完成最初的手动推石。自动推行解锁后，可从游戏入口或菜单「旅程 → 进入桌宠模式」切换。桌宠是透明、置顶的小窗，支持拖动；点击返回完整界面时仍使用同一份游戏状态，不会开启另一份模拟。关闭桌宠会保存并退出应用；系统睡眠时停止实时推进，回来后由游戏原有离线结算处理。

浏览器和桌宠应用拥有各自的存档。要接续网页进度，请先在网页设置导出 JSON，再从应用菜单「旅程 → 导入存档」选择该文件。原生应用的导入会确认替换，导出用于保留备份。

## 构建

需已安装 Xcode Command Line Tools。项目根目录运行：

```sh
zsh desktop/build.sh
```

构建会把最新 `dist/` 完整打包并作本机临时签名。没有 Developer ID 公证，适合当前本机使用；如果之后面向其他 Mac 分发，应使用开发者证书签名和公证。不会写入系统启动项。

## 前端桥

启动注入 `window.sisyphusNative = {available:true, mode:'full'}`。网页通过 `window.webkit.messageHandlers.sisyphus.postMessage(...)` 发送：

| action | 行为 |
| --- | --- |
| `pet` / `full` | 同窗口切换模式，前端负责解锁检查 |
| `resize`, `height` | 仅桌宠生效，宽420，高度限制320–640 |
| `drag` | 在鼠标按下时拖动窗口 |
| `petFollow`, `enabled` | 允许在桌宠可见且视线跟随已开启时读取附近指针方向。通过 `sisyphus-pet-look` 通知小窗，窗口内使用网页指针事件，不保存轨迹 |
| `close` | 保存并退出 |
| `export` / `import` | 打开原生存档对话框；可带 `key`，只允许主存档或独立新手存档的键 |

原生切换后派发 `sisyphus-native-mode`，`detail.mode` 为 `pet` 或 `full`。菜单进入桌宠先派发 `sisyphus-native-request`，网页应在确认已解锁后回传 `pet`。可见桌宠以最高30Hz、遮挡/隐藏或完整界面以2Hz派发 `sisyphus-native-tick`，原生脚本请求逐个完成，前端与自身动画帧共用同一个时间游标，避免重复计算。

导入或重新加载后，宿主等待 `gameReady` 再通知当前模式；如果导入的新手存档尚未解锁自动推行，前端会请求返回完整窗口。构建遇到旧 Command Line Tools 重复 SwiftBridging 模块时，脚本只在此次编译中使用本地 VFS 覆盖，不修改系统工具链。

`--smoke` 使用临时 WebKit 数据库，不影响玩家存档；会记录初始化、自动推进、原生窗口透明/置顶状态及截图到 `/private/tmp/sisyphus-desktop-*`。测试还会在该临时数据库注入首关 293.7 m、累计 300 步，等待 4.5 秒，验证自动跨关后名称、关卡 ID、山路和高度继续更新，再验证刷新保持桌宠、返回完整界面，最后自动退出。

实现依据：[Apple WKScriptMessageHandler](https://developer.apple.com/documentation/webkit/wkscriptmessagehandler)、[NWListener](https://developer.apple.com/documentation/network/nwlistener)、[NSWindow floating level](https://developer.apple.com/documentation/appkit/nswindow/level-swift.struct/floating)。
