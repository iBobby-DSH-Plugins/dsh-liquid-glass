# DSH Liquid Glass

DeepSeek Harness 的外观插件。默认用 Web 绘制 Clear 和 Regular 玻璃，直接采样下层壁纸和文字。前景文字独立绘制。安装独立插件即可使用，官方桌面版无需重打包。

右侧「开始」页的工具卡片和「新会话」一样常驻 Clear 玻璃，悬停时提亮。终端的 Shell 选择按钮有独立的悬停反馈。右栏立绘也参与折射。

「用户气泡玻璃」只控制自己的消息。待办事项、目标、消息队列、展开的独立思考标题、回到底部按钮及停靠的会话面板固定使用 Regular。工作步骤摘要和上下文压缩记录始终使用 DSH 原有样式。会话面板浮在正文上或正在滑动时使用 DSH 原有背景。系统开启减少透明度或增强对比度时，阅读区域使用实色背景。

## 兼容性

本版使用 DSH 0.3.0-rc.2 的官方 CLI 和隔离 Profile 验证安装、Host 和 Web Client 加载。在 macOS 27.0.1 的独立 Electron 44.11.5 窗口中对照 AppKit 测量了两种 Web 材质。Chromium 支持实时折射，其他引擎使用 CSS 模糊或实色回退。

独立插件保留 DSH 0.3.0-rc.1 的安装支持。原生桥接重打包需要官方 0.3.0-rc.2 客户端。使用本地目录或 `.tgz` 安装的独立插件可以单独更新。内嵌插件跟随客户端更新。

## 安装独立插件

准备预构建的 `local-dsh-liquid-glass-0.1.0.tgz`。如果手上只有源码仓库，在仓库里运行 `npm pack` 即可把 Git 中的预构建文件打成安装包。

首次使用时，先打开官方 DeepSeek Harness Desktop，让它初始化 `desktop` Profile。完全退出应用后，用应用自带的 CLI 安装。应用或安装包放在其他目录时替换对应路径。

```sh
"/Applications/DeepSeek Harness.app/Contents/Resources/runtime/cli/bin/dsh" \
  plugin --profile desktop add "/absolute/path/to/local-dsh-liquid-glass-0.1.0.tgz"
```

重新打开 DeepSeek Harness 后，可在「设置 → Liquid Glass」关闭或开启玻璃效果。有原生桥接的客户端可手动开启「优先使用原生玻璃」，让 AppKit 接管支持的控件。应用自带运行所需的工具，安装插件无需系统 Node.js 或编译。源码和分发包的第三方许可见 [THIRD-PARTY-NOTICES.txt](./THIRD-PARTY-NOTICES.txt)。

## 从源码维护

构建工具要求 Node.js 22.18 及以上的 22.x，或 Node.js 24.11 及以上，以及 pnpm 10.28.2。源码改动后执行以下命令。

```sh
pnpm install --frozen-lockfile
pnpm build:runtime
pnpm check
```

`pnpm check:dist` 会在临时目录重建并比较所有运行文件、检查实际 `.tgz`，然后使用隔离的 Profile 验证安装、Host 加载和 Web Client 渲染。`pnpm check` 一并运行类型检查和单元测试。这两个命令需要 macOS、官方 DSH Desktop `0.3.0-rc.2`、Chrome 和本地回环连接。可用 `DSH_GLASS_STOCK_APP` 指定官方 `.app`，用 `DSH_GLASS_CHROME` 指定 Chrome 可执行文件。也可以单独执行 `pnpm typecheck` 和 `pnpm test`。

原生玻璃版可以在本机从官方 DMG 打包。也可以在官方 App 的「插件 → Liquid Glass」详情页发起重打包。所需依赖和手动重启步骤见源码仓库的 `docs/desktop-pilot.md`。
