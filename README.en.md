# Liquid Glass

[简体中文](README.md) · English

Add live refraction to chat bubbles and panels as text and wallpaper scroll beneath them.

| Off | Clear | Regular |
|---|---|---|
| ![off user bubble](https://raw.githubusercontent.com/iBobby-DSH-Plugins/dsh-liquid-glass/main/docs/images/off.webp) | ![clear user bubble](https://raw.githubusercontent.com/iBobby-DSH-Plugins/dsh-liquid-glass/main/docs/images/clear.webp) | ![regular user bubble](https://raw.githubusercontent.com/iBobby-DSH-Plugins/dsh-liquid-glass/main/docs/images/regular.webp) |

The same message over the optional [Cyrene theme](https://github.com/iBobby-DSH-Plugins/dsh-theme).

Both materials were tested on DSH 0.4.0-rc.1 Web. Installation and loading were checked in an isolated Web profile. Desktop testing is pending.

## Install and use

In DSH Desktop, open Plugins → Add plugin → Git repository and paste this URL. Quit and reopen DSH after installation.

```text
https://github.com/iBobby-DSH-Plugins/dsh-liquid-glass.git
```

Open Plugins → My plugins → Liquid Glass → Settings to switch your message bubbles between Clear and Regular. Use the DSH plugin enable or disable action to turn the effect on or off. If browser storage is unavailable, the settings page tells you that the material change applies only to this page.

## Where does it appear?

- **Clear** appears on New Session and the start cards in the right sidebar.
- **Regular** appears on goals, tasks and queued messages. The bubble preference only affects your own messages.
- Chromium supports live refraction. Other engines fall back to blur or solid colors. Reduced transparency or increased contrast gives reading areas a solid background.

[Rendering notes](https://github.com/iBobby-DSH-Plugins/dsh-liquid-glass/blob/main/docs/web-glass.md)

## Sources and licensing

Original code and documentation by iBobby use [MITNC-1.0](LICENSE). Material adapted from GANSGX/liquid-glass-css retains its [MIT license](https://github.com/iBobby-DSH-Plugins/dsh-liquid-glass/blob/main/THIRD-PARTY-NOTICES.txt).
