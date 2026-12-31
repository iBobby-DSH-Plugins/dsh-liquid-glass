# 液态玻璃

简体中文 · [English](https://github.com/iBobby-DSH-Plugins/dsh-liquid-glass/blob/main/README.en.md)

让消息气泡和悬浮面板透出下方的壁纸与文字，滚动时折射随之变化。

| 关闭 | Clear | Regular |
|---|---|---|
| ![off 用户气泡](https://raw.githubusercontent.com/iBobby-DSH-Plugins/dsh-liquid-glass/main/docs/images/off.webp) | ![clear 用户气泡](https://raw.githubusercontent.com/iBobby-DSH-Plugins/dsh-liquid-glass/main/docs/images/clear.webp) | ![regular 用户气泡](https://raw.githubusercontent.com/iBobby-DSH-Plugins/dsh-liquid-glass/main/docs/images/regular.webp) |

同一条消息，背景使用[昔涟主题](https://github.com/iBobby-DSH-Plugins/dsh-theme)。主题可选。

已验证 DSH 0.4.0-rc.2 的源码、自动化检查及隔离 Web 加载，尚未完成 Desktop 实测。

## 安装与使用

在 DSH Desktop 的「插件 → 添加插件 → Git 仓库」中粘贴以下地址，安装后完全退出并重新打开 DSH。

```text
https://github.com/iBobby-DSH-Plugins/dsh-liquid-glass.git
```

打开「插件 → 我的 → 液态玻璃 → 设置」，为用户气泡选择 Clear 或 Regular。使用 DSH 的「启用插件」或「停用插件」控制玻璃效果。浏览器无法保存材质时，设置页会提示该修改仅在当前页面生效。

## 哪些地方会变化？

- **Clear** 用于「新会话」按钮和右侧开始页卡片。
- **Regular** 用于目标、待办、消息队列等面板。气泡设置仅影响自己的消息。
- Chromium 支持实时折射。其他引擎回退到模糊或实色。减少透明度或增强对比度时，阅读区域使用实色。

[渲染说明](https://github.com/iBobby-DSH-Plugins/dsh-liquid-glass/blob/main/docs/web-glass.md)

## 来源与许可

iBobby 的原创代码和文档采用 [MITNC-1.0](LICENSE)。改编自 GANSGX/liquid-glass-css 的部分保留 [MIT 许可](https://github.com/iBobby-DSH-Plugins/dsh-liquid-glass/blob/main/THIRD-PARTY-NOTICES.txt)。
