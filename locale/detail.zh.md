默认使用 Web 玻璃，安装独立插件后即可在「设置 → Liquid Glass」选择用户气泡的 Clear 或 Regular 材质。

## 安装

- **独立插件**：先打开一次官方桌面版，再退出。在终端运行下方命令，将路径换成你的 `.tgz` 安装包，然后重新打开应用。

  ```sh
  "/Applications/DeepSeek Harness.app/Contents/Resources/runtime/cli/bin/dsh" \
    plugin --profile desktop add "/path/to/local-dsh-liquid-glass-0.1.0.tgz"
  ```

- **原生玻璃版**：从 [GitHub Releases](https://github.com/iBobby-DSH-Plugins/dsh-liquid-glass/releases) 下载 DMG，将应用拖入「应用程序」。插件已内置，在设置中开启「优先使用原生玻璃」即可使用 AppKit。
