# Web 玻璃

插件只通过 Web 绘制 Liquid Glass。Chromium 的 `backdrop-filter` 对玻璃后方的实时内容应用 SVG 滤镜。Clear 保留细节，Regular 在当前主题下混合细节和大范围模糊。前景文字沿用主题颜色，不另加描边，保持原有布局和点击区域。

## 采样与贴图

`src/glass-optics.ts` 在几何尺寸变化时生成位移图，水平位移存入中性灰，垂直位移存入 alpha，避免色域转换混合两个方向。`src/glass-refraction.tsx` 在取样前把 alpha 的中点从 `128/255` 校正到 `0.5`，再按材质处理折射与边缘高光。高光使用单独的窄贴图。滚动时复用相同尺寸、圆角和材质的贴图，竖向预热范围为视口上下各 240 CSS 像素。系统要求减少透明度或提高对比度时释放滤镜。

`src/web-refraction.tsx` 只给可见或悬停的目标分配贴图，并使用 IntersectionObserver 预热附近的目标。副作用在组件卸载时移除，目标被替换或被过滤时释放属性。

## 校准验收

在同一台显示器、相同窗口焦点和底图下，截取 Apple Clear、Web Clear、Apple Regular、Web Regular。保留 HDR 原图，并将同一帧统一映射到 SDR，避免普通截图把超过 SDR 白位的高光压成一片白。

- 按底图和材质记录 Web 相对 Apple 的亮度、背景对比度和饱和度绝对差。亮度以 SDR 白位为 `1.0`，饱和度用 `100 × OKLCH C / L`，按相同坐标分别对浅紫区和暖高光区取样，避开文字和边框。
- 圆角用横纵条纹分别估算二维位移，单列出现问题的角和直边；顶部高光按距上缘的距离比较亮度剖面、峰值和半高宽。局部问题单独验收。
- 分别记录高光触及 SDR 白位的比例、高光区的亮度跨度（P90 减 P10）和文字对比度。校准高光曲线时保留 SDR 白端点，再复测局部亮度和色彩差值。目视对照用来选择下一轮参数，验收看采样数据。

## 侧栏动画与长会话

Web 折射在列宽变化期间复用位移图，按控件的当前像素尺寸更新 SVG，结束时再校准边缘。背景仍参与实时采样。离可视区较远的历史消息按首次离开时测得的高度占位，浏览器可以跳过其内部排版。回到附近时移除占位，交还宿主排版。

检查性能时应分别记录短会话和含表格的长会话，分开展开与收起。还要检查滚回历史消息和返回底部的位置。

## 参考资料

- [Adopting Liquid Glass](https://developer.apple.com/documentation/technologyoverviews/adopting-liquid-glass) 与 [HIG · Materials](https://developer.apple.com/documentation/design/human-interface-guidelines/materials) 用于核对控件层级、可读性与辅助功能。
- [WWDC25 · Meet Liquid Glass](https://developer.apple.com/videos/play/wwdc2025/219/) 说明动态背景、交互反馈及材质选择。
