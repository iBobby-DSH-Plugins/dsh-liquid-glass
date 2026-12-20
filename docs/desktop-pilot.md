# 原生桌面版的本机安装与更新

默认的 Web 玻璃可以直接使用独立插件。需要 AppKit 时按下文安装原生版，再到「设置 → Liquid Glass」开启「优先使用原生玻璃」。

在自己的 Mac 上从官方 DMG 打包，再用 Finder 安装或替换应用。整个流程可在本机完成。生成的 App 使用临时签名，无需 Apple Developer Program 会员。

## 准备依赖

- Apple Silicon Mac，运行 macOS 26 或更新版本。
- Xcode Command Line Tools，提供 `clang` 和 macOS 26 或更新版本的 SDK。在终端运行 `xcode-select --install` 安装，完成后用 `xcrun --sdk macosx --show-sdk-version` 检查 SDK 版本。
- Node.js 和 npm。使用 Node.js 22.18 或更新的 22.x，或 Node.js 24.11 及以上。Node 安装需要包含 `node_api.h` 等头文件。
- `pnpm@10.28.2` 和 `@electron/asar@3.2.18`。下面的命令把这两个工具装到仓库自己的 `dist/local-tools`。

## 首次安装

先取得源码，并在仓库根目录运行后续命令。

```sh
git clone https://github.com/iBobby-DSH-Plugins/dsh-liquid-glass.git
cd dsh-liquid-glass

mkdir -p "$PWD/dist/local-tools"
npm install --prefix "$PWD/dist/local-tools" --no-save --no-audit --no-fund \
  pnpm@10.28.2 @electron/asar@3.2.18
```

在打包用的终端设置工具路径。以后换新终端时，重新执行这一段即可。若你的 Node 头文件安装在别处，把 `DSH_NODE_HEADERS` 改成包含 `node_api.h` 的目录。

```sh
export PATH="$PWD/dist/local-tools/node_modules/.bin:$PATH"
export DSH_ASAR_ROOT="$PWD/dist/local-tools/node_modules/@electron/asar"
export DSH_NODE_HEADERS="$(node -p 'require("node:path").resolve(process.execPath, "../../include/node")')"
test -f "$DSH_NODE_HEADERS/node_api.h"
```

运行下列命令，在 `dist/` 的新目录里生成并打开 DMG。脚本默认下载 `desktop/upstream.json` 固定的官方版本（当前为 `0.3.0-rc.2`），验签后使用仓库中已构建的 `lib/` 和本机编译的原生模块。

```sh
build_dir="$(mktemp -d "$PWD/dist/local.XXXXXX")"
dmg="$build_dir/DeepSeek Harness (Liquid Glass).dmg"
bash desktop/build-pilot-dmg.sh "$dmg" && open "$dmg"
```

在 Finder 中把镜像内的 `DeepSeek Harness.app` 拖到你的安装目录。想保留官方 App 时，可以把 Liquid Glass 安装到单独的目录，例如 `~/Applications/Liquid Glass/`，避免覆盖同名的官方 App。启动前先完全退出已运行的 DeepSeek Harness，两版默认共用官方数据目录和 `desktop` Profile。

## 从官方 App 的插件面板重打包

安装 [README](../README.md#安装独立插件) 中的独立插件，再将 ASAR 工具装到 Desktop Host 可发现的位置。这里也需要上文的 macOS、Node.js（含头文件）和 Xcode Command Line Tools。Homebrew 的 Node 通常可以自动找到。若使用版本管理器，可从已配置好 Node 的终端启动官方 App。

```sh
tools="$HOME/Library/Application Support/DSH Liquid Glass/tools"
mkdir -p "$tools"
npm install --prefix "$tools" --no-save --no-audit --no-fund @electron/asar@3.2.18
```

打开「插件 → Liquid Glass」详情页。受支持的官方 App 缺少原生玻璃接口时，会显示「重打包」。打包完成后 Finder 会打开临时目录，里面有新 App、Applications 快捷方式和一个文件名写有替换说明的空文件。如果原 App 安装在别处，目录还会提供「当前安装目录」快捷方式。

按 ⌘Q 完全退出后，在 Finder 中用新 App 替换原位置的官方 App，然后手动打开。确认正在运行的是这次打包并替换的副本后，插件会清理临时目录。尚未替换时，该目录会保留，稍后可在同一详情页点击「重新打开临时目录」。

## 在本机更新

1. 在源码仓库运行 `git pull --ff-only`，按上文设置工具路径，然后重新打包。每次生成新的 DMG，可以保留旧包用于回退。
2. 确认打包完成后完全退出 DeepSeek Harness（⌘Q）。打开新 DMG，把其中的 `DeepSeek Harness.app` 拖到原来的 Liquid Glass 安装目录，在 Finder 中选择「替换」。
3. 打开替换后的 App，在「关于」查看版本。安装步骤只替换应用文件，可以继续使用现有会话和 Profile。

官方发出新版本时，以仓库适配后的 `desktop/upstream.json` 为准。已经下载匹配版本的官方 DMG 时，可以在输出路径后加上该官方 DMG 的绝对路径，避免再次下载。

```sh
build_dir="$(mktemp -d "$PWD/dist/local.XXXXXX")"
bash desktop/build-pilot-dmg.sh "$build_dir/DeepSeek Harness (Liquid Glass).dmg" "/absolute/path/to/official.dmg"
```

## 开发与测试

修改过插件源码时，先运行 `pnpm install --frozen-lockfile` 和 `pnpm build:runtime`，然后打包。手里已有匹配版本的官方 App 时，也可直接生成新的 `.app`。

```sh
pnpm install --frozen-lockfile
pnpm build:runtime
bash desktop/build-pilot.sh "/Applications/DeepSeek Harness.app" "/absolute/path/DeepSeek Harness.app"
```

第三个参数可选，指定已构建的昔涟主题目录，便于并装对比。此命令编译 AppKit 模块、接入 Electron 桥接，并把插件嵌入 App。App 拿到单实例锁后加载内嵌插件，保留 Profile 中已有配置。

开启原生优先后，可见窗口在前台和后台都保留 AppKit 玻璃、侧栏与聊天壁纸以及插件页分段控件。窗口失去键盘焦点时，原生 Clear 视图就地改用 Regular。重新获得焦点时，每个视图恢复当前请求的材质。这个过程不改写用户设置，也不切换到 Web。系统仍会调整非活跃窗口的亮度。网页隐藏或关闭玻璃时释放原生表面。桥接不可用时回退到 Web，桥接出错后可在下次窗口激活时重试。开启高对比度或减少透明度时，Web 玻璃使用不透明底色。「设置 → Liquid Glass」可选择用户气泡的 **Clear** 或 **Regular**，也可同时关闭 Web 和原生玻璃。

使用隔离 Profile 和本地模拟模型时，从终端显式启动测试模式。

```sh
DSH_GLASS_PILOT_TEST=1 "/path/to/DeepSeek Harness.app/Contents/MacOS/DeepSeek Harness"
```

测试模式默认使用 `~/Library/Application Support/DSH Liquid Glass Pilot`。可用 `DSH_GLASS_PILOT_STATE` 指定独立测试目录。

普通控件用 `glassTarget({selector, material: 'regular', hover: true})` 注册即可。默认材质是 Clear。原生目标、Web 折射与回退样式从同一声明生成。桌面桥接根据实际 DOM 位置选择背景，侧栏与对话区保留各自的壁纸处理。独立布局区域可直接使用纯色背景，嵌套的圆角卡片保留自身颜色。只有 AppKit 确认接管的控件才撤下 Web 玻璃。

独立面板的主题可以在壁纸容器上设置 `--dsh-glass-cover-image`（单个 CSS `url()`）、`--dsh-glass-cover-opacity`（0 到 1）和 `--dsh-glass-cover-blur`（0–40 px），并用相同的值在 `::before` 居中铺满壁纸。原生桥接把图片与主题基础底色合成，按原图比例交给 AppKit。缩放和调节模糊时只更新图层尺寸或滤镜，复用已上传的图片。接管后容器带有 `data-dsh-native-wallpaper="cover"`，此时隐藏 Web 端的同一张壁纸。关闭玻璃或退回 Web 后移除该标记。

原生模式每帧最多提交 20 个玻璃区域和 12 个背景。菜单和悬停控件优先。超出预算、无法还原的复杂背景、无法安全裁剪的重叠层和布局动画期间受影响的控件保留 Web 绘制。桥接异常时恢复 Web，窗口重新聚焦后重试。桌面层负责追踪原生状态、切换、裁剪和绘制。修改控件规则可单独构建插件。分发更新后的内嵌版本时需要重打包并签名桌面 App。

在原生优先模式下，DSH 标准 `Menu` 使用 `portal` 显示在窗口层时，会应用原生 Regular 玻璃并继承菜单主题色。鼠标悬停、键盘聚焦或使用填色表示选中的菜单项使用原生 Clear 玻璃。高亮继承主题的普通或危险操作色，根据菜单底色在深底上提亮、在浅底上压暗，并按文字对比度限制强度。菜单选项和交互由 DSH 负责。原生不可用或无法安全露出原生底层时，标准菜单在自己的背景层使用 Web 玻璃，保留子菜单的定位。并排子菜单可同时使用原生玻璃，重叠时退回 Web。

主题可继承 DSH 默认配色，或为插件提供 `--dsh-glass-fill`、`--dsh-glass-light`、`--dsh-glass-fallback`、`--dsh-glass-edge`。原生侧栏的可选壁纸信息为 `--dsh-glass-sidebar-picture` 与 `--dsh-glass-sidebar-scrim`。

## 本机开发版

用已支持的官方 App 作为输入，构建只带原生玻璃桥接的开发版。开发版沿用默认的 `~/.dsh/profiles/desktop`，与其他使用这个 Profile 的桌面版轮流启动。将开发版 App 放在插件源码目录之外，以便 DSH 通过链接加载源码。

```sh
DEV_APP="/path/outside/plugin-checkout/DeepSeek Harness (Liquid Glass Dev).app"
bash desktop/build-pilot.sh --no-embedded-plugins "/path/to/official/DeepSeek Harness.app" "$DEV_APP"
```

如需直连插件源码，先退出正在运行的 DeepSeek Harness，在插件仓库根目录运行：

```sh
pnpm install --frozen-lockfile
pnpm build:runtime
"$DEV_APP/Contents/Resources/runtime/cli/bin/dsh" plugin --profile desktop add "link:$PWD"
open "$DEV_APP"
```

日常改动插件后重新运行 `pnpm build:runtime` 并重启开发版。改动原生桥接或 AppKit 绘制时，重新构建开发版 App。

### Web 玻璃的采样和校准

默认模式下插件只注册 Web 表面，当前桌面桥接在收到原生目标后才连接。Chromium 的 `backdrop-filter` 对玻璃后方的实时内容应用 SVG 滤镜。Clear 保留细节，Regular 在当前主题下混合细节和大范围模糊。前景文字用主题底色衬托，保持原有布局和点击区域。

`src/glass-optics.ts` 在几何尺寸变化时生成位移图，水平位移存入中性灰，垂直位移存入 alpha，避免色域转换混合两个方向。`src/glass-refraction.tsx` 在取样前把 alpha 的中点从 `128/255` 校正到 `0.5`，再按材质处理折射与边缘高光。高光使用单独的窄贴图。滚动时复用相同尺寸、圆角和材质的贴图，竖向预热范围为视口上下各 240 CSS 像素。系统要求减少透明度或提高对比度时释放滤镜。

### Web 玻璃校准验收

在同一台显示器、相同窗口焦点和底图下，截取 Apple Clear、Web Clear、Apple Regular、Web Regular。保留 HDR 原图，并将同一帧统一映射到 SDR，避免普通截图把超过 SDR 白位的高光压成一片白。

- 按底图和材质记录 Web 相对原生的亮度、背景对比度和饱和度绝对差。亮度以 SDR 白位为 `1.0`，饱和度用 `100 × OKLCH C / L`，按相同坐标分别对浅紫区和暖高光区取样，避开文字和边框。
- 圆角用横纵条纹分别估算二维位移，单列出现问题的角和直边；顶部高光按距上缘的距离比较亮度剖面、峰值和半高宽。局部问题单独验收。
- 分别记录高光触及 SDR 白位的比例、高光区的亮度跨度（P90 减 P10）和文字对比度。校准高光曲线时保留 SDR 白端点，再复测局部亮度和色彩差值。目视对照用来选择下一轮参数，验收看采样数据。

## GitHub Actions

[Official macOS DMG](../.github/workflows/official-dmg.yml) 每天在 Edmonton 时间 09:17 检查 DeepSeek 官网的 Apple Silicon DMG。它使用文件名、ETag 和大小识别安装包。新包通过验签、插件检查和重打包后，默认分支上的工作流会自动在 [GitHub Releases](https://github.com/iBobby-DSH-Plugins/dsh-liquid-glass/releases) 发布临时签名的测试 DMG、上游元数据和 SHA-256 校验值。已发布的安装包会跳过构建。若官网版本与 `desktop/upstream.json` 的已支持版本不同，本次运行会报告版本并等待适配。

可以手动运行该工作流并强制生成测试产物。默认 runner 是 `xcode-27`，也可手动选择 `macos-26`。运行页面的 Artifacts 还包含实测通过的插件 `.tgz`，保留 30 天。

## 侧栏动画与长会话

DSH 的窗口网格在展开、收起和拖拽时持续改变列宽。桥接跟随宿主的实际几何位置，保留可见的原生玻璃。独立控件的淡入、位移和遮挡仍按实际可见性检查。左栏可批处理的玻璃放在 `NSGlassEffectContainerView` 中，间距为零。菜单和正文浮层保留各自的裁剪及层级。

完整可见的侧栏行可以加入玻璃容器。部分可见时，玻璃切回外层并由滚动区域裁切。切换父视图前调用 `removeFromSuperview`，让 AppKit 解除原容器的成员关系，避免行被移除后原容器仍尝试布局。可在有图形会话的 Mac 上运行以下回归测试，覆盖跨容器切换、移除及下一轮布局。先按上文设置 `DSH_NODE_HEADERS`。

```sh
test_dir="$(mktemp -d)"
xcrun clang -fobjc-arc -O2 -undefined dynamic_lookup -mmacosx-version-min=26.0 \
  -framework AppKit -framework QuartzCore -framework CoreImage \
  -I"$DSH_NODE_HEADERS" test/sidebar-glass.m -o "$test_dir/sidebar-glass" &&
  "$test_dir/sidebar-glass"
```

Web 折射在列宽变化期间复用位移图，按控件的当前像素尺寸更新 SVG，结束时再校准边缘。背景仍参与实时采样。离可视区较远的历史消息按首次离开时测得的高度占位，浏览器可以跳过其内部排版。回到附近时移除占位，交还宿主排版。

检查性能时应分别记录短会话和含表格的长会话，分开展开与收起，确认原生标记在动画期间是否保留。还要检查滚回历史消息和返回底部的位置。仅重载插件不会更新 App 内的原生桥接。

## Apple Liquid Glass 参考资料

- [Adopting Liquid Glass](https://developer.apple.com/documentation/technologyoverviews/adopting-liquid-glass) 和 [HIG · Materials](https://developer.apple.com/design/human-interface-guidelines/materials) 用于核对系统控件、内容层级、可读性与辅助功能。
- [WWDC25 · Meet Liquid Glass](https://developer.apple.com/videos/play/wwdc2025/219/) 演示动态背景、交互反馈及材质选择。Regular 适合复杂背景。Clear 需要足够的对比度。Apple 建议避免叠放玻璃和混用两种材质。
- [WWDC25 · Build an AppKit app with the new design](https://developer.apple.com/videos/play/wwdc2025/310/) 演示自定义玻璃、布局变化以及同组视图共享采样。排查移动、缩放和相邻按钮融合时可回看容器示例。
- [NSGlassEffectView](https://developer.apple.com/documentation/appkit/nsglasseffectview) 和 [tintColor](https://developer.apple.com/documentation/appkit/nsglasseffectview/tintcolor) 对应原生材质、圆角和着色。
- [NSGlassEffectContainerView](https://developer.apple.com/documentation/appkit/nsglasseffectcontainerview) 用于同一逻辑组。间距影响相邻轮廓的融合，需保持独立轮廓的嵌套按钮单独绘制。
- [Applying Liquid Glass to custom views](https://developer.apple.com/documentation/swiftui/applying-liquid-glass-to-custom-views) 是 SwiftUI 的容器和形状过渡示例，供对照 AppKit 实现。

### 输入框和内嵌菜单

以下是 DSH 的 Electron 适配。AppKit 位于 Chromium 下方。输入框保留原有底色，只在原生按钮所在区域露出底层。内嵌菜单保留 DOM 位置、键盘选择和滚动，仅裁掉背后的内容。窗口级菜单仍裁剪应用外壳。菜单沿用项目现有的 Regular 面板和 Clear 高亮行搭配，这是项目的视觉取舍。桥接不可用或背景无法安全分离时恢复 Web 绘制。
