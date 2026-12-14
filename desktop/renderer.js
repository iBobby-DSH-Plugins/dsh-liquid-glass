(() => {
  const bridge = window.dshGlassPilot;
  if (!bridge || document.getElementById('dsh-glass-pilot-style')) return;
  const pluginSelector = 'style[data-dsh-liquid-glass]';
  const targetAttribute = 'data-dsh-native-targets';
  const nativeTabsAttribute = 'data-dsh-native-segments';
  const pluginTabsSelector = '[data-plugin-panel] [data-plugin-bar]:not([data-measuring]) [data-plugin-header-part="tabs"] > [role="tablist"]';
  const pluginBarSelector = '[data-plugin-panel] [data-plugin-bar]:not([data-measuring]):has([data-plugin-toolbar]:not([hidden]))';
  const pluginPanelSelector = '[data-plugin-panel]:has([data-plugin-body])';
  const stickyPluginHeaderSelector = '[data-plugin-bar][data-natural] > header[data-window-drag]';
  const pinnedPluginListAttribute = 'data-dsh-pinned-plugin-list';
  const pinnedPluginBody = `[data-plugin-body][${pinnedPluginListAttribute}]`;
  const pinnedPluginBar = `${pinnedPluginBody} > [data-plugin-bar][data-natural]`;
  const menuBackingAttribute = 'data-dsh-native-menu-backing';
  const webWallpaperAttributes = {
    sidebar: 'data-dsh-web-sidebar-wallpaper',
    chat: 'data-dsh-web-chat-wallpaper',
  };
  const menuCutoutAttribute = 'data-dsh-native-menu-cutout';
  const shellSelector = '[class$="_frame"]:has(> [class$="_sidebarCol"], > [class$="_centerCol"])';
  const inlineMenu = '[data-composer-overlay] [data-trigger-menu][data-menu-material]';
  const menuSurfaceSelector = inlineMenu + ', :is(body, body > [data-document-portal]) > [data-menu-material]:is([role="menu"]:is([data-anchor-side], [data-submenu-layout="side"]), [data-model-menu]:is([role="menu"], [role="group"])):not([aria-hidden="true"], [data-menu-phase="dismiss"], [data-menu-phase="replace"])';
  const menuItemSelector = 'button[role="menuitem"]:not(:disabled, [aria-disabled="true"])';
  const menuSelectedFill = '[class~="selectedFill"], [class$="_selectedFill"], [class*="_selectedFill "], [class^="_selectedFill_"], [class*=" _selectedFill_"]';
  const menuDanger = '[class~="danger"], [class$="_danger"], [class*="_danger "], [class^="_danger_"], [class*=" _danger_"]';
  const centerSelector = '[class$="_centerCol"]';
  const conversationHeaderSelector = `${centerSelector} header[data-window-drag]:has([data-conversation-header-corner])`;
  const paneSelectors = {
    sidebar: '[class$="_frame"] > [class$="_sidebarCol"]',
    chat: '[data-conversation-region="chat"][data-content-phase="active"]',
  };
  const effectAttributes = new Set([
    'data-dsh-native-glass', 'data-dsh-native-covered', 'data-dsh-native-fill', 'data-dsh-native-wallpaper',
    'data-dsh-bubble-lens', 'data-dsh-sidebar-lens', nativeTabsAttribute,
    'data-dsh-lens-layer', menuBackingAttribute, menuCutoutAttribute, pinnedPluginListAttribute, ...Object.values(webWallpaperAttributes),
  ]);
  let targetSource = null;
  let targets = [];
  const accessibility = matchMedia('(prefers-reduced-transparency: reduce), (prefers-contrast: more)');
  const hoverMedia = matchMedia('(hover: hover)');
  const style = document.createElement('style');
  style.id = 'dsh-glass-pilot-style';
  style.textContent = `
    [data-dsh-native-segments] { background: transparent !important; }
    [data-dsh-native-segments] > * { opacity: 0 !important; }
    [data-dsh-native-segments]:has(> [role="tab"]:focus-visible) {
      outline: 2px solid var(--dsw-alias-label-primary, Highlight);
      outline-offset: 2px;
    }
    body [data-dsh-native-covered] { clip-path: inset(50%) !important; }
    body [data-dsh-native-fill] { background-color: transparent !important; }
    body [class$="_frame"] > [data-dsh-native-wallpaper="sidebar"] { background: transparent !important; }
    body [class$="_frame"] > [${webWallpaperAttributes.sidebar}]:not([data-dsh-native-wallpaper]) {
      background: var(--dsh-web-sidebar-wallpaper) left top / 100% 100% no-repeat transparent !important;
    }
    [${webWallpaperAttributes.chat}]:not([data-dsh-native-wallpaper]) {
      background: var(--dsh-web-chat-wallpaper) center / cover no-repeat border-box !important;
    }
    [${webWallpaperAttributes.chat}]:not([data-dsh-native-wallpaper])::before,
    [${webWallpaperAttributes.chat}]:not([data-dsh-native-wallpaper])::after,
    [data-dsh-native-wallpaper="chat"]::before,
    [data-dsh-native-wallpaper="plugins"]:not([data-scrolled])::before,
    [data-dsh-native-wallpaper="chat"]::after { opacity: 0 !important; }
    [data-plugin-panel]:has(> ${pinnedPluginBody}) { position: relative; }
    [data-plugin-panel] > ${pinnedPluginBody} {
      position: static;
      /* DSH includes 8px of breathing room in its compact header scroll padding. */
      --dsh-plugin-compact-height: calc(var(--plugin-header-scroll-padding) - 8px);
      margin-top: var(--dsh-plugin-compact-height);
      scroll-padding-top: 8px;
    }
    ${pinnedPluginBody}::before {
      content: '';
      flex: none;
      height: max(0px, calc(var(--dsh-plugin-rest-height) - var(--dsh-plugin-compact-height)));
    }
    ${pinnedPluginBar} {
      /* The positioned panel owns the header. Only the list is clipped by the scroller. */
      position: absolute;
      inset: 0 0 auto;
      width: 100%;
      margin-inline: 0;
    }
    ${pinnedPluginBar}[data-dsh-native-wallpaper="plugins"][data-scrolled]:has([data-plugin-toolbar] [data-dsh-native-glass])::before {
      opacity: 0 !important;
    }
    body [data-dsh-native-glass] {
      /* Place the tint above the native material and below DOM content. */
      background: rgb(0 0 0 / 12%) !important;
      border-color: transparent !important;
      box-shadow: none !important;
      -webkit-backdrop-filter: none !important;
      backdrop-filter: none !important;
    }
    [data-dsh-native-menu-backing],
    [data-dsh-native-glass][data-menu-material] > :first-child[aria-hidden="true"] { visibility: hidden !important; }
    body [data-dsh-native-glass][data-menu-material] { background: transparent !important; }
    body [data-dsh-native-glass][data-menu-material] button:is([role="menuitem"], [role="menuitemradio"], [role="option"])[data-dsh-native-glass] {
      background: transparent !important;
    }
    [data-dsh-lens-layer="content"] { clip-path: var(--dsh-lens-path) !important; }
    body [data-dsh-lens-layer="card"] { background-color: transparent !important; isolation: isolate; }
    body [data-dsh-lens-layer="seat"] { background-size: 0 0 !important; }
    body :is([data-dsh-lens-layer="card"], [data-dsh-lens-layer="seat"])::before {
      content: ""; position: absolute; inset: 0; z-index: -1; pointer-events: none;
      border-radius: inherit; clip-path: var(--dsh-lens-path);
      background: var(--dsh-card-color);
    }
    body [data-dsh-lens-layer="seat"]::before { background-image: inherit; }
    [data-dsh-native-menu-cutout] { clip-path: var(--dsh-native-menu-cutout); }
  `;
  document.head.append(style);

  let enabled = false;
  let focused = false;
  let focusVersion = 0;
  let presentationVersion = 0;
  let nativePresentationVersion = -1;
  let waitingForWebPaint = false;
  let frame = 0;
  let pending = false;
  let dirty = false;
  let count = 0;
  let previous = '';
  let decorated = new Set();
  let marked = [];
  let installedPanes = new Map();
  const wallpaperCache = new Map();
  const webWallpapers = new Map();
  const ids = new WeakMap();
  const observed = new Set();
  const chatWindows = new Map();
  let refreshChatMembers = true;
  let chatGeometry = new WeakMap();
  let chatViewport = '';
  let pointerPosition;
  let pointerUpdateQueued = false;
  let hoverRevision = 0;
  let nativeTabs = null;
  let nativeMenus = null;
  let installedWithoutPanes = false;
  let tabsKey = 0;
  let resolutionQuery;
  let observedPixelRatio;
  const resize = new ResizeObserver(schedule);
  let motionLayout;
  function movingLayout() {
    return motionLayout?.isConnected &&
      (motionLayout.hasAttribute('data-animating') || motionLayout.hasAttribute('data-dragging'));
  }
  resize.observe(document.body);
  const chatResize = new ResizeObserver(() => {
    // The new chat bounds are available now. Waiting for another animation
    // frame would let Chromium expose the old AppKit edge during a drag.
    chatGeometry = new WeakMap();
    if (frame) cancelAnimationFrame(frame);
    void update();
  });
  let observedChat;
  let pinnedBar;
  let pinnedBody;
  function updatePluginListInset() {
    if (!pinnedBar) return;
    const styles = getComputedStyle(pinnedBar);
    const restHeight = parseFloat(styles.getPropertyValue('--plugin-header-rest-height'));
    const compactHeight = parseFloat(styles.getPropertyValue('--plugin-header-compact-height'));
    if (!(compactHeight > 0 && restHeight >= compactHeight)) return;
    const height = `${restHeight}px`;
    if (pinnedBody.style.getPropertyValue('--dsh-plugin-rest-height') !== height) {
      pinnedBody.style.setProperty('--dsh-plugin-rest-height', height);
    }
    if (!pinnedBody.hasAttribute(pinnedPluginListAttribute)) pinnedBody.setAttribute(pinnedPluginListAttribute, '');
  }
  const pluginBarResize = new ResizeObserver(updatePluginListInset);

  function syncPluginListInset() {
    const bar = enabled && targets.some(rule => rule.scope === 'plugins')
      ? document.querySelector('[data-plugin-panel] > [data-plugin-body] > [data-plugin-bar][data-natural]')
      : null;
    if (bar === pinnedBar) return;
    if (pinnedBar) {
      pluginBarResize.unobserve(pinnedBar);
      pinnedBody.removeAttribute(pinnedPluginListAttribute);
      pinnedBody.style.removeProperty('--dsh-plugin-rest-height');
    }
    pinnedBar = bar;
    pinnedBody = bar?.parentElement;
    if (pinnedBar) {
      updatePluginListInset();
      pluginBarResize.observe(pinnedBar);
    }
  }

  function shouldUseNative() {
    return enabled && targets.length > 0 && focused && !accessibility.matches && document.visibilityState === 'visible';
  }

  function afterPaint() {
    return new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  }

  function presentationChanged() {
    const version = ++presentationVersion;
    previous = '';
    if (shouldUseNative()) {
      waitingForWebPaint = false;
      schedule();
      return;
    }
    clearPluginTabs();

    const needsHandoff = decorated.size > 0 || marked.length > 0 || waitingForWebPaint;
    syncWebWallpapers();
    synchronizeDecoration(new Set());
    // Reveal the prepared wallpapers in Chromium in the same paint as Web glass.
    // Keep the native backing until Chromium has had a chance to draw both.
    markPanes([]);
    if (!needsHandoff) {
      schedule();
      return;
    }

    // Keep AppKit's backing available until the restored Web paint can cover it.
    waitingForWebPaint = true;
    void afterPaint().then(() => {
      if (version !== presentationVersion) return;
      waitingForWebPaint = false;
      schedule();
    });
  }

  function focusChanged(value) {
    ++focusVersion;
    focused = value;
    // A failed IPC transaction restores Web paint. Retry on the next focus
    // boundary instead of spinning or disabling this window permanently.
    if (focused && !enabled) {
      void bridge.available().then(available => {
        if (available && focused && !enabled) {
          enabled = true;
          presentationChanged();
        }
      }).catch(() => {});
    }
    pointerPosition = undefined;
    presentationChanged();
  }

  function schedule() {
    chatGeometry = new WeakMap();
    queueUpdate();
  }

  function queueUpdate() {
    if (!frame) frame = requestAnimationFrame(update);
  }

  function updatePointer() {
    hoverRevision++;
    if (!shouldUseNative() || !hoverMedia.matches || pointerUpdateQueued) return;
    if (!nativeMenus && !installedPanes.size) {
      queueUpdate();
      return;
    }
    // Handoff inside this input turn so Chromium and AppKit can paint the same hover state.
    pointerUpdateQueued = true;
    queueMicrotask(() => {
      pointerUpdateQueued = false;
      if (!shouldUseNative()) return;
      if (frame) cancelAnimationFrame(frame);
      void update();
    });
  }

  function clearPluginTabs() {
    if (!nativeTabs) return;
    nativeTabs.element.removeAttribute(nativeTabsAttribute);
    nativeTabs = null;
    try { bridge.setPluginTabs(null); } catch { /* The original tab list is already visible. */ }
  }

  function syncPluginTabs(allowNative, menus) {
    if (!allowNative || !bridge.setPluginTabs || !document.querySelector(`${pluginSelector}[data-dsh-plugin-tabs]`)) {
      clearPluginTabs();
      return;
    }
    const element = document.querySelector(pluginTabsSelector);
    if (element && menus.length && overlapsAnyMenu(element.getBoundingClientRect(), menus)) {
      clearPluginTabs();
      return;
    }
    const geometry = element && visibleFrame(element, '', 'plugin-tabs', 'clear');
    if (!geometry) {
      clearPluginTabs();
      return;
    }
    const {x, y, w, h, clip, dark, radius: trackRadius} = geometry;
    // AppKit cannot inherit Chromium's clip-path on the sticky header.
    const header = element.closest(stickyPluginHeaderSelector)?.getBoundingClientRect();
    if (x < clip.x || y < clip.y || x + w > clip.x + clip.w + 0.5 || y + h > clip.y + clip.h + 0.5 ||
        (header && (x < header.left - 0.5 || y < header.top - 0.5 ||
          x + w > header.right + 0.5 || y + h > header.bottom + 0.5))) {
      clearPluginTabs();
      return;
    }
    const buttons = Array.from(element.querySelectorAll(':scope > button[role="tab"]'));
    const indicator = element.querySelector(':scope > span[aria-hidden="true"]');
    if (!indicator || buttons.length < 2 || buttons.some(button => button.matches(':disabled, [aria-disabled="true"]'))) {
      clearPluginTabs();
      return;
    }
    if (element !== nativeTabs?.element) clearPluginTabs();
    const key = nativeTabs?.key ?? ++tabsKey;
    const labels = buttons.map(button => button.textContent.trim());
    const selected = buttons.findIndex(button => button.getAttribute('aria-selected') === 'true');
    const selectedRadius = parseFloat(getComputedStyle(indicator).borderTopLeftRadius);
    const inset = parseFloat(getComputedStyle(element).paddingTop);
    const request = {key, labels, selected, dark, x, y, w, h, trackRadius, selectedRadius, inset};
    const signature = JSON.stringify(request);
    if (signature === nativeTabs?.signature) return;
    try {
      if (bridge.setPluginTabs(request)) {
        nativeTabs = {element, key, signature};
        element.setAttribute(nativeTabsAttribute, '');
        return;
      }
    } catch { /* Restore the original control when the native side is unavailable. */ }
    clearPluginTabs();
  }

  function hoveredElements() {
    if (!hoverMedia.matches || !targets.some(rule => rule.hover)) return [];
    // Use hit testing so scroll can change the hovered row without a mouse move.
    if (pointerPosition === null) return [];
    if (!pointerPosition) return document.documentElement.matches(':hover') ? Array.from(document.querySelectorAll(':hover')) : [];
    const elements = [];
    for (let element = document.elementFromPoint(...pointerPosition); element; element = element.parentElement) {
      elements.push(element);
    }
    return elements;
  }

  // Register membership when the DOM changes. Scroll updates measure only
  // intersecting targets and up to five neighbours in either direction.
  function chatWindow(root, selector) {
    let group = chatWindows.get(selector);
    if (!group) {
      const visible = new Set();
      const observer = new IntersectionObserver(changes => {
        for (const {target, isIntersecting} of changes) {
          if (isIntersecting && group.indices.has(target)) visible.add(target);
          else visible.delete(target);
        }
        schedule();
      });
      group = {root: null, elements: [], indices: new Map(), visible, observer};
      chatWindows.set(selector, group);
    }
    if (refreshChatMembers || root !== group.root) {
      const elements = Array.from(root.querySelectorAll(selector));
      const indices = new Map(elements.map((element, i) => [element, i]));
      for (const element of group.elements) {
        if (!indices.has(element)) {
          group.observer.unobserve(element);
          group.visible.delete(element);
        }
      }
      for (const element of elements) {
        if (!group.indices.has(element)) {
          // Keep an already drawn hover target through its first observation as an expanded target.
          if (decorated.has(element)) group.visible.add(element);
          group.observer.observe(element);
        }
      }
      Object.assign(group, {root, elements, indices});
    }
    // The intersection observer keeps membership current while tracks move.
    // Avoid measuring ten offscreen neighbours per rule on each resize.
    if (movingLayout()) return group.visible;
    const positions = new Set();
    for (const element of group.visible) {
      const i = group.indices.get(element);
      for (let n = Math.max(0, i - 5); n <= Math.min(group.elements.length - 1, i + 5); n++) positions.add(n);
    }
    return Array.from(positions).sort((a, b) => a - b).map(n => group.elements[n]);
  }

  let tintContext;
  function tintComponents(css, tint) {
    return colorComponents(css.getPropertyValue(tint).trim());
  }

  function colorComponents(color) {
    if (!CSS.supports('color', color)) return;
    if (!tintContext) {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 1;
      tintContext = canvas.getContext('2d', {willReadFrequently: true});
    }
    tintContext.clearRect(0, 0, 1, 1);
    tintContext.fillStyle = 'transparent';
    tintContext.fillStyle = color;
    tintContext.fillRect(0, 0, 1, 1);
    const rgba = Array.from(tintContext.getImageData(0, 0, 1, 1).data);
    if (rgba[3]) return rgba;
  }

  const menuTints = new WeakMap();

  function mixRgb(base, tint, amount) {
    return base.slice(0, 3).map((channel, i) => channel + (tint[i] - channel) * amount);
  }

  function luminance(rgb) {
    const linear = rgb.slice(0, 3).map(channel => {
      const s = channel / 255;
      return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    });
    return linear[0] * 0.2126 + linear[1] * 0.7152 + linear[2] * 0.0722;
  }

  function contrast(a, b) {
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  }

  function menuRowTint(menu, surface, danger) {
    const css = getComputedStyle(menu);
    const base = css.getPropertyValue('--dsw-alias-bg-base').trim();
    const highlight = css.getPropertyValue(danger ? '--dsw-alias-interactive-bg-hover-danger' : '--dsw-alias-interactive-bg-hover').trim();
    const foreground = css.getPropertyValue(danger ? '--dsw-alias-state-error-primary' : '--dsw-alias-label-primary').trim();
    const key = [surface.tint.join(), base, highlight, foreground, surface.dark].join('|');
    let cached = menuTints.get(menu);
    if (!cached) menuTints.set(menu, cached = []);
    const slot = Number(danger);
    if (cached[slot]?.key === key) return cached[slot].tint;

    // Estimate the menu face from the theme. This never reads screen pixels or wallpaper.
    const windowFill = colorComponents(base) ?? (surface.dark ? [28, 28, 30] : [250, 250, 252]);
    const background = mixRgb(windowFill, surface.tint, surface.tint[3] / 255);
    const light = luminance(background) < 0.18;
    const accent = colorComponents(highlight) ?? background;
    const themed = mixRgb(background, accent, danger ? 0.55 : 0.35);
    const edge = light ? [255, 255, 255] : [0, 0, 0];
    const brightness = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
    const current = brightness(themed);
    const range = brightness(edge) - current;
    // At 50% tint, aim for a 24-step separation in sRGB brightness.
    const target = brightness(background) + (light ? 48 : -48);
    const strength = range ? Math.max(0, Math.min(1, (target - current) / range)) : 0;
    const tint = mixRgb(themed, edge, strength).map(Math.round);
    const text = colorComponents(foreground) ?? (surface.dark ? [255, 255, 255] : [24, 24, 24]);
    const textLight = luminance(text);
    const minimum = Math.min(4.5, contrast(textLight, luminance(background)));
    let low = 0, high = 128;
    while (low < high) {
      const alpha = Math.ceil((low + high) / 2);
      const painted = luminance(mixRgb(background, tint, alpha / 255));
      if (contrast(textLight, painted) >= minimum) low = alpha;
      else high = alpha - 1;
    }
    const result = low ? [...tint, low] : undefined;
    cached[slot] = {key, tint: result};
    return result;
  }

  // A grid track transition resizes the layout, without transforming its
  // descendants. Keep the existing glass attached while its bounds move.
  function unstableAncestor(element) {
    const moving = element.closest('[data-animating], [data-dragging]');
    return moving && !moving.matches(shellSelector);
  }

  function visibleFrame(element, id, pane, material, tint, clipTop = 0, clipBottom = innerHeight, portals = []) {
    const rect = element.getBoundingClientRect();
    if (rect.width < 8 || rect.height < 8) return;
    if (rect.right <= 0 || rect.bottom <= clipTop || rect.left >= innerWidth || rect.top >= clipBottom ||
        unstableAncestor(element)) return;
    const css = getComputedStyle(element);
    if (css.visibility !== 'visible' || Number(css.opacity) === 0) return;
    let left = 0, top = Math.max(0, clipTop), right = innerWidth, bottom = Math.min(innerHeight, clipBottom);
    const headerScroller = element.closest(pinnedPluginBar)?.parentElement;
    for (let parent = element.parentElement; parent && parent !== document.body; parent = parent.parentElement) {
      if (parent === headerScroller) continue;
      if (parent.getAnimations().some(animation => animation.playState === 'running' &&
          animation.effect?.getKeyframes().some(frame => 'transform' in frame || 'translate' in frame || 'opacity' in frame))) return;
      const css = getComputedStyle(parent);
      if (parent.hasAttribute('data-composer-card') && !element.closest('[data-trigger-menu]')) {
        if (css.backgroundImage !== 'none' || !freeBackground(parent)) return;
      }
      const clipX = /hidden|clip|auto|scroll/.test(css.overflowX);
      const clipY = /hidden|clip|auto|scroll/.test(css.overflowY);
      if (!clipX && !clipY) continue;
      const bounds = parent.getBoundingClientRect();
      if (clipX) {
        const start = bounds.left + parent.clientLeft;
        left = Math.max(left, start);
        right = Math.min(right, start + parent.clientWidth);
      }
      if (clipY) {
        const start = bounds.top + parent.clientTop;
        top = Math.max(top, start);
        bottom = Math.min(bottom, start + parent.clientHeight);
      }
      if (pane === 'chat' && parent.hasAttribute('data-conversation-scroll')) {
        const seat = parent.querySelector('[data-composer-seat]');
        if (seat && !seat.contains(element)) {
          // The next 36 CSS pixels are the host's translucent composer fade.
          bottom = Math.min(bottom, seat.getBoundingClientRect().top + 36);
        }
      }
    }
    const visibleLeft = Math.max(left, rect.left), visibleRight = Math.min(right, rect.right);
    const visibleTop = Math.max(top, rect.top), visibleBottom = Math.min(bottom, rect.bottom);
    if (visibleRight <= visibleLeft || visibleBottom <= visibleTop) return;
    if (css.pointerEvents !== 'none') {
      const middle = document.elementFromPoint((visibleLeft + visibleRight) / 2, (visibleTop + visibleBottom) / 2);
      if (!middle || !element.contains(middle)) {
        // An admitted portal may cover the centre, but never the pointer
        // that selected the exposed portion of this control.
        if (!pointerPosition || !portals.some(menu => menu.element.contains(middle)) ||
            !element.contains(document.elementFromPoint(...pointerPosition))) return;
      }
    }
    const rgba = tint && tintComponents(css, tint);
    if (tint && !rgba) return;
    return {
      id, x: rect.left, y: rect.top, w: rect.width, h: rect.height,
      clip: {x: left, y: top, w: right - left, h: bottom - top},
      radius: parseFloat(css.borderTopLeftRadius) || 0,
      dark: document.body.hasAttribute('data-ds-dark-theme'),
      style: material,
      ...(pane === 'sidebar' && material === 'clear' && !tint &&
        css.getPropertyValue('--dsh-glass-clear-highlight-mix').trim() !== '0%' ? {sidebarHandoff: true} : {}),
      ...(pane === 'chat' && material === 'regular' && element.matches('[data-message-bubble], [data-question-reply] > div > div') ? {chatHandoff: true} : {}),
      ...(rgba ? {tint: rgba} : {}),
    };
  }

  // The shell cannot be clipped around its own descendants. Expose the
  // underlay through the paint behind them, keeping DOM hit targets intact.
  const lensLayers = new Map();
  function freeBackground(node) {
    return node.hasAttribute('data-dsh-lens-layer') || getComputedStyle(node, '::before').content === 'none';
  }

  function aperture(rect, origin, radius) {
    const l = rect.left - origin.left, t = rect.top - origin.top;
    const r = rect.right - origin.left, b = rect.bottom - origin.top;
    const a = Math.min(radius, rect.width / 2, rect.height / 2);
    const arc = a ? `A${a} ${a} 0 0 1` : 'L';
    return `M${l+a} ${t}H${r-a}${arc} ${r} ${t+a}V${b-a}${arc} ${r-a} ${b}H${l+a}${arc} ${l} ${b-a}V${t+a}${arc} ${l+a} ${t}Z`;
  }

  function cardColor(node) {
    const active = node.getAttribute('data-dsh-lens-layer') === 'card';
    if (active) node.removeAttribute('data-dsh-lens-layer');
    const color = getComputedStyle(node).backgroundColor;
    if (active) node.setAttribute('data-dsh-lens-layer', 'card');
    return color;
  }

  function syncLensLayers(elements) {
    const layers = new Map();
    function expose(node, kind, rect, radius) {
      const box = node.getBoundingClientRect();
      if (!overlapsMenu(box, rect) || !box.width || !box.height) return;
      const origin = kind === 'content' ? box : {left:box.left + node.clientLeft, top:box.top + node.clientTop};
      if (!layers.has(node)) layers.set(node, {kind, box, holes: []});
      layers.get(node).holes.push(aperture(rect, origin, radius));
    }
    for (const element of elements) {
      if (!element.isConnected) continue;
      const card = element.closest('[data-composer-card]');
      if (!card || (element.closest('[data-trigger-menu]') && !element.matches(inlineMenu))) continue;
      const seat = card.closest('[data-composer-seat]');
      if (!seat) continue;
      const rect = element.getBoundingClientRect();
      const css = getComputedStyle(element);
      const radius = parseFloat(css.borderTopLeftRadius) || 0;
      if (!element.matches(inlineMenu)) expose(card, 'card', rect, radius);
      if (getComputedStyle(seat).backgroundImage !== 'none') expose(seat, 'seat', rect, radius);
      // Slots use display:contents. Descend to the first actual paint box.
      function clipBehind(node) {
        if (getComputedStyle(node).display === 'contents') {
          for (const child of node.children) clipBehind(child);
        } else expose(node, 'content', rect, radius);
      }
      for (const sibling of seat.parentElement.children) if (sibling !== seat) clipBehind(sibling);
      if (element.matches(inlineMenu)) {
        for (let child = card; child !== seat; child = child.parentElement) {
          for (const sibling of child.parentElement.children) if (sibling !== child) clipBehind(sibling);
        }
      }
    }
    for (const node of lensLayers.keys()) {
      if (layers.has(node)) continue;
      node.removeAttribute('data-dsh-lens-layer');
      node.style.removeProperty('--dsh-lens-path');
      node.style.removeProperty('--dsh-card-color');
      lensLayers.delete(node);
    }
    for (const [node, {kind, box, holes}] of layers) {
      // The outer contour accommodates overflowing descendants and shadows.
      const margin = Math.max(innerWidth, innerHeight);
      const path = `path(evenodd, "M-${margin} -${margin}H${box.width + margin}V${box.height + margin}H-${margin}Z ${holes.join(' ')}")`;
      if (kind === 'card') {
        const color = cardColor(node);
        if (node.style.getPropertyValue('--dsh-card-color') !== color) node.style.setProperty('--dsh-card-color', color);
      }
      if (lensLayers.get(node) !== path) node.style.setProperty('--dsh-lens-path', path);
      if (!node.hasAttribute('data-dsh-lens-layer')) node.setAttribute('data-dsh-lens-layer', kind);
      lensLayers.set(node, path);
    }
  }

  function synchronizeDecoration(elements) {
    syncLensLayers(elements);
    for (const element of decorated) {
      if (!elements.has(element)) element.removeAttribute('data-dsh-native-glass');
    }
    for (const element of elements) {
      if (!decorated.has(element)) element.setAttribute('data-dsh-native-glass', '');
    }
    decorated = elements;
    if (nativeMenus?.items.some(({element}) => !elements.has(element))) syncMenus(null, []);
  }

  function syncMenus(shell, items) {
    const previousBackings = nativeMenus?.items.map(({backing}) => backing) ?? [];
    const backings = items.map(({backing}) => backing);
    for (const backing of previousBackings) {
      if (!backings.includes(backing)) backing.removeAttribute(menuBackingAttribute);
    }
    if (nativeMenus && nativeMenus.shell !== shell) {
      nativeMenus.shell.removeAttribute(menuCutoutAttribute);
      nativeMenus.shell.style.removeProperty('--dsh-native-menu-cutout');
    }
    if (!shell) {
      nativeMenus = null;
      return;
    }
    const {width, height} = shell.getBoundingClientRect();
    const cutout = items.every(item => !item.hole) ? '' : `path(evenodd, "M0 0H${width}V${height}H0Z ${items.map(({hole}) => hole).join(' ')}")`;
    if (nativeMenus?.shell !== shell || nativeMenus.cutout !== cutout) {
      shell.style.setProperty('--dsh-native-menu-cutout', cutout);
      shell.toggleAttribute(menuCutoutAttribute, !!cutout);
    }
    for (const backing of backings) {
      if (!previousBackings.includes(backing)) backing.setAttribute(menuBackingAttribute, '');
    }
    nativeMenus = {shell, items, cutout};
  }

  function describeMenus(rule) {
    const candidates = Array.from(document.body.querySelectorAll(menuSurfaceSelector));
    if (!candidates.length) return {items: []};
    const shell = document.querySelector(shellSelector);
    if (!shell) return {items: []};
    const bounds = shell.getBoundingClientRect();
    const backings = new Map(Array.from(document.body.querySelectorAll(':scope > [data-menu-backing]'),
      element => [element.style.getPropertyValue('--dsh-menu-anchor'), element]));
    const items = [];
    for (const element of candidates) {
      const inline = element.matches(inlineMenu);
      if (inline) {
        const seat = element.closest('[data-composer-seat]');
        if (!seat || !element.closest('[data-composer-card]') ||
            (getComputedStyle(seat).backgroundImage !== 'none' && !freeBackground(seat))) continue;
      }
      if (!inline && element.parentElement !== document.body && getComputedStyle(element.parentElement).display !== 'contents') continue;
      const anchor = element.style.getPropertyValue('--dsh-menu-anchor');
      const backing = anchor && backings.get(anchor);
      if (!backing) continue;
      const rect = element.getBoundingClientRect();
      if (rect.width < 8 || rect.height < 8 || rect.left < Math.max(0, bounds.left) ||
          rect.top < Math.max(0, bounds.top) || rect.right > Math.min(innerWidth, bounds.right) ||
          rect.bottom > Math.min(innerHeight, bounds.bottom)) continue;
      // The shell can be made transparent beneath a body portal. Another
      // portal (for example a modal) may still cover the AppKit underlay.
      const samples = [[0.5, 0.5], [0.2, 0.2], [0.8, 0.8]];
      if (!samples.every(([u, v]) => {
        const hits = document.elementsFromPoint(rect.left + rect.width * u, rect.top + rect.height * v);
        return element.contains(hits[0]) &&
          hits.every(node => element.contains(node) || shell.contains(node) || node.contains(shell)
            || node.hasAttribute('data-menu-backing'));
      })) continue;
      if (!ids.has(element)) ids.set(element, `region-${++count}`);
      const frame = visibleFrame(element, ids.get(element), 'menu', rule.material, rule.tint);
      if (!frame || frame.x < frame.clip.x || frame.y < frame.clip.y
          || frame.x + frame.w > frame.clip.x + frame.clip.w || frame.y + frame.h > frame.clip.y + frame.clip.h) continue;
      // Do not let an underlay show an overlapping menu's Chromium content.
      // Side-by-side child menus can share the shell cutout.
      if (candidates.some(other => other !== element && getComputedStyle(other).visibility === 'visible'
          && overlapsMenu(rect, other.getBoundingClientRect()))) continue;
      const hole = inline ? '' : aperture(rect, bounds, frame.radius);
      items.push({element, backing, rect, hole, frame: {...frame, level: 2}});
      if (items.length === 20) break;
    }
    return {shell, items};
  }

  function describeMenuRows({element: menu, frame: surface}) {
    const active = hoverMedia.matches ? ':focus-visible, :hover' : ':focus-visible';
    const selectors = [`${menuItemSelector}:is(${active}, ${menuSelectedFill})`];
    if (menu.matches(inlineMenu)) selectors.push('button[role="option"][aria-selected="true"]:not(:disabled, [aria-disabled="true"])');
    if (menu.hasAttribute('data-model-menu')) {
      // The searchable list keeps focus on the input. Follow DSH's active
      // option so a stationary pointer cannot light a second row.
      const state = menu.role === 'group' ? '[data-highlighted]' : `:is(${active})`;
      selectors.push(`button[role="menuitemradio"]:not(:disabled, [aria-disabled="true"])${state}`);
    }
    const rows = menu.querySelectorAll(selectors.join(', '));
    const regions = [];
    for (const element of rows) {
      if (element.closest('[data-menu-material]') !== menu) continue;
      if (!ids.has(element)) ids.set(element, `region-${++count}`);
      const frame = visibleFrame(element, ids.get(element), 'menu', 'clear');
      if (!frame) continue;
      const x = Math.max(frame.clip.x, surface.x);
      const y = Math.max(frame.clip.y, surface.y);
      const right = Math.min(frame.clip.x + frame.clip.w, surface.x + surface.w);
      const bottom = Math.min(frame.clip.y + frame.clip.h, surface.y + surface.h);
      if (right <= x || bottom <= y) continue;
      const tint = menuRowTint(menu, surface, element.matches(menuDanger));
      // Mount after the owning menu at the same native level, within its viewport.
      regions.push({element, frame: {...frame, ...(tint ? {tint} : {}), level: surface.level, clip: {x, y, w: right - x, h: bottom - y}}});
    }
    return regions;
  }

  function wallpaperUrl(value) {
    return /url\("([^"]+)"\)/.exec(value)?.[1] ?? '';
  }

  const surfaceColors = new WeakMap();
  const surfaceIds = new WeakMap();
  let surfaceCount = 0;

  // Backdrop adapters for wallpaper, sticky content and portals are separate
  // from target matching. A new ordinary control needs no new pane selector.
  function resolveSurface(element, roots, start = element.parentElement) {
    for (const pane of ['sidebar', 'plugins', 'center', 'chat']) {
      if (roots.get(pane)?.contains(element)) return {pane};
    }
    const shell = element.closest(shellSelector);
    if (!shell) return;
    const fills = [];
    let branch;
    for (let node = start; node && node !== shell; node = node.parentElement) {
      const css = getComputedStyle(node);
      if (css.display === 'contents') continue;
      branch = node;
      // Opaque images, filters and overlapping floating layers cannot be
      // moved behind the WebContents without changing pixels outside the lens.
      if (css.backgroundImage !== 'none' || css.backdropFilter !== 'none' ||
          css.opacity !== '1' || css.mixBlendMode !== 'normal' || css.position === 'fixed') return;
      if (css.backgroundColor !== 'rgba(0, 0, 0, 0)' || node.hasAttribute('data-dsh-native-fill')) fills.push(node);
    }
    if (!branch || unstableAncestor(branch)) return;
    const column = branch;
    const viewport = shell.getBoundingClientRect();
    // A full-window layer can extend outside its layout track. Only suppress
    // columns completely behind that layer, and only while AppKit owns it.
    const covers = (a, b) => a.left <= b.left && a.top <= b.top && a.right >= b.right && a.bottom >= b.bottom;
    const cover = fills.find(node => covers(node.getBoundingClientRect(), viewport));
    if (cover) branch = cover;
    const rect = branch.getBoundingClientRect();
    if (!covers(rect, element.getBoundingClientRect()) && column !== branch) return;
    const covered = [];
    if (rect.width < 1 || rect.height < 1) return;
    const base = getComputedStyle(branch).getPropertyValue('--dsw-alias-bg-base').trim() || getComputedStyle(shell).backgroundColor;
    const rgb = colorComponents(base) ?? colorComponents(getComputedStyle(branch).backgroundColor);
    if (!rgb || rgb[3] !== 255) return;
    const backdrops = new Map([[branch, rgb]]);
    for (const node of fills) {
      // Inspect the live theme even if a previous frame cleared this fill.
      const cleared = node.hasAttribute('data-dsh-native-fill');
      if (cleared) node.removeAttribute('data-dsh-native-fill');
      const rgba = colorComponents(getComputedStyle(node).backgroundColor);
      if (cleared) node.setAttribute('data-dsh-native-fill', '');
      if (!rgba) continue;
      if (rgba[3] !== 255) return;
      if (node === branch || rgba.some((v,i) => Math.abs(v - rgb[i]) > 1)) {
        if (!covers(rect, node.getBoundingClientRect())) return;
        backdrops.set(node, rgba);
      }
    }
    // Transparent overlay hosts have no paint. Their children still
    // participate in hit testing in visibleFrame.
    for (const sibling of shell.children) {
      if (sibling === column || getComputedStyle(sibling).pointerEvents === 'none') continue;
      const box = sibling.getBoundingClientRect();
      if (Math.min(rect.right, box.right) - Math.max(rect.left, box.left) > 12 &&
          Math.min(rect.bottom, box.bottom) - Math.max(rect.top, box.top) > 12) {
        if (!cover || !covers(rect, box)) return;
        covered.push(sibling);
      }
    }
    // Paint from the outermost backing to the innermost. A nested button
    // can sit on a rounded card with a different fill from the column.
    if (roots.size + [...backdrops.keys()].filter(node => !roots.has(surfaceIds.get(node))).length > 12) return;
    for (const node of [branch, ...fills.slice().reverse()]) {
      if (!backdrops.has(node)) continue;
      if (!surfaceIds.has(node)) surfaceIds.set(node, 'surface-' + ++surfaceCount);
      surfaceColors.set(node, backdrops.get(node));
      roots.set(surfaceIds.get(node), node);
    }
    return {pane: surfaceIds.get(branch), fills, covered};
  }

  // A gap between controls ends the lens, not the column behind it. Keep
  // only previously exposed, opaque layout columns, never nested card fills
  // or fullscreen overlays. Active lenses get the pane budget first.
  function retainColumns(roots) {
    const retained = [];
    for (const [node, attr] of marked) {
      if (attr !== 'data-dsh-native-fill' || !node.isConnected ||
          !surfaceIds.has(node) || roots.has(surfaceIds.get(node)) ||
          !node.parentElement?.matches(shellSelector)) continue;
      const route = resolveSurface(node, roots, node);
      if (route?.covered?.length) roots.delete(route.pane);
      else if (route?.fills?.includes(node)) retained.push([node, attr, '']);
    }
    return retained;
  }

  function findPanes(allowGlass) {
    const roots = new Map();
    if (!allowGlass || !targets.length) return roots;
    for (const pane of Object.keys(paneSelectors)) {
      const element = document.querySelector(paneSelectors[pane]) ?? (pane === 'chat'
        ? document.querySelector('[data-conversation-region="chat"][data-content-phase="hero"]') : null);
      if (element) roots.set(pane, element);
    }
    const header = document.querySelector(conversationHeaderSelector);
    if (header) roots.set('center', header);
    const panel = document.querySelector(pluginPanelSelector);
    if (panel) roots.set('plugins', panel);
    return roots;
  }

  // Resolution can change when moving between displays without resizing the sidebar.
  function watchResolution() {
    const pixelRatio = window.devicePixelRatio;
    if (pixelRatio === observedPixelRatio) return;
    resolutionQuery?.removeEventListener('change', schedule);
    resolutionQuery = matchMedia(`(resolution: ${pixelRatio}dppx)`);
    resolutionQuery.addEventListener('change', schedule);
    observedPixelRatio = pixelRatio;
  }

  function describePanes(roots) {
    const specs = [];
    const marks = [];
    function add(id, element, fill, image = '', tint = '', filter = '', handoff = null) {
      if (!element) return;
      const bounds = element.getBoundingClientRect();
      const x = Math.max(0, bounds.left), y = Math.max(0, bounds.top);
      const w = Math.min(innerWidth, bounds.right) - x, h = Math.min(innerHeight, bounds.bottom) - y;
      if (w < 1 || h < 1) return;
      const scale = id === 'sidebar' ? window.devicePixelRatio : 1;
      // Chat uses a reusable cover image. Its crop follows the pane geometry
      // when a sidebar changes width, without encoding a new PNG per frame.
      const pixelWidth = image ? Math.max(1, Math.round(id === 'chat' ? innerWidth : w * scale)) : 1;
      const pixelHeight = image ? Math.max(1, Math.round(h * scale)) : 1;
      const key = JSON.stringify([pixelWidth, pixelHeight, fill, image, tint, filter, handoff]);
      specs.push({id, x, y, w, h, key, pixelWidth, pixelHeight, fill, image, tint, filter, handoff});
      return true;
    }
    const chat = roots.get('chat');
    const header = roots.get('center');
    const pluginPanel = roots.get('plugins');
    const pluginBar = pluginPanel?.querySelector(pluginBarSelector);
    const conversation = chat ?? header ?? pluginPanel;
    const center = conversation?.closest(centerSelector);
    if (center) {
      const root = chat || header ? conversation.parentElement : pluginPanel.querySelector('[data-plugin-body]');
      const base = getComputedStyle(root).getPropertyValue('--dsw-alias-bg-base').trim();
      add('center', center, base);
      marks.push([center, 'data-dsh-native-fill', ''], [root, 'data-dsh-native-fill', '']);
      if (pluginBar) {
        marks.push([pluginBar, 'data-dsh-native-wallpaper', 'plugins']);
      }
      if (chat) {
        const before = getComputedStyle(chat, '::before');
        const after = getComputedStyle(chat, '::after');
        const image = before.display === 'none' ? '' : wallpaperUrl(before.backgroundImage);
        const css = getComputedStyle(chat);
        const fill = css.getPropertyValue('--dsh-glass-chat-handoff-fill').trim();
        const filter = css.getPropertyValue('--dsh-glass-chat-handoff-filter').trim();
        const opacity = parseFloat(css.getPropertyValue('--dsh-glass-chat-handoff-opacity')) / 100;
        const handoff = image && fill && filter && opacity > 0 && opacity <= 1 ? {fill, filter, opacity} : null;
        add('chat', chat, base, image, after.display === 'none' ? '' : after.backgroundColor, before.filter, handoff);
        marks.push([chat, 'data-dsh-native-wallpaper', 'chat']);
      }
    }
    const sidebar = roots.get('sidebar');
    if (sidebar) {
      const css = getComputedStyle(sidebar);
      const picture = wallpaperUrl(css.getPropertyValue('--dsh-glass-sidebar-picture'));
      const filter = css.getPropertyValue('--dsh-glass-sidebar-filter').trim();
      const opacity = parseFloat(css.getPropertyValue('--dsh-glass-sidebar-opacity')) / 100;
      const highlight = css.getPropertyValue('--dsh-glass-sidebar-highlight').trim();
      const base = css.getPropertyValue('--dsh-glass-fill').trim() || css.getPropertyValue('--dsw-alias-bg-layer-1').trim() || 'Canvas';
      const handoff = picture && filter && highlight && opacity > 0 && opacity <= 1
        ? {filter, opacity, fill: `color-mix(in srgb, white ${highlight}, ${base})`} : null;
      const visible = add('sidebar', sidebar, css.getPropertyValue('--dsw-specific-sidebar-fill').trim(), picture,
        css.getPropertyValue('--dsh-glass-sidebar-scrim').trim(), '', handoff);
      if (visible) marks.push([sidebar, 'data-dsh-native-wallpaper', 'sidebar']);
    }
    // Ordinary surfaces borrow a flat backing from their own layout branch.
    // Never make the whole window transparent to expose one control.
    for (const [id, root] of roots) {
      if (!id.startsWith('surface-')) continue;
      const rect = root.getBoundingClientRect();
      const x = Math.max(0, rect.left), y = Math.max(0, rect.top);
      const w = Math.min(innerWidth, rect.right) - x, h = Math.min(innerHeight, rect.bottom) - y;
      if (w < 1 || h < 1) continue;
      const solid = surfaceColors.get(root);
      const radius = parseFloat(getComputedStyle(root).borderTopLeftRadius) || 0;
      specs.push({id, x, y, w, h, solid, radius, key: JSON.stringify([solid, radius])});
    }
    return {specs, marks};
  }

  function markPanes(next) {
    for (const [element, attribute] of marked) {
      if (!next.some(([nextElement, nextAttribute]) => element === nextElement && attribute === nextAttribute)) {
        element.removeAttribute(attribute);
      }
    }
    for (const [element, attribute, value] of next) {
      if (element.getAttribute(attribute) !== value) element.setAttribute(attribute, value);
    }
    marked = next;
  }

  function paneSignature(specs) {
    return JSON.stringify(specs.map(({id,x,y,w,h,key}) => [id,x,y,w,h,key]));
  }

  function syncWebWallpapers() {
    const roots = enabled && targets.length && !accessibility.matches &&
      (wallpaperCache.get('sidebar')?.image || wallpaperCache.get('chat')?.image) ? findPanes(true) : new Map();
    for (const [id, attribute] of Object.entries(webWallpaperAttributes)) {
      const element = roots.get(id);
      const prepared = wallpaperCache.get(id);
      const spec = element && prepared?.image ? describePanes(new Map([[id, element]]), false).specs
        .find(pane => pane.id === id) : null;
      const image = spec && spec.key === installedPanes.get(id)?.key && spec.key === prepared.key
        ? prepared.image : null;
      const active = webWallpapers.get(id);
      const property = `--dsh-web-${id}-wallpaper`;
      if (active?.element === element && active?.image === image) continue;
      if (active) {
        active.element.removeAttribute(attribute);
        active.element.style.removeProperty(property);
        webWallpapers.delete(id);
      }
      if (!image) continue;
      element.style.setProperty(property, `url("${image.src}")`);
      element.setAttribute(attribute, '');
      webWallpapers.set(id, {element, image});
    }
  }

  function releaseWallpaper(entry) {
    if (entry?.image) URL.revokeObjectURL(entry.image.src);
  }

  async function paint(spec) {
    const cached = wallpaperCache.get(spec.id);
    if (cached?.key === spec.key) return cached;
    let source;
    if (spec.image) {
      source = new Image();
      source.src = spec.image;
      await source.decode();
    }
    const canvas = document.createElement('canvas');
    canvas.height = spec.pixelHeight;
    // At this height only the middle of a wide source can ever be visible.
    // Keep all of its height so AppKit can cover narrower and wider panes alike.
    canvas.width = spec.id === 'chat' && source
      ? Math.min(spec.pixelWidth, Math.max(1, Math.round(canvas.height * source.naturalWidth / source.naturalHeight)))
      : spec.pixelWidth;
    const ctx = canvas.getContext('2d', {alpha:false});
    ctx.fillStyle = spec.fill;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    if (source) {
      const scale = Math.max(canvas.width / source.naturalWidth, canvas.height / source.naturalHeight);
      const width = source.naturalWidth * scale, height = source.naturalHeight * scale;
      ctx.filter = spec.filter || 'none';
      ctx.drawImage(source, (canvas.width - width) / 2, (canvas.height - height) / 2, width, height);
      ctx.filter = 'none';
    }
    if (spec.tint) {
      ctx.fillStyle = spec.tint;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    const blob = await new Promise(resolve => canvas.toBlob(resolve));
    if (!blob) throw new Error('Could not prepare wallpaper');
    const png = new Uint8Array(await blob.arrayBuffer());
    let image;
    if (Object.hasOwn(webWallpaperAttributes, spec.id) && spec.image) {
      const url = URL.createObjectURL(blob);
      try {
        const preview = new Image();
        preview.src = url;
        await preview.decode();
        image = preview;
      } catch {
        URL.revokeObjectURL(url);
      }
    }
    let handoffPng;
    if (spec.handoff) {
      const tinted = document.createElement('canvas');
      tinted.width = canvas.width;
      tinted.height = canvas.height;
      const tone = tinted.getContext('2d', {alpha:false});
      tone.filter = spec.handoff.filter;
      tone.drawImage(canvas, 0, 0);
      tone.filter = 'none';
      tone.globalAlpha = spec.handoff.opacity;
      tone.fillStyle = spec.handoff.fill;
      tone.fillRect(0, 0, tinted.width, tinted.height);
      const prepared = await new Promise(resolve => tinted.toBlob(resolve));
      if (prepared) handoffPng = new Uint8Array(await prepared.arrayBuffer());
    }
    releaseWallpaper(cached);
    const entry = {key:spec.key, png, image, handoffPng};
    wallpaperCache.set(spec.id, entry);
    return entry;
  }

  async function update() {
    frame = 0;
    watchResolution();
    if (!enabled || waitingForWebPaint) return;
    const allowNative = shouldUseNative();
    if (!allowNative && webWallpapers.size) syncWebWallpapers();
    if (pending) { dirty = true; return; }
    if (!targets.length && !installedPanes.size && !observed.size && !wallpaperCache.size && !chatWindows.size) return;
    const roots = findPanes(allowNative);
    const chat = roots.get('chat');
    if (chat !== observedChat) {
      chatResize.disconnect();
      if (chat) chatResize.observe(chat);
      observedChat = chat;
      motionLayout = chat?.closest(shellSelector);
    }
    const pluginPanel = roots.get('plugins');
    const pluginBar = pluginPanel?.querySelector(pluginBarSelector);
    const stickyHeader = pluginPanel?.querySelector(stickyPluginHeaderSelector)?.getBoundingClientRect();
    const stickyBottom = pluginBar?.parentElement.scrollTop > 0 ? stickyHeader?.bottom ?? 0 : 0;
    const revision = hoverRevision;
    const hovered = allowNative ? hoveredElements() : [];
    const entries = new Map();
    const activeChatRules = new Set();
    const menuRule = allowNative && targets.find(({portal}) => portal === 'menu');
    const {shell, items: menus} = menuRule ? describeMenus(menuRule) : {items: []};
    for (const menu of menus) entries.set(menu.frame.id, {element: menu.element, pane: 'menu'});
    for (const {selector, pane, scope, material, tint, hover, portal, anchor, transient} of allowNative ? targets : []) {
      if (portal) continue;
      let candidates;
      if (hover) {
        candidates = hovered.filter(element => element.matches(selector));
        // CSS can keep a sidebar row hovered through its icon swap.
        if (pane === 'sidebar' && hoverMedia.matches && roots.has('sidebar')) {
          candidates = roots.get('sidebar').querySelectorAll(`:is(${selector}):hover`);
        }
      } else if (scope || pane === 'sidebar') {
        // Navigation and plugin controls cannot be in the transcript.
        // In particular, avoid matching their :has() rules over long tables.
        const owner = roots.get(scope ?? pane);
        if (!owner) continue;
        candidates = owner.querySelectorAll(selector);
      } else if (transient) {
        candidates = (chat ?? document).querySelectorAll(selector);
      } else {
        activeChatRules.add(selector);
        candidates = chatWindow(document.body, selector);
      }
      for (const element of candidates) {
        if (!ids.has(element)) ids.set(element, `region-${++count}`);
        const id = ids.get(element);
        if (entries.has(id)) continue;
        const route = resolveSurface(element, roots);
        if (route) entries.set(id, {element, ...route, material, tint, anchor, hover});
      }
    }
    for (const [selector, group] of chatWindows) {
      if (!activeChatRules.has(selector)) {
        group.observer.disconnect();
        chatWindows.delete(selector);
      }
    }
    refreshChatMembers = false;
    const retained = allowNative ? retainColumns(roots) : [];
    const elements = new Set(Array.from(entries.values(), ({element}) => element));
    for (const [id, root] of roots) if (id.startsWith('surface-')) elements.add(root);
    for (const element of observed) if (!elements.has(element)) { resize.unobserve(element); observed.delete(element); }
    for (const element of elements) if (!observed.has(element)) { resize.observe(element); observed.add(element); }
    const {specs, marks} = describePanes(roots);
    const paneIds = new Set(specs.map(({id}) => id));
    const viewport = paneSignature(specs.filter(spec => spec.id !== 'sidebar'));
    if (viewport !== chatViewport) {
      chatGeometry = new WeakMap();
      chatViewport = viewport;
    }
    const frames = menus.map(({frame}) => frame);
    for (const menu of menus) {
      if (frames.length === 20) break;
      for (const {element, frame} of describeMenuRows(menu)) {
        if (frames.length === 20) break;
        entries.set(frame.id, {element, pane: 'menu', menu});
        frames.push(frame);
      }
    }
    syncPluginTabs(allowNative, menus);
    // A long history must not consume the frame budget before the pointer.
    const coveredColumns = [...entries.values()].flatMap(entry => entry.covered ?? []);
    const ordered = [...entries].sort(([,a], [,b]) => Number(!!b.hover) - Number(!!a.hover));
    for (const [id, {element, pane, material, tint, hover}] of ordered) {
      if (frames.length === 20) break;
      if (pane === 'menu' || coveredColumns.some(node => node.contains(element))) continue;
      if (!paneIds.has(pane === 'plugins' ? 'center' : pane)) continue;
      // Native menu surfaces mask the covered part of an ordinary hover
      // lens. Preserve conservative occlusion for persistent content.
      const underMenu = hover && pane.startsWith('surface-');
      let bounds;
      if (pane === 'chat' && chatGeometry.has(element)) bounds = chatGeometry.get(element);
      else {
        const inToolbar = pane === 'plugins' && pluginBar?.contains(element);
        const clipTop = inToolbar ? stickyHeader?.top : pane === 'plugins' ? stickyBottom : 0;
        const clipBottom = inToolbar ? stickyHeader?.bottom : undefined;
        bounds = visibleFrame(element, id, pane, material, tint, clipTop, clipBottom, underMenu ? menus : []);
        if (pane === 'chat') chatGeometry.set(element, bounds);
      }
      if (bounds && element.closest('[data-composer-card]')) {
        const fill = colorComponents(cardColor(element.closest('[data-composer-card]')));
        bounds = {...bounds, backing: fill};
        const seat = element.closest('[data-composer-seat]');
        if (!seat || (getComputedStyle(seat).backgroundImage !== 'none' && !freeBackground(seat))) continue;
      }
      if (!bounds || (!underMenu && menus.length && overlapsAnyMenu({
        left: bounds.x, top: bounds.y, right: bounds.x + bounds.w, bottom: bounds.y + bounds.h,
      }, menus))) continue;
      if ((pane === 'plugins' && element.matches('[role="switch"]')) ||
          (pane === 'sidebar' && element.matches('[data-row-key] button'))) bounds.level = 1;
      frames.push(bounds);
    }
    const backdrop = paneSignature(specs);
    const mode = allowNative ? 'native' : targets.length ? 'web' : 'off';
    const owners = new Set(retained.map(([node]) => node));
    for (const entry of entries.values()) {
      for (const node of entry.fills ?? []) owners.add(node);
      for (const node of entry.covered ?? []) owners.add(node);
    }
    const ownerIds = Array.from(owners, node => {
      if (!ids.has(node)) ids.set(node, `region-${++count}`);
      return ids.get(node);
    });
    const signature = JSON.stringify([mode, frames, backdrop, ownerIds, menus.map(({hole}) => hole)]);
    if (signature === previous) { syncLensLayers(decorated); return; }
    const version = presentationVersion;
    pending = true;
    try {
      // Restore Web paint before removing any native backdrop. Conversely,
      // make Web paint transparent only after the native backdrop is installed.
      const remaining = marked.filter(([element, attribute]) =>
        ((attribute === 'data-dsh-native-covered' || attribute === 'data-dsh-native-fill') && owners.has(element)) ||
        marks.some(([nextElement, nextAttribute]) => element === nextElement && attribute === nextAttribute));
      const retainedColumns = [...owners].filter(node => node.parentElement?.matches(shellSelector) &&
        installedPanes.has(surfaceIds.get(node)) && paneIds.has(surfaceIds.get(node)));
      const retiring = marked.some(([node, attr]) => attr === 'data-dsh-native-fill' &&
        surfaceIds.has(node) && !roots.has(surfaceIds.get(node)) && !owners.has(node) &&
        // A nested button backing can retire immediately when its opaque
        // column stays attached. Waiting here leaves the old lens for two paints.
        !retainedColumns.some(column => column !== node && column.contains(node)));
      markPanes(remaining);
      if (retiring) {
        // sendSync updates AppKit before Chromium presents this DOM change.
        // Recompute after the Web fill paints so a new hover can reuse the
        // backing instead of tearing it down with stale geometry.
        previous = '';
        await afterPaint();
        dirty = true;
        return;
      }
      if (!specs.length && !frames.length) {
        if (installedWithoutPanes) bridge.updateGeometry([], []);
        installedWithoutPanes = false;
        synchronizeDecoration(new Set());
        if (installedPanes.size && !allowNative && mode === 'web' && !accessibility.matches) {
          // Chromium owns the visible wallpaper on blur. Leave the AppKit images
          // attached underneath so refocus doesn't expose an unpresented underlay.
          const panes = [];
          for (const [id, {x, y, w, h, hasWallpaper}] of installedPanes) {
            const width = Math.min(w, innerWidth - x), height = Math.min(h, innerHeight - y);
            // The stock sidebar is translucent and needs to reveal the window vibrancy.
            if (!id.startsWith('surface-') && width > 0 && height > 0 && (id !== 'sidebar' || hasWallpaper)) {
              panes.push({id, x, y, w: width, h: height});
            } else {
              installedPanes.delete(id);
            }
          }
          const response = bridge.updateGeometry([], panes);
          if (!response.ok) throw new Error(response.error);
        } else if (installedPanes.size) {
          await bridge.show([], []);
          installedPanes.clear();
        }
        if (mode === 'off') {
          for (const entry of wallpaperCache.values()) releaseWallpaper(entry);
          wallpaperCache.clear();
        }
        if (version === presentationVersion) previous = signature;
        else dirty = true;
        return;
      }
      const reuse = specs.every(({id,key,solid}) => solid || installedPanes.get(id)?.key === key);
      const nextPanes = new Map(specs.map(({id,x,y,w,h,key,image}) => [id,{x,y,w,h,key,hasWallpaper:Boolean(image)}]));
      const geometry = specs.map(({id,x,y,w,h,solid,radius}) => ({id,x,y,w,h,...(solid ? {solid,radius} : {})}));
      let shown;
      if (reuse) {
        const response = bridge.updateGeometry(frames, geometry);
        if (!response.ok) throw new Error(response.error);
        shown = response.ids;
      } else {
        const panes = await Promise.all(specs.map(async ({id,x,y,w,h,key,...colors}) => {
          if (colors.solid) return {id,x,y,w,h,solid:colors.solid,radius:colors.radius};
          if (installedPanes.get(id)?.key === key) return {id,x,y,w,h};
          const {png, handoffPng} = await paint({id,key,...colors});
          return {id,x,y,w,h,png,handoffPng};
        }));
        if (version !== presentationVersion) {
          dirty = true;
          return;
        }
        if (installedPanes.size) {
          shown = await bridge.show(frames, panes);
        } else {
          // A newly attached AppKit backdrop needs a paint of its own before
          // the first material is installed and the Web backing is retired.
          await bridge.show([], panes);
          installedPanes = nextPanes;
          await afterPaint();
          if (version !== presentationVersion) {
            dirty = true;
            return;
          }
          const response = bridge.updateGeometry(frames, geometry);
          if (!response.ok) throw new Error(response.error);
          shown = response.ids;
        }
      }
      installedPanes = nextPanes;
      installedWithoutPanes = !specs.length;
      // IPC confirms that AppKit updated the views, before the compositor
      // presents them. Keep Web glass through the first update after focus
      // returns, even when the installed wallpaper can be reused.
      const switchingToNative = shown.length > 0 && version !== nativePresentationVersion;
      if (switchingToNative || menus.some(({element}) => !decorated.has(element)) || marks.some(([element, attribute]) =>
        !marked.some(([node, name]) => node === element && name === attribute))) {
        await afterPaint();
        const currentRoots = findPanes(allowNative);
        for (const {element, fills} of entries.values()) {
          if (fills && element.isConnected) resolveSurface(element, currentRoots);
        }
        if (allowNative) retainColumns(currentRoots);
        const current = describePanes(currentRoots);
        const currentMenus = menuRule ? describeMenus(menuRule) : {items: []};
        if (shell !== currentMenus.shell || JSON.stringify(menus.map(({frame, hole}) => [frame, hole])) !==
            JSON.stringify(currentMenus.items.map(({frame, hole}) => [frame, hole]))
            || marks.some(([element, attribute]) => !current.marks.some(([node, name]) => node === element && name === attribute))
            || backdrop !== paneSignature(current.specs)) {
          dirty = true;
          return;
        }
      }
      if (version !== presentationVersion || revision !== hoverRevision || (dirty && !reuse)) {
        dirty = true;
        previous = '';
        return;
      }
      previous = signature;
      const sidebar = roots.get('sidebar');
      const waitForSidebar = sidebar && !marked.some(([element, attribute]) => element === sidebar && attribute === 'data-dsh-native-wallpaper')
        && [...entries.values()].some(entry => entry.anchor)
        && !shown.some(id => entries.get(id)?.anchor);
      const active = new Set();
      if (shouldUseNative()) {
        const shownIds = new Set(shown);
        for (const id of shown) {
          const entry = entries.get(id);
          if (waitForSidebar && entry?.pane === 'sidebar') continue;
          if (entry?.menu && (!shownIds.has(entry.menu.frame.id) || !entry.menu.element.contains(entry.element))) continue;
          if (entry?.element.isConnected && (entry.pane === 'menu' || roots.get(entry.pane)?.contains(entry.element))) {
            active.add(entry.element);
            for (const sibling of entry.covered ?? []) marks.push([sibling, 'data-dsh-native-covered', '']);
            for (const fill of entry.fills ?? []) marks.push([fill, 'data-dsh-native-fill', '']);
          }
        }
      }
      synchronizeDecoration(active);
      const shownMenus = menus.filter(({element}) => active.has(element));
      syncMenus(shownMenus.length ? shell : null, shownMenus);
      if (active.size) nativePresentationVersion = version;
      marks.push(...retained);
      markPanes(waitForSidebar ? marks.filter(([element]) => element !== sidebar) : marks);
    } catch (error) {
      console.warn('Native glass unavailable:', error);
      enabled = false;
      previous = '';
      installedPanes.clear();
      installedWithoutPanes = false;
      clearPluginTabs();
      syncWebWallpapers();
      synchronizeDecoration(new Set());
      markPanes([]);
      await afterPaint();
      await bridge.show([], []).catch(() => {});
    } finally {
      pending = false;
      if (dirty) {
        dirty = false;
        if (revision !== hoverRevision && shouldUseNative()) {
          chatGeometry = new WeakMap();
          queueMicrotask(update);
        } else schedule();
      }
    }
  }

  function overlapsMenu(rect, menu) {
    return rect.left < menu.right && rect.right > menu.left && rect.top < menu.bottom && rect.bottom > menu.top;
  }

  function overlapsAnyMenu(rect, menus) {
    return menus.some(menu => overlapsMenu(rect, menu.rect));
  }

  bridge.onFocusChanged(focusChanged);
  bridge.onPluginTabSelected?.((key, index) => {
    if (nativeTabs?.key !== key || !nativeTabs.element.isConnected || !shouldUseNative()) return;
    const button = nativeTabs.element.querySelectorAll(':scope > button[role="tab"]').item(index);
    if (button && !button.matches(':disabled, [aria-disabled="true"]')) button.click();
  });
  const initialFocusVersion = focusVersion;
  void Promise.all([bridge.available(), bridge.focused()]).then(([available, initialFocus]) => {
    enabled = available;
    if (focusVersion === initialFocusVersion) focused = initialFocus;
    syncPluginListInset();
    schedule();
  }).catch(() => {});
  accessibility.addEventListener('change', presentationChanged);
  document.addEventListener('visibilitychange', presentationChanged);
  window.addEventListener('resize', schedule);
  for (const event of ['transitionrun', 'transitionend', 'transitioncancel', 'animationstart', 'animationend', 'animationcancel']) {
    document.addEventListener(event, schedule, true);
  }
  function rememberPointer(event) {
    if (event.pointerType === 'touch') return;
    pointerPosition = [event.clientX, event.clientY];
    if (event.type === 'pointerover') updatePointer();
  }
  function forgetPointer(event) {
    if (event.pointerType === 'touch' || event.relatedTarget) return;
    pointerPosition = null;
    updatePointer();
  }
  document.addEventListener('pointermove', rememberPointer, {capture: true, passive: true});
  document.addEventListener('pointerover', rememberPointer, {capture: true, passive: true});
  document.addEventListener('pointerout', forgetPointer, {capture: true, passive: true});
  document.addEventListener('pointercancel', forgetPointer, {capture: true, passive: true});
  document.addEventListener('focusin', queueUpdate);
  document.addEventListener('focusout', queueUpdate);
  hoverMedia.addEventListener('change', queueUpdate);
  watchResolution();
  document.addEventListener('scroll', ({target}) => {
    if (target instanceof Element && target.closest(paneSelectors.sidebar)) queueUpdate();
    else schedule();
  }, {capture: true, passive: true});
  document.addEventListener('scrollend', ({target}) => {
    if (target instanceof Element && target.closest(paneSelectors.sidebar)) queueUpdate();
  }, {capture: true});
  function parseTargets(source) {
    if (!source || source.length > 16_384) return [];
    try {
      const rules = JSON.parse(source);
      if (!Array.isArray(rules) || rules.length > 20) return [];
      for (const rule of rules) {
        if (!rule || typeof rule.selector !== 'string' || typeof rule.pane !== 'string' || !Object.hasOwn(paneSelectors, rule.pane)
            || !['clear', 'regular'].includes(rule.material) || (rule.hover !== undefined && typeof rule.hover !== 'boolean')) return [];
        if (rule.scope !== undefined && (rule.scope !== 'plugins' || rule.pane !== 'chat')) return [];
        if (rule.anchor !== undefined && (rule.anchor !== true || rule.pane !== 'sidebar' || rule.scope || rule.hover)) return [];
        if (rule.portal !== undefined && (rule.portal !== 'menu' || rule.scope !== 'plugins' || rule.hover)) return [];
        if (rule.transient !== undefined && (rule.transient !== true || rule.pane !== 'chat' || rule.scope || rule.hover || rule.portal)) return [];
        if (rule.tint !== undefined && (typeof rule.tint !== 'string' || !/^--[a-z0-9-]+$/i.test(rule.tint))) return [];
        document.documentElement.matches(rule.selector);
      }
      return rules;
    } catch {
      return [];
    }
  }

  function pluginChanged(records = []) {
    const next = document.querySelector(pluginSelector)?.getAttribute(targetAttribute) ?? null;
    if (next !== targetSource) {
      refreshChatMembers = true;
      targetSource = next;
      targets = parseTargets(next);
      syncPluginListInset();
      presentationChanged();
      return;
    }
    const relevant = records.filter(record => !effectAttributes.has(record.attributeName) &&
      !record.target.parentElement?.closest('svg[data-dsh-refraction]') &&
      !record.target.matches?.('svg[data-dsh-refraction]'));
    if (!targets.length || !relevant.length) return;
    if (nativeMenus && (!nativeMenus.shell.isConnected || nativeMenus.items.some(({element, backing}) =>
      !element.matches(menuSurfaceSelector) || !backing.isConnected))) {
      // DSH can remove or hide its portal before the next geometry update.
      // Restore paint in the same DOM turn so its old hole cannot flash.
      synchronizeDecoration(new Set([...decorated].filter(element =>
        !nativeMenus.items.some(menu => menu.element.contains(element)))));
      previous = '';
    }
    if (relevant.some(record => record.type === 'childList' || record.attributeName === 'data-natural')) syncPluginListInset();
    const sidebar = document.querySelector(paneSelectors.sidebar);
    if (movingLayout() && observedChat?.isConnected && relevant.every(record =>
        !observedChat.contains(record.target) || record.type === 'characterData' ||
        (record.type === 'attributes' && record.attributeName === 'style'))) {
      // Geometry is still measured. Membership is reconciled at track end.
      schedule();
    } else if (sidebar && relevant.every(record => sidebar.contains(record.target))) {
      queueUpdate();
    } else {
      refreshChatMembers = true;
      schedule();
    }
  }
  const mutations = new MutationObserver(pluginChanged);
  const mutationOptions = {subtree: true, childList: true, characterData: true, attributes: true};
  mutations.observe(document.head, mutationOptions);
  mutations.observe(document.body, mutationOptions);
  pluginChanged();
})();
