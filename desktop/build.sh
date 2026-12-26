#!/bin/zsh
set -eu
desktop_dir="${0:A:h}"
project_dir="${desktop_dir:h}"
build_dir="$desktop_dir/.build"
app_dir="$desktop_dir/release/永恒之坡.app"
release=""
# Keep the original local build. --release packages a separate universal app.
if (( $# )); then
    if [[ $# != 2 || "$1" != --release || ! "${2:-}" =~ '^[0-9]+\.[0-9]+\.[0-9]+$' ]]; then
        print -u2 'Usage: zsh desktop/build.sh [--release VERSION]'
        exit 2
    fi
    release="$2"
    version="$(python3 -c 'import json,sys;print(json.load(open(sys.argv[1]))["version"])' "$project_dir/package.json")"
    [[ "$version" == "$release" ]] || { print -u2 "Expected package.json version $version"; exit 2; }
    output_dir="$project_dir/release/$release"
    image_name="EternalAscent-$release-macOS-universal.dmg"
    [[ ! -e "$output_dir/$image_name" ]] || { print -u2 "A release already exists: $image_name"; exit 1; }
    [[ ! -e "$output_dir/永恒之坡.app" ]] || { print -u2 "An app already exists for $release"; exit 1; }
    mkdir -p "$output_dir"
    # hdiutil's helper may stall when the source is inside Documents.
    build_dir="$(mktemp -d /private/tmp/eternal-ascent-mac.XXXXXXXX)"
    trap 'rm -rf -- "$build_dir"' EXIT
    app_dir="$build_dir/disk/永恒之坡.app"
fi
mkdir -p "$build_dir" "$app_dir/Contents/MacOS" "$app_dir/Contents/Resources"
python3 - "$build_dir" "$(xcrun --find swiftc)" <<'PY'
from pathlib import Path
import json,sys
build=Path(sys.argv[1])
include=Path(sys.argv[2]).parent.parent/'include/swift'
old,new=include/'module.modulemap',include/'bridging.modulemap'
roots=[]
if old.is_file() and new.is_file() and 'module SwiftBridging' in old.read_text() and 'module SwiftBridging' in new.read_text():
    empty=build/'empty.modulemap';empty.write_text('// Duplicate legacy module masked for this build only.\n')
    roots=[{'type':'file','name':str(old),'external-contents':str(empty)}]
(build/'toolchain-overlay.json').write_text(json.dumps({'version':0,'roots':roots}))
PY
compile_sisyphus() {
    xcrun swiftc -swift-version 5 -O -target "$1-apple-macosx12.0" \
        -module-cache-path "$build_dir/clean-cache" -vfsoverlay "$build_dir/toolchain-overlay.json" \
        "$desktop_dir/Sources/Sisyphus.swift" -o "$2" \
        -framework AppKit -framework WebKit -framework Network -framework UniformTypeIdentifiers
}
executable="$app_dir/Contents/MacOS/Sisyphus"
if [[ -n "$release" ]]; then
    compile_sisyphus arm64 "$build_dir/arm64"
    compile_sisyphus x86_64 "$build_dir/x86_64"
    xcrun lipo -create "$build_dir/arm64" "$build_dir/x86_64" -output "$executable"
    xcrun lipo "$executable" -verify_arch arm64 x86_64
else
    compile_sisyphus arm64 "$executable"
fi
"$executable" --iconset "$build_dir/AppIcon.iconset"
python3 - "$project_dir" "$app_dir" "$build_dir" "$release" <<'PY'
from pathlib import Path
import plistlib,shutil,sys,json,struct
project,app,build=map(Path,sys.argv[1:4])
release=sys.argv[4]
icons=build/'AppIcon.iconset'
types=[('icp4','16x16'),('icp5','32x32'),('icp6','32x32@2x'),('ic07','128x128'),('ic08','256x256'),('ic09','512x512'),('ic10','512x512@2x'),('ic11','16x16@2x'),('ic12','32x32@2x'),('ic13','128x128@2x'),('ic14','256x256@2x')]
chunks=[]
for tag,name in types:
    png=(icons/f'icon_{name}.png').read_bytes()
    chunks.append(tag.encode()+struct.pack('>I',len(png)+8)+png)
body=b''.join(chunks)
(app/'Contents/Resources/AppIcon.icns').write_bytes(b'icns'+struct.pack('>I',len(body)+8)+body)
dest=app/'Contents/Resources/Game'
if dest.exists(): shutil.rmtree(dest)
ignore=shutil.ignore_patterns('.DS_Store','*.prompt.json','*.metadata.json','README.md','*.py') if release else None
shutil.copytree(project/'dist',dest,ignore=ignore)
version=json.loads((project/'package.json').read_text())['version']
if release and version!=release: raise SystemExit('Version changed during build')
info={'CFBundleExecutable':'Sisyphus','CFBundleIdentifier':'local.sisyphus.eternal-ascent','CFBundleName':'永恒之坡','CFBundleDisplayName':'永恒之坡','CFBundlePackageType':'APPL','CFBundleShortVersionString':version,'CFBundleVersion':version,'CFBundleIconFile':'AppIcon','LSMinimumSystemVersion':'12.0','NSHighResolutionCapable':True,'NSAppTransportSecurity':{'NSAllowsLocalNetworking':True}}
(app/'Contents/Info.plist').write_bytes(plistlib.dumps(info,sort_keys=False))
PY
codesign --force --deep --sign - "$app_dir"
if [[ -z "$release" ]]; then
    printf '%s\n' "$app_dir"
    exit 0
fi
codesign --verify --deep --strict --all-architectures "$app_dir"
ln -s /Applications "$build_dir/disk/Applications"
cat > "$build_dir/disk/安装与游玩.txt" <<GUIDE
永恒之坡  ·  macOS 离线版 $release

安装
1. 若安装过旧版，请先用「旅程 → 导出存档…」备份并退出旧版。
2. 在磁盘映像中把「永恒之坡」拖到「Applications（应用程序）」文件夹。
3. 复制完成后，推出磁盘映像，再从「应用程序」打开游戏。

系统与签名
适用于 Apple 芯片和 Intel Mac，最低系统目标为 macOS 12。
应用采用本地临时签名，未经 Apple 公证。若系统拦截，请保留安全设置，改用浏览器离线包。

第一次攀登
点击「推一把」开始。走满 20 步后可通过「旅程 → 进入桌宠模式」切换到桌宠。
点击「角色与巨石」换上奶娃，试试点它的肚子。选择「锤炼」可以升级。
点击桌宠山景可回到完整界面。桌宠与主画面共用进度，浏览器版的存档单独保存。
在桌宠附近移动鼠标，或在旅人身上来回轻抚。点旅人打招呼，点石头助推，点小兔看它跳起来。
山路分岔时，点小窗路牌选路。桌宠保留挂机进度与装备收集，网页试炼的战斗不会进入小窗。
点齿轮可关闭视线跟随或开启「偶尔打盹」。打盹时照常攀登，移动鼠标或轻点就会醒。
左下角可暂停和继续。关闭「自动换关」后，需点山景返回主界面，收下星火再出发。
累计 90 步解锁沿途打怪。飞石会自动出击，点山怪也能推石，金环亮起时命中可打出重击。
每五只遇到一位精英，击败它可以拿到装备碎片。同一种击败三次后，可以在「山怪志」里邀它同行。
点山怪名字或进入设置打开「山怪志」。在桌宠里，点齿轮可以查看图鉴或关闭战斗。
通过「旅程」菜单可以导入、导出 JSON 存档。导入会替换当前进度，请先备份。

离线运行
山景、角色、配乐、字体和地图均已内置，无需联网或登录。
首次点击或按空格后开始播放《山顶之约》配乐。可在设置中调节配乐音量和动作音效。
应用仅在本机 127.0.0.1 的 4188 端口提供资源，端口占用时请先确认没有重复运行。

素材与许可
Ma Shan Zheng 书法字体依 SIL Open Font License 1.1 提供。
地图使用 Natural Earth 公共领域数据，地貌仅作游戏示意。
在访达中右键点击应用，选择「显示包内容」。许可说明位于 Contents/Resources/Game 下的
fonts/MaShanZheng-OFL.txt 和 art/maps/SOURCES.md。
GUIDE
# Keep the helper's working directory outside Documents, too.
(
    cd "$build_dir"
    # Avoid hdiutil's copy helper stalling at the final step on recent macOS.
    if diskutil image create from --help 2>&1 | grep -q -- '--volumeName'; then
        diskutil image create from --format UDZO --volumeName "永恒之坡 $release" \
            "$build_dir/disk" "$build_dir/$image_name"
    else
        hdiutil create -quiet -srcfolder "$build_dir/disk" -volname "永恒之坡 $release" -fs HFS+ \
            -format UDZO -nospotlight -srcowners off "$build_dir/$image_name"
    fi
    hdiutil verify -quiet "$build_dir/$image_name"
)
cp -n "$build_dir/$image_name" "$output_dir/$image_name"
cmp -s "$build_dir/$image_name" "$output_dir/$image_name"
ditto "$app_dir" "$output_dir/永恒之坡.app"
codesign --verify --deep --strict --all-architectures "$output_dir/永恒之坡.app"
shasum -a 256 "$output_dir/$image_name"
