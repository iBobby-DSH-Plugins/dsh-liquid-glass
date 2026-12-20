import assert from 'node:assert/strict';
import {execFileSync, spawn} from 'node:child_process';
import {once} from 'node:events';
import {closeSync, mkdirSync, openSync, readFileSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {fileURLToPath} from 'node:url';
import upstream from '../desktop/upstream.json' with {type: 'json'};

const dshVersion = upstream.version;
const hostScript = fileURLToPath(new URL('./check-dsh-host.mjs', import.meta.url));

async function poll(check, timeoutMessage, child) {
  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline) {
    if (child.launchError) throw child.launchError;
    if (child.exitCode !== null || child.signalCode !== null) throw Error(timeoutMessage + ' (process exited)');
    const result = await check();
    if (result) return result;
    await delay(100);
  }
  throw Error(timeoutMessage);
}

function start(executable, args, env, cwd, log, ipc = false) {
  const fd = openSync(log, 'w');
  try {
    const child = spawn(executable, args, {env, cwd, detached: true, stdio: ['ignore', fd, fd, ...(ipc ? ['ipc'] : [])]});
    child.on('error', error => { child.launchError = error; });
    return child;
  } finally {
    closeSync(fd);
  }
}

async function stop(child) {
  if (!child?.pid || child.exitCode !== null || child.signalCode !== null) return;
  const exited = once(child, 'exit');
  const signalGroup = signal => {
    try { process.kill(-child.pid, signal); }
    catch (error) { if (error.code !== 'ESRCH') throw error; }
  };
  if (child.connected) child.disconnect();
  else signalGroup('SIGTERM');
  await Promise.race([exited, delay(1500, undefined, {ref: false})]);
  if (child.exitCode !== null || child.signalCode !== null) return;
  signalGroup('SIGKILL');
  await exited;
}

async function devTools(url) {
  const socket = new WebSocket(url);
  const opened = new Promise((accept, reject) => {
    const timeout = setTimeout(() => reject(Error('Timed out connecting to Chrome DevTools')), 3000);
    socket.addEventListener('open', () => { clearTimeout(timeout); accept(); }, {once: true});
    socket.addEventListener('error', () => { clearTimeout(timeout); reject(Error('Could not connect to Chrome DevTools')); }, {once: true});
  });
  try {
    await opened;
  } catch (error) {
    socket.close();
    throw error;
  }
  let nextId = 0;
  return {
    close: () => socket.close(),
    call(method, params) {
      const id = ++nextId;
      return new Promise((accept, reject) => {
        const timeout = setTimeout(() => {
          socket.removeEventListener('message', onMessage);
          reject(Error(`Chrome DevTools timed out: ${method}`));
        }, 3000);
        function onMessage(event) {
          const {id: responseId, result, error} = JSON.parse(event.data);
          if (responseId !== id) return;
          socket.removeEventListener('message', onMessage);
          clearTimeout(timeout);
          if (error) reject(Error(`${method}: ${error.message}`));
          else accept(result);
        }
        socket.addEventListener('message', onMessage);
        socket.send(JSON.stringify({id, method, params}));
      });
    },
  };
}

// Exercise the shipped renderer and its IPC contract in an isolated browser document.
async function checkSidebarWallpaper(cdp, chromium, renderer, {css, targets}) {
  const html = `<style data-dsh-liquid-glass></style>
    <div class="test_frame"><aside class="test_sidebarCol" style="height:80px">
      <button class="test_newSession" aria-label="New session"><span class="test_newSessionLabel">New session</span></button></aside>
      <div class="warm_centerCol" style="--dsw-alias-bg-base:#232034;width:360px;transition:width 200ms linear"><section>
        <div id="warm-chat" data-conversation-region="chat" data-content-phase="active" style="height:80px"></div>
      </section></div></div>`;
  await cdp.call('Page.navigate', {url: 'data:text/html,' + encodeURIComponent(html)});
  async function evaluate(expression) {
    const {result, exceptionDetails} = await cdp.call('Runtime.evaluate', {expression, returnByValue: true, awaitPromise: true});
    assert.ok(!exceptionDetails, exceptionDetails?.exception?.description);
    return result.value;
  }
  await poll(() => evaluate('!!document.querySelector(".test_sidebarCol")'), 'Missing sidebar fixture', chromium);
  await evaluate(`
    const sidebar = document.querySelector('aside'), button = sidebar.querySelector('button');
    button.style.transition = 'background-color 200ms ease';
    const fadingFill = () => button.getAnimations().some(animation => animation.transitionProperty === 'background-color');
    document.body.setAttribute('data-ds-dark-theme', '');
    const startupCover = document.createElement('div');
    startupCover.style.cssText = 'position:fixed;z-index:5;inset:0 0 auto;height:90px';
    document.body.append(startupCover);
    const style = document.querySelector('style'), calls = [];
    const rules = ${JSON.stringify(targets)};
    const nativeManifest = JSON.stringify(rules.map(rule => rule.selector.includes('[data-message-bubble]') ? {...rule, material:'regular'} : rule));
    style.textContent = ${JSON.stringify(css)};
    const wallpaper = document.createElement('canvas');
    wallpaper.width = 120;
    wallpaper.height = 80;
    const ctx = wallpaper.getContext('2d');
    ctx.fillStyle = '#302550';
    ctx.fillRect(0, 0, 60, 80);
    ctx.fillStyle = '#b7a6e1';
    ctx.fillRect(60, 0, 60, 80);
    sidebar.style.setProperty('--dsh-glass-sidebar-picture', 'url("' + wallpaper.toDataURL() + '")');
    sidebar.style.setProperty('background', 'var(--dsh-glass-sidebar-picture) center / cover');
    const warmChat = document.querySelector('#warm-chat');
    const warmBubble = document.createElement('div');
    warmBubble.dataset.messageBubble = '';
    warmBubble.style.cssText = 'width:100px;height:32px';
    warmChat.append(warmBubble);
    const chatStyle = document.createElement('style');
    chatStyle.textContent = '#warm-chat::before{content:"";background:url("' + wallpaper.toDataURL() + '") center / cover}';
    document.head.append(chatStyle);
    const webWallpaper = () => ['data:image/png', 'blob:'].some(source => getComputedStyle(sidebar).backgroundImage.includes(source));
    const webSamplesWallpaper = () => webWallpaper() && getComputedStyle(button).backdropFilter !== 'none';
    const marked = () => sidebar.hasAttribute('data-dsh-native-wallpaper');
    const glass = () => button.hasAttribute('data-dsh-native-glass');
    const webGlass = () => getComputedStyle(button).backgroundImage.includes('radial-gradient');
    const transparent = element => {
      const css = getComputedStyle(element);
      return css.backgroundColor === 'rgba(0, 0, 0, 0)' && css.backgroundImage === 'none';
    };
    let nativePanes = [], nativeFrames = [], rejectId, solids = [];
    const sidebarUploads = [];
    const coverUploads = [];
    let coverBlur;
    const chatUploads = [];
    const chatWidths = [];
    let paintTurn = 0;
    const handoffs = [];
    const tick = () => { paintTurn++; requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
    const transitions = new MutationObserver(() => handoffs.push([glass() ? 'native' : 'web', paintTurn, marked()]));
    transitions.observe(button, {attributes: true, attributeFilter: ['data-dsh-native-glass']});
    transitions.observe(sidebar, {attributes: true, attributeFilter: ['data-dsh-native-wallpaper']});
    const setVisible = visible => {
      Object.defineProperty(document, 'visibilityState', {configurable:true, value:visible ? 'visible' : 'hidden'});
      document.dispatchEvent(new Event('visibilitychange'));
    };
    let selectPluginTab, nativePluginTabs, acceptPluginTabs = true;
    window.dshGlassPilot = {
      available: async () => { calls.push('available'); return true; },
      onPluginTabSelected: fn => { selectPluginTab = fn; },
      setPluginTabs: config => {
        nativePluginTabs = acceptPluginTabs ? config : null;
        return acceptPluginTabs && config !== null;
      },
      show: async (frames, panes) => {
        nativePanes = panes.map(pane => pane.id);
        solids = panes.filter(pane => pane.solid);
        coverBlur = panes.find(pane => pane.id.startsWith('cover-'))?.blur;
        nativeFrames = frames;
        for (const pane of panes) {
          if (pane.id.startsWith('cover-') && pane.png) coverUploads.push(pane.png.byteLength);
          if (pane.id === 'sidebar' && pane.png) sidebarUploads.push(pane.png.byteLength);
          if (pane.id === 'chat' && pane.png) {
            chatUploads.push(pane.png);
          }
        }
        calls.push(panes.length ? 'upload' : 'clear');
        handoffs.push([frames.length ? 'install' : 'remove', paintTurn]);
        return frames.map(f => f.id);
      },
      updateGeometry: (frames, panes) => {
        nativePanes = panes.map(pane => pane.id);
        solids = panes.filter(pane => pane.solid);
        coverBlur = panes.find(pane => pane.id.startsWith('cover-'))?.blur;
        nativeFrames = frames;
        const chatPane = panes.find(pane => pane.id === 'chat');
        if (chatPane) chatWidths.push(chatPane.w);
        calls.push(panes.length ? 'geometry' : 'clear');
        handoffs.push([frames.length ? 'install' : 'remove', paintTurn]);
        return {ok:true, ids:frames.filter(f => f.id !== rejectId).map(f => f.id)};
      }
    };
  `);
  assert.ok(await evaluate('webGlass() && webSamplesWallpaper()'), 'Web glass must initially sample the sidebar wallpaper');
  await evaluate(renderer);
  assert.ok(await evaluate(`(async () => {
    window.dispatchEvent(new Event('focus'));
    document.dispatchEvent(new Event('scroll'));
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    return calls.length === 0 && !selectPluginTab && !marked() && !glass();
  })()`), 'Web mode must not request native IPC, including during startup and focus changes');
  await evaluate('style.dataset.dshNativeTargets = nativeManifest');
  await poll(() => evaluate(`calls.includes('upload') && calls.includes('geometry') &&
    paintTurn >= handoffs.find(([event]) => event === 'remove')[1] + 4`),
    'AppKit did not stage a backdrop behind the startup cover', chromium);
  assert.ok(await evaluate('!marked() && !glass() && webSamplesWallpaper()'),
    'A cold sidebar must keep its Web wallpaper and glass until AppKit can draw the primary button');
  await evaluate('startupCover.remove()');
  await poll(() => evaluate('marked() && glass()'), 'Failed to install sidebar wallpaper', chromium);
  await poll(() => evaluate("warmBubble.hasAttribute('data-dsh-native-glass')"),
    'Regular chat bubbles must have a native lens', chromium);
  assert.ok(await evaluate("handoffs.every(([event, , wallpaper]) => event !== 'web' || !wallpaper)"),
    'The sidebar must never suppress Web wallpaper while its primary control is still waiting for glass');
  assert.equal(await evaluate('webGlass() || webWallpaper()'), false, 'The Web button and wallpaper must yield to AppKit');
  const startPoint = await evaluate('button.getBoundingClientRect().toJSON()');
  await cdp.call('Input.dispatchMouseEvent', {type: 'mouseMoved', x: startPoint.x + 5, y: startPoint.y + 5});
  assert.ok(await evaluate("glass() && getComputedStyle(button).boxShadow.includes('inset')"),
    'New session must brighten without losing its native lens');
  await cdp.call('Input.dispatchMouseEvent', {type: 'mouseMoved', x: 1, y: 1});
  assert.ok(await evaluate("glass() && !getComputedStyle(button).boxShadow.includes('inset')"));
  assert.equal(await evaluate('sidebarUploads.length'), 1);
  await evaluate(`
    calls.length = 0;
    chatWidths.length = 0;
    const layoutFrame = warmChat.closest('.test_frame');
    layoutFrame.setAttribute('data-animating', 'true');
    const lostGlass = [];
    const watchGlass = new MutationObserver(changes => lostGlass.push(...changes));
    for (const node of [button, warmBubble]) watchGlass.observe(node, {attributeFilter:['data-dsh-native-glass']});
    warmChat.closest('.warm_centerCol').style.width = '140px';
  `);
  await poll(() => evaluate('chatWidths.at(-1) === 140'), 'Native chat backdrop did not follow the final width', chromium);
  assert.ok(await evaluate(`(() => {
    watchGlass.disconnect();
    layoutFrame.removeAttribute('data-animating');
    return !lostGlass.length && glass() && warmBubble.hasAttribute('data-dsh-native-glass');
  })()`), 'Grid transitions must not detach and reinstall visible glass');
  assert.ok(await evaluate('chatWidths.some(width => width > 140 && width < 360)'),
    'Native chat backdrop must follow intermediate layout widths');
  assert.ok(await evaluate("!calls.includes('upload') && warmChat.dataset.dshNativeWallpaper === 'chat'"),
    'Changing the chat width must retain the native wallpaper without re-encoding it');
  await evaluate(`
    calls.length = 0;
    handoffs.length = 0;
    const cycleFocus = async () => {
      for (const type of ['blur', 'focus', 'blur', 'focus']) {
        window.dispatchEvent(new Event(type));
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        if (!glass() || !marked() || !warmBubble.hasAttribute('data-dsh-native-glass') ||
            !transparent(button) || fadingFill() || webWallpaper()) return false;
      }
      return true;
    };
  `);
  assert.ok(await evaluate('cycleFocus()'), 'Visible inactive windows must keep native glass');
  assert.deepEqual(await evaluate('[handoffs.length, calls.length, sidebarUploads.length, chatUploads.length]'),
    [0, 0, 1, 1], 'Focus alone must not switch surfaces or send backdrop updates');
  await evaluate('setVisible(false)');
  await poll(() => evaluate("!glass() && !marked() && webGlass() && webSamplesWallpaper() && !nativePanes.length"),
    'Hidden documents must release native surfaces', chromium);
  await evaluate('setVisible(true)');
  await poll(() => evaluate('glass() && marked() && transparent(button)'), 'Visibility must restore native glass', chromium);
  await evaluate(`
    const updateGeometry = window.dshGlassPilot.updateGeometry;
    window.dshGlassPilot.updateGeometry = () => ({ok:false, error:'Test bridge outage'});
    button.style.transform = 'translateX(2px)';
  `);
  await poll(() => evaluate('!glass() && webGlass() && !marked() && !nativePanes.length'),
    'A failed bridge transaction must restore Web paint', chromium);
  await evaluate(`
    window.dshGlassPilot.updateGeometry = updateGeometry;
    button.style.transform = '';
    window.dispatchEvent(new Event('focus'));
  `);
  await poll(() => evaluate('glass() && marked() && transparent(button)'),
    'A failed bridge must retry when the window becomes active', chromium);
  await evaluate("calls.length = 0; sidebar.style.removeProperty('--dsh-glass-sidebar-picture')");
  await poll(() => evaluate("calls.includes('upload')"), 'The stock sidebar did not replace the themed backdrop', chromium);
  assert.ok(await evaluate("cycleFocus()"), 'The stock sidebar must also stay native when unfocused');
  await evaluate("calls.length = 0; style.dataset.dshNativeTargets = '[]'");
  await poll(() => evaluate("!marked() && !glass() && calls.includes('clear')"), 'Disable did not release backdrop', chromium);
  await evaluate('document.querySelector(".warm_centerCol").remove(); document.body.removeAttribute("data-ds-dark-theme"); setVisible(true)');
  await checkChatWindow(evaluate, chromium);
  await checkInteractiveSurfaces(cdp, evaluate, chromium);
  await checkPluginTabs(cdp, evaluate, chromium);
  await checkStickyPluginList(cdp, evaluate, chromium);
  await checkStandardMenus(cdp, evaluate, chromium);
}

async function checkStandardMenus(cdp, evaluate, chromium) {
  await evaluate(`
    document.body.innerHTML = '<style>body{margin:0}' +
      '.menu_frame {height:100vh;display:flex;background:purple}' +
      '.menu_sidebarCol {width:150px;background:navy} .menu_centerCol {flex:1}' +
      '[data-menu-material]{position:fixed;z-index:10;width:180px;height:80px;border-radius:12px;' +
      '--dsw-menu-surface-fill: rgb(120 70 180 / 60%);--dsw-alias-interactive-bg-hover:#8765a0;' +
      '--dsw-alias-interactive-bg-hover-danger:#b54d61;--dsw-alias-bg-base:#282333;' +
      '--dsw-alias-label-primary:#fff;--dsw-alias-state-error-primary:#ffdbe2}' +
      '[data-menu-material] > div {position:absolute;inset:0;background:var(--dsw-menu-surface-fill)}' +
      '[data-menu-material] > button {position:relative;display:block;width:100%;height:24px;border:0;' +
      'border-radius:5px;background:transparent}' +
      '[data-menu-material] > button:is(:hover, :focus-visible, ._selectedFill_abc_7) {' +
      'background:var(--dsw-alias-interactive-bg-hover)}' +
      '[data-menu-backing]{position:fixed;pointer-events:none}' +
      '</style><div class="menu_frame"><aside class="menu_sidebarCol">Sidebar</aside>' +
      '<main class="menu_centerCol">Outside the plugin page</main></div>';
    const shell = document.querySelector('.menu_frame');
    const menuRule = rules.filter(rule => rule.portal === 'menu');
    style.dataset.dshNativeTargets = JSON.stringify(menuRule);
    function openMenu(id, left, top, placement) {
      const element = document.createElement('div');
      element.role = 'menu';
      element.dataset.menuMaterial = 'translucent';
      if (placement === 'child') element.dataset.submenuLayout = 'side';
      else if (placement !== 'custom') element.dataset.anchorSide = 'bottom';
      element.style.cssText = 'left:' + left + 'px;top:' + top + 'px;--dsh-menu-anchor:--' + id;
      element.innerHTML = '<div aria-hidden="true"></div><button role="menuitem">Option</button>' +
        '<button role="menuitem" class="abc_danger">Remove</button>' +
        '<button role="menuitem" aria-disabled="true">Unavailable</button>';
      const backing = document.createElement('div');
      backing.dataset.menuBacking = '';
      backing.style.setProperty('--dsh-menu-anchor', '--' + id);
      document.body.append(element, backing);
      return {element, backing};
    }
    const parentMenu = openMenu('parent', 100, 100, 'standard');
    const menuNative = ({element, backing}) => element.hasAttribute('data-dsh-native-glass') &&
      backing.hasAttribute('data-dsh-native-menu-backing');
    const stockMenu = ({element, backing}) => !element.hasAttribute('data-dsh-native-glass') &&
      !backing.hasAttribute('data-dsh-native-menu-backing') && getComputedStyle(element.firstChild).visibility === 'visible';
    const menuFrame = () => nativeFrames.filter(frame => frame.level === 2 && frame.style === 'regular');
    const rowFrames = () => nativeFrames.filter(frame => frame.level === 2 && frame.style === 'clear');
    function rowColors(base) {
      const [surface, highlight] = [menuFrame()[0].tint, rowFrames()[0].tint];
      const mix = (rgb, [r, g, b, a]) => [r, g, b].map((v, i) => rgb[i] * (1 - a / 255) + v * a / 255);
      const menu = mix(base, surface);
      return [menu, mix(menu, highlight)];
    }
    const [option, danger, disabled] = parentMenu.element.querySelectorAll('button');
    const nativeRow = element => element.hasAttribute('data-dsh-native-glass');
    setVisible(true);
  `);
  await poll(() => evaluate('menuNative(parentMenu) && menuFrame().length === 1'), 'Missing native glass outside the plugin page', chromium);
  assert.deepEqual(await evaluate('menuFrame().map(({x,y,w,h,style,tint}) => [x,y,w,h,style,tint])'),
    [[100, 100, 180, 80, 'regular', [120, 70, 180, 153]]], 'The native frame must straddle the sidebar and follow the DSH palette');
  assert.ok(await evaluate(`shell.hasAttribute('data-dsh-native-menu-cutout') &&
    !document.elementsFromPoint(230, 140).includes(shell) && document.elementsFromPoint(30, 140).includes(shell) &&
    document.elementFromPoint(120, 110).getAttribute('role') === 'menuitem'`),
    'The cutout must reveal the underlay while preserving hit testing for menu items');

  await cdp.call('Input.dispatchMouseEvent', {type: 'mouseMoved', x: 135, y: 109});
  await poll(() => evaluate('nativeRow(option) && rowFrames().length === 1'), 'The hovered menu item must have native glass', chromium);
  const brightness = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const [darkMenu, darkHighlight] = await evaluate('rowColors([40,35,51])');
  assert.ok(brightness(darkHighlight) - brightness(darkMenu) >= 20, 'Dark menu highlights must raise the fill brightness');
  const darkTint = await evaluate('rowFrames()[0].tint');
  assert.ok(darkTint[2] > darkTint[0] && darkTint[0] > darkTint[1], 'The ordinary highlight retains its purple hue');
  assert.equal(await evaluate('getComputedStyle(option).backgroundColor'), 'rgba(0, 0, 0, 0)');
  await cdp.call('Input.dispatchMouseEvent', {type: 'mouseMoved', x: 135, y: 130});
  await poll(() => evaluate('!nativeRow(option) && nativeRow(danger)'), 'Moving over another row must transfer the glass', chromium);
  const dangerTint = await evaluate('rowFrames()[0].tint');
  assert.ok(dangerTint[0] > dangerTint[2] && dangerTint[2] > dangerTint[1], 'The danger highlight keeps its red hue');
  await cdp.call('Input.dispatchMouseEvent', {type: 'mouseMoved', x: 135, y: 157});
  await poll(() => evaluate('!nativeRow(danger) && !nativeRow(disabled) && rowFrames().length === 0'),
    'Disabled menu rows must keep their original paint', chromium);
  await evaluate('option.focus()');
  await poll(() => evaluate('option.matches(":focus-visible") && nativeRow(option)'), 'Keyboard focus must also use native glass', chromium);
  await evaluate('option.blur(); option.classList.add("_selectedFill_abc_7")');
  await poll(() => evaluate('nativeRow(option) && rowFrames().length === 1'), 'Selected fill must also use native glass', chromium);

  await evaluate(`parentMenu.element.style.setProperty('--dsw-menu-surface-fill', 'rgb(245 235 250 / 75%)');
    parentMenu.element.style.setProperty('--dsw-alias-bg-base', '#fafafa');
    parentMenu.element.style.setProperty('--dsw-alias-label-primary', '#222')`);
  await poll(() => evaluate('menuFrame()[0]?.tint[0] > 240 && rowFrames().length === 1'), 'The open menu must update to the light palette', chromium);
  const [lightMenu, lightHighlight] = await evaluate('rowColors([250,250,250])');
  assert.ok(brightness(lightMenu) - brightness(lightHighlight) >= 20, 'Light menu highlights must lower the fill brightness');

  await evaluate(`const childMenu = openMenu('child', 295, 135, 'child');
    const customMenu = openMenu('custom', 100, 235, 'custom');`);
  await poll(() => evaluate('menuNative(parentMenu) && menuNative(childMenu) && menuFrame().length === 2'),
    'A side-by-side submenu must have its own glass', chromium);
  assert.ok(await evaluate(`stockMenu(customMenu) && !document.elementsFromPoint(375, 160).includes(shell)`),
    'The shared cutout must include the submenu while custom surfaces keep their styling');
  await evaluate("childMenu.element.style.left = '240px'");
  await poll(() => evaluate(`stockMenu(parentMenu) && stockMenu(childMenu) && !shell.hasAttribute('data-dsh-native-menu-cutout')`),
    'An overlapping menu stack must preserve the original DSH paint', chromium);
  await evaluate('childMenu.element.remove(); childMenu.backing.remove()');
  await poll(() => evaluate('menuNative(parentMenu)'), 'The parent must recover the native material after its submenu closes', chromium);
  await evaluate('setVisible(false)');
  await poll(() => evaluate(`stockMenu(parentMenu) && !shell.hasAttribute('data-dsh-native-menu-cutout') &&
      menuFrame().length === 0 && rowFrames().length === 0 && !nativeRow(option)`),
    'Hiding the document must restore the stock material and drawing area', chromium);
  assert.ok(await evaluate("getComputedStyle(option).backgroundImage.includes('radial-gradient') && getComputedStyle(parentMenu.element.firstChild).backgroundImage.includes('radial-gradient')"),
    'Both menu and highlighted item need Web glass when AppKit releases them');
  await evaluate("parentMenu.element.style.setProperty('--dsw-menu-surface-fill', '#185078'); setVisible(true)");
  await poll(() => evaluate('menuNative(parentMenu) && menuFrame()[0]?.tint.join() === "24,80,120,255"'),
    'Showing the document must pick up an updated theme color', chromium);
  await evaluate('parentMenu.element.remove(); parentMenu.backing.remove()');
  await poll(() => evaluate(`menuFrame().length === 0 && !shell.hasAttribute('data-dsh-native-menu-cutout')`),
    'Closing the last menu must remove its cutout and native frame', chromium);
  await evaluate(`
    const portal = document.createElement('div');
    portal.dataset.documentPortal = '';
    portal.style.display = 'contents';
    document.body.append(portal);
    const modelPicker = openMenu('model-picker', 100, 100, 'custom');
    modelPicker.element.dataset.modelMenu = '';
    portal.append(modelPicker.element);
  `);
  await poll(() => evaluate('menuNative(modelPicker) && menuFrame().length === 1'), 'Missing model menu glass', chromium);
  await evaluate("modelPicker.element.role = 'group'; modelPicker.element.style.height = '124px'");
  await poll(() => evaluate('menuNative(modelPicker) && menuFrame()[0]?.h === 124'), 'Model list must resize the native lens', chromium);
  await evaluate(`
    const [chosenModel, activeModel, unavailableModel] = modelPicker.element.querySelectorAll('button');
    for (const item of [chosenModel, activeModel, unavailableModel]) item.role = 'menuitemradio';
    chosenModel.setAttribute('aria-checked', 'true');
    activeModel.dataset.highlighted = '';
    unavailableModel.dataset.highlighted = '';
  `);
  await cdp.call('Input.dispatchMouseEvent', {type: 'mouseMoved', x: 135, y: 109});
  await poll(() => evaluate('nativeRow(activeModel) && !nativeRow(chosenModel) && rowFrames().length === 1'),
    'The active model must win over the checked and hovered row', chromium);
  await evaluate('setVisible(false)');
  await poll(() => evaluate("stockMenu(modelPicker) && getComputedStyle(modelPicker.element.firstChild).backgroundImage.includes('radial-gradient')"),
    'Model list must fall back to Web glass', chromium);
  await evaluate(`const webOption = item => getComputedStyle(item).backgroundImage.includes('radial-gradient')`);
  assert.ok(await evaluate('webOption(activeModel) && !webOption(chosenModel) && !webOption(unavailableModel)'));
  await evaluate("modelPicker.element.role = 'menu'; delete activeModel.dataset.highlighted");
  assert.ok(await evaluate('webOption(chosenModel) && !webOption(activeModel)'), 'Effort options track hover');
  await evaluate('setVisible(true)');
  await poll(() => evaluate('nativeRow(chosenModel) && rowFrames().length === 1'), 'Effort options need native hover', chromium);
  await evaluate('portal.remove(); modelPicker.backing.remove()');
  await evaluate(`
    const inlineMenu = openMenu('commands', 100, 100, 'custom');
    inlineMenu.element.removeAttribute('role');
    inlineMenu.element.dataset.triggerMenu = '';
    shell.append(inlineMenu.element);
    const [firstCommand, nextCommand] = inlineMenu.element.querySelectorAll('button');
    firstCommand.role = nextCommand.role = 'option';
    firstCommand.setAttribute('aria-selected', 'true');
  `);
  await poll(() => evaluate("stockMenu(inlineMenu) && webOption(inlineMenu.element.firstChild) && webOption(firstCommand) && !webOption(nextCommand)"),
    'Inline commands need a readable menu and one active lens without a shell cutout', chromium);
  await evaluate("firstCommand.setAttribute('aria-selected','false'); nextCommand.setAttribute('aria-selected','true')");
  assert.ok(await evaluate('!webOption(firstCommand) && webOption(nextCommand)'), 'Glass follows the active command');
  await evaluate('inlineMenu.element.remove(); inlineMenu.backing.remove()');
  console.log('Verified shared Menu geometry, palette, child menus, cleanup and stock fallback.');
}

async function checkStickyPluginList(cdp, evaluate, chromium) {
  await evaluate(`
    document.body.innerHTML = \`
      <style>
        #sticky-panel { display: flex; flex-direction: column; height: 220px; }
        #sticky-body { display: flex; flex-direction: column; flex: 1; min-height: 0; overflow: auto; --plugin-header-scroll-padding: 60px; }
        [data-plugin-bar][data-natural] { position: sticky; top: 0; z-index: 2; flex: none; height: 68px; pointer-events: none;
          --plugin-header-rest-height: 68px; --plugin-header-compact-height: 52px; }
        #sticky-bar::before { content: ''; position: absolute; inset: 0 0 auto; height: 52px; background: black; }
        #sticky-bar header { height: 52px; }
        #sticky-toolbar { position: absolute; right: 0; top: 0; pointer-events: auto; --dsw-alias-button-primary-fill: pink; }
        #sticky-list { flex: none; height: 440px; background: purple; }
      </style>
      <div class="test_centerCol"><main id="sticky-panel" data-plugin-panel><div id="sticky-body" data-plugin-body>
        <div id="sticky-bar" data-plugin-bar data-natural data-scrolled>
          <header data-window-drag><div id="sticky-toolbar" data-plugin-toolbar>
            <div role="group" class="test_addGroup"><button>Add plugin</button></div>
          </div></header>
        </div>
        <section id="sticky-list">Plugin list</section>
      </div></main></div>\`;
    const stickyBody = document.querySelector('#sticky-body');
    const stickyBar = document.querySelector('#sticky-bar');
    const stickyList = document.querySelector('#sticky-list');
    const toolbarTransparent = () => getComputedStyle(stickyBar, '::before').opacity === '0';
    const listOccluded = () => {
      const {left, top} = stickyBar.getBoundingClientRect();
      return document.elementFromPoint(left + 20, top + 40) !== stickyList &&
        document.elementFromPoint(left + 20, top + 60) === stickyList;
    };
    stickyBody.scrollTop = 30;
    setVisible(true);
  `);
  await poll(() => evaluate('toolbarTransparent() && listOccluded()'), 'Missing the native sticky toolbar or its list clip', chromium);
  assert.ok(await evaluate(`stickyBody.getBoundingClientRect().top === stickyBar.getBoundingClientRect().top + 52 &&
    getComputedStyle(stickyList).clipPath === 'none'`), 'The scrollport itself must clip the list under the pinned toolbar');
  const {x, y} = await evaluate(`(() => {
    const {left, top} = stickyBody.getBoundingClientRect();
    return {x: left + 100, y: top + 130};
  })()`);
  await evaluate(`
    const requestFrame = window.requestAnimationFrame;
    const heldFrames = [];
    window.requestAnimationFrame = callback => requestFrame.call(window, () => heldFrames.push(callback));
  `);
  try {
    for (const [deltaY, offset] of [[110, 140], [60, 200], [-125, 75]]) {
      await cdp.call('Input.dispatchMouseEvent', {type: 'mouseWheel', x, y, deltaX: 0, deltaY});
      await poll(() => evaluate(`stickyBody.scrollTop === ${offset} && heldFrames.length > 0`),
        'Wheel input did not reach the scroller while bridge updates were held', chromium);
      assert.ok(await evaluate('toolbarTransparent() && listOccluded()'),
        'List text must stay below the native sticky header before bridge geometry updates');
    }
  } finally {
    await evaluate(`window.requestAnimationFrame = requestFrame;
      for (const callback of heldFrames) requestAnimationFrame(callback);`);
  }
  await evaluate('setVisible(false)');
  await poll(() => evaluate('!toolbarTransparent() && listOccluded()'),
    'The stock sticky header and list must return when hidden', chromium);
  await evaluate('stickyBar.remove()');
  await poll(() => evaluate('!stickyBody.hasAttribute("data-dsh-pinned-plugin-list")'),
    'Removing the toolbar must restore the full scrollport for detail pages', chromium);
}

async function checkChatWindow(evaluate, chromium) {
  await evaluate(`
    const center = document.createElement('div');
    center.className = 'test_centerCol';
    center.innerHTML = '<section><div data-conversation-region="chat" data-content-phase="active"></div></section>';
    document.body.append(center);
    const chat = center.querySelector('[data-conversation-region]');
    chat.style.cssText = 'height:100px;overflow:auto';
    const bubbleTheme = document.createElement('style');
    bubbleTheme.textContent = '[data-message-bubble] { background: rgba(100, 75, 135, .4); }';
    center.prepend(bubbleTheme);
    const measured = new Set();
    const bubbles = Array.from({length:200}, (_, i) => {
      const bubble = document.createElement('div');
      bubble.dataset.messageBubble = '';
      bubble.style.height = '20px';
      bubble.getBoundingClientRect = () => {
        measured.add(i);
        return Element.prototype.getBoundingClientRect.call(bubble);
      };
      chat.append(bubble);
      return bubble;
    });
    style.dataset.dshNativeTargets = JSON.stringify(rules.filter(rule => rule.selector.includes('[data-message-bubble]')));
  `);
  await poll(() => evaluate("bubbles[0].hasAttribute('data-dsh-native-glass')"), 'Missing first visible bubble', chromium);
  assert.ok(await evaluate('transparent(bubbles[0])'), 'A native chat bubble must not also paint a Web background');
  assert.ok(await evaluate('Math.max(...measured) <= 10'), 'Measured distant chat history on mount');
  await evaluate('chat.scrollTop = 2000');
  await poll(() => evaluate("bubbles[100].hasAttribute('data-dsh-native-glass') && !bubbles[0].hasAttribute('data-dsh-native-glass')"),
    'Native glass did not follow a jump to the middle of the conversation', chromium);
  assert.ok(await evaluate('transparent(bubbles[100])'), 'The bubble reached by scrolling must also have a clear Web background');
  assert.ok(await evaluate('!measured.has(60) && !measured.has(160)'), 'Measured unrelated history during a scroll jump');
  await evaluate('setVisible(false)');
  await poll(() => evaluate("!bubbles[100].hasAttribute('data-dsh-native-glass') && getComputedStyle(bubbles[100]).backgroundImage.includes('radial-gradient')"),
    'The visible bubble must recover its Web glass when hidden', chromium);
  await evaluate('setVisible(true)');
}

async function checkInteractiveSurfaces(cdp, evaluate, chromium) {
  const html = `<style>
    [data-row-key][aria-selected="true"], [data-row-key]:hover { background: rgba(100, 75, 135, .4); }
    #workspace .triangle, #workspace:hover .folder { display: none; }
    #workspace:hover .triangle { display: inline; }
    #compression:is([aria-expanded="true"], :hover) { background: rgb(60, 46, 76); }
  </style><div class="test_frame" style="display:flex;gap:16px;--dsw-alias-bg-base:#282333">
    <aside class="test_sidebarCol" data-slot="sidebar" style="width:160px">
      <nav class="test_panelList">
        <div id="nav" class="test_panelEntry"><button aria-current="page">Navigation</button></div>
        <button id="tool" class="test_panelRow" aria-expanded="true">Sidebar tool</button>
      </nav>
      <div id="current" data-row-key="session:current" aria-selected="true" style="border-inline:3px solid transparent">Active session</div>
      <div id="sidebar-scroll" style="height:48px;overflow:auto">
        <div id="workspace" data-row-key="workspace:idle" aria-expanded="false" style="height:24px"><span class="folder">Folder</span><span class="triangle">Triangle</span> Workspace</div>
        <div id="idle" data-row-key="session:idle" aria-selected="false" style="height:24px">Inactive session</div>
        <div style="height:24px"></div>
      </div>
      <div class="test_settingsArea"><div class="test_triggerRow"><button id="update" class="test_indicator" aria-disabled="false">Update</button></div></div>
      <div data-slot="sidebar.footer.action"><button id="footer" aria-current="page">Footer</button></div>
      <button id="sidebar-icon" class="test_iconButton test_toggle">Sidebar icon</button>
    </aside><div class="test_centerCol" style="width:340px"><div data-slot="main.conversation"><section id="conversation" data-phase="active" style="background:#282333">
      <header data-window-drag>
        <div data-slot="conversation.session.header.actions" style="display:contents">
          <button id="mode-action">Mode</button>
          <button id="goal-action">Goal</button>
          <button id="language-action">Language</button>
          <button id="disabled-action" disabled>Disabled</button>
          <span id="preset-label">Preset</span>
        </div>
        <div data-slot="conversation.session.header.utilities" style="display:contents">
          <button id="panel-toggle" data-session-panel-toggle aria-expanded="false" aria-labelledby="panel-name">
            <span><svg width="16" height="16"></svg></span><span id="panel-name">Session panel</span>
            <span aria-hidden="true"><span></span></span>
          </button>
          <button id="panel-unavailable" data-session-panel-toggle aria-disabled="true">Unavailable</button>
        </div>
        <div data-conversation-header-corner>
          <button id="expand-right" data-sidebar-right-expand class="_button_1ulci_2 _ghost_1ulci_46 _sm_1ulci_28 test_buttonOverride"
            aria-label="Open right sidebar"><svg width="15" height="15"></svg></button>
        </div>
        <div class="test_tabs">
          <button id="views-more" class="_button_1ulci_2 _ghost_1ulci_46 _sm_1ulci_28 test_viewsMore" aria-label="More conversation views">
            <svg width="13" height="13"></svg>
          </button>
          <button id="header-more" class="_button_1ulci_2 _ghost_1ulci_46 _sm_1ulci_28 test_headerMenuButton" aria-label="More">
            <span class="_icon_1ulci_78"><svg width="15" height="15"></svg></span>
          </button>
          <button id="plain-ghost" class="test_button test_ghost test_sm" aria-label="Plain action">
            <svg width="13" height="13"></svg><span>Plain action</span>
          </button>
          <button id="modifier-only" class="test_iconButtonDanger">Modifier only</button>
          <button id="disabled-icon" class="test_iconButton" aria-disabled="true">Disabled icon</button>
        </div>
      </header>
      <div><main data-conversation-region="chat" data-content-phase="active">
        <div id="chat-history">
          <div data-variant="think" data-expanded><div data-open><div id="thinking" data-disclosure-header>Thinking</div></div></div>
          <div data-step-process><button id="activity-summary" data-process-activity="tools" aria-expanded="true">Tools</button></div>
          <button id="compression" data-compaction-seq="8"><span data-compaction-icon="open">Compaction</span></button>
          <div class="test_titleGroup"><span id="preview" class="test_previewBadge">Preview</span></div>
          <div id="quote-surface" data-text-interaction-surface aria-hidden="true" style="position:relative;--dsw-alias-button-floating-fill:#2c2c2e"></div>
          <div data-turn-tail><div data-clock="end">
            <button id="action">Turn action</button>
            <span data-slot="conversation.chat.assistant-actions"><span data-slot-item>
              <button id="rating" aria-pressed="false">Like</button>
            </span></span>
            <div class="test_endInfo"><button id="usage" aria-haspopup="dialog" aria-expanded="true">Usage</button></div>
          </div></div>
        </div>
        <div data-conversation-scroll style="overflow:auto;height:140px">
          <div data-composer-seat style="padding-top:60px">
            <div class="test_heroWorkspaceRow"><button id="hero" aria-haspopup="menu" aria-expanded="false">Hero workspace</button></div>
          </div>
        </div>
      </main></div>
    </section></div></div><div data-sidebar-right-panel="push"><div data-dockkit-strip="pane1">
      <div data-dockkit-strip-chrome><button id="dock-fullscreen" data-sidebar-right-mode="fullscreen"
        class="_iconButton_123xe_534" aria-label="Fullscreen" style="color:rgb(230,220,255)"><svg width="16" height="16"></svg></button></div>
      <button id="dock-icon" class="_iconButton_123xe_534" aria-label="Split pane"><svg width="16" height="16"></svg></button>
      <button id="dock-add" class="_addTab_123xe_458" aria-label="New tab"><svg width="14" height="14"></svg></button>
    </div><div data-sidebar-right-guide>
      <button id="guide-files" data-sidebar-right-guide-entry="files">Files</button>
      <div id="guide-terminal" data-sidebar-right-guide-entry="terminal" style="background:#423857;border-radius:12px">
        <button id="launch" class="test_main" style="background:rgb(56,51,65)">Launch</button><button id="shell" aria-haspopup="menu" aria-expanded="false">Shell</button>
      </div>
      <button id="guide-more" class="test_entry" aria-haspopup="menu">More tools</button>
    </div></div><div style="position:absolute;inset:0;pointer-events:none"></div><section id="plain-pane" style="--dsw-alias-bg-base:#282333;background:#282333">
      <button id="ordinary" class="test_iconButton">Independent control</button>
    </section></div>`;
  await evaluate(`
    document.body.innerHTML = ${JSON.stringify(html)};
    style.dataset.dshNativeTargets = JSON.stringify(rules);
    const fixture = id => document.getElementById(id);
    const native = id => fixture(id).hasAttribute('data-dsh-native-glass');
    const web = id => getComputedStyle(fixture(id)).backgroundImage.includes('radial-gradient');
    const lit = id => getComputedStyle(fixture(id)).boxShadow.includes('64px');
    const plainHistory = () => ['activity-summary', 'compression'].every(id =>
      !native(id) && !web(id) && !lit(id) && getComputedStyle(fixture(id)).backdropFilter === 'none');
    const regularFrame = id => materialFrame(id, 'regular');
    const materialFrame = (id, material) => {
      const rect = fixture(id).getBoundingClientRect();
      return native(id) && nativeFrames.some(frame => frame.style === material
        && frame.x === rect.x && frame.y === rect.y && frame.w === rect.width && frame.h === rect.height);
    };
    const pointerHandoffs = [];
    document.addEventListener('pointerover', event => {
      const id = event.target.closest('#idle, #workspace, #action, #usage')?.id;
      if (!id) return;
        queueMicrotask(() => pointerHandoffs.push({id, native: native(id), oldRow: id === 'workspace' && native('idle')}));
    });
  `);
  async function hover(id) {
    const {x, y} = id === null ? {x: 1, y: 1} : await evaluate(`(() => {
      const rect = fixture(${JSON.stringify(id)}).getBoundingClientRect();
      return {x: rect.left + rect.width / 2, y: rect.top + rect.height / 2};
    })()`);
    await cdp.call('Input.dispatchMouseEvent', {type: 'mouseMoved', x, y});
  }
  await hover(null);
  await poll(() => evaluate("getComputedStyle(fixture('conversation')).backgroundColor === 'rgba(0, 0, 0, 0)'"),
    'The conversation background above the content factory must expose AppKit', chromium);
  const persistent = ['nav', 'tool', 'current', 'update', 'footer', 'thinking', 'preview', 'usage'];
  await poll(() => evaluate(`${JSON.stringify(persistent)}.every(native)`),
    'Selected, expanded or persistent glass did not reach the bridge', chromium);
  assert.ok(await evaluate(`${JSON.stringify(persistent)}.every(id => id === 'thinking' ? !web(id) : transparent(fixture(id)))`),
    'A native surface must not also paint a Web background');
  assert.equal(await evaluate("['idle', 'workspace', 'action', 'hero'].some(id => native(id) || web(id))"), false,
    'Idle controls must have neither native nor Web glass');
  await poll(() => evaluate("regularFrame('thinking') && plainHistory()"),
    'Only the independent thinking header should use native Regular', chromium);
  await evaluate(`
    fixture('chat-history').insertAdjacentHTML('afterbegin',
      '<div data-question-reply="settled" id="reply-row"><div><div id="reply-face" style="background:#282828">' +
      '<dl style="margin:0"><div><dt>Format?</dt><dd>Text</dd></div><div><dt>Language?</dt><dd>Chinese</dd></div></dl>' +
      '</div></div><div id="reply-actions"><span>12:00</span><button>Copy</button></div></div>');
  `);
  await poll(() => evaluate("native('reply-face') && !native('reply-row') && !native('reply-actions')"),
    'Answered questions need one lens around the content only', chromium);
  await evaluate('setVisible(false)');
  await poll(() => evaluate("web('reply-face') && !native('reply-face') && !web('reply-actions')"),
    'Answered questions must recover Web glass when hidden', chromium);
  await evaluate(`
    fixture('reply-face').innerHTML = '<p>Plain reply</p>';
    style.dataset.dshNativeTargets = JSON.stringify(rules.map(rule => rule.selector.includes('[data-message-bubble]') ? {...rule, material:'regular'} : rule));
    setVisible(true);
  `);
  await poll(() => evaluate("regularFrame('reply-face')"), 'Plain reply must recover native glass', chromium);
  await evaluate("fixture('reply-row').remove(); style.dataset.dshNativeTargets = JSON.stringify(rules)");
  await evaluate(`
    const dock = fixture('hero').closest('[data-composer-seat]');
    dock.insertAdjacentHTML('afterbegin',
      '<section id="todo" data-testid="todo-panel">Todo</section>' +
      '<div data-goal-bar><div id="goal">Goal</div></div>' +
      '<div data-queue-dock><div id="queue">Queue</div></div>');
    const cards = ['todo', 'goal', 'queue'];
  `);
  await poll(() => evaluate('cards.every(regularFrame)'), 'Dock cards need separate Regular frames', chromium);
  assert.equal(await evaluate('getComputedStyle(dock).backdropFilter'), 'none');
  assert.ok(await evaluate("cards.every(id => getComputedStyle(fixture(id)).backdropFilter === 'blur(8px)')"),
    'Dock cards must obscure transcript text before SVG filters become available');
  await evaluate("fixture('todo').style.height = '38px'; fixture('goal').innerHTML = '<textarea>Editing</textarea>'");
  await poll(() => evaluate('cards.every(regularFrame)'), 'Resized dock frames did not follow editing', chromium);
  await evaluate("fixture('todo').remove(); fixture('goal').parentElement.remove(); fixture('queue').parentElement.remove()");
  await poll(() => evaluate("getComputedStyle(dock).backdropFilter === 'none'"), 'Dock blur survived removal', chromium);
  await evaluate(`
    const quoteSurface = fixture('quote-surface');
    const openQuote = () => {
      quoteSurface.setAttribute('aria-hidden', 'false');
      quoteSurface.innerHTML = '<div data-slot="conversation.chat.text-interaction" style="display:contents">' +
        '<div id="quote" data-selection-action-bar style="display:inline-flex;background:rgb(61, 54, 72);border-radius:999px"><button class="test_action">Quote text</button></div></div>';
    };
    let quoteFirstPaint;
    openQuote();
    // Queue after the mutation observer schedules the first geometry update.
    queueMicrotask(() => requestAnimationFrame(() => { quoteFirstPaint = native('quote'); }));
  `);
  await poll(() => evaluate("typeof quoteFirstPaint === 'boolean'"), 'First quote paint was not recorded', chromium);
  assert.ok(await evaluate('quoteFirstPaint'), 'An open quote must use native glass on the first geometry update');
  await poll(() => evaluate("native('quote') && nativeFrames.some(frame => frame.style === 'regular' && frame.radius === 999)"),
    'The selection action must use native Regular glass with its original capsule shape', chromium);
  assert.ok(await evaluate("!web('quote') && !fixture('quote').firstElementChild.hasAttribute('data-dsh-native-glass')"),
    'The selection bar owns one lens for all its actions');
  assert.deepEqual(await evaluate(`[
    getComputedStyle(fixture('quote')).backdropFilter,
    getComputedStyle(quoteSurface, '::before').content,
    getComputedStyle(fixture('thinking')).backdropFilter,
  ]`), ['blur(8px)', 'none', 'blur(8px)'],
    'The quote capsule and sticky reasoning header must obscure underlying text');
  await evaluate('setVisible(false)');
  await poll(() => evaluate("!native('quote') && web('quote') && getComputedStyle(fixture('quote')).backdropFilter !== 'none' && getComputedStyle(quoteSurface, '::before').content === 'none'"),
    'The selection action must use its original appearance when hidden', chromium);
  await evaluate('setVisible(true)');
  await poll(() => evaluate("native('quote')"), 'The open selection action must regain native glass', chromium);
  await evaluate(`
    const closedQuote = fixture('quote');
    quoteSurface.setAttribute('aria-hidden', 'true');
    closedQuote.remove();
  `);
  await poll(() => evaluate("!closedQuote.hasAttribute('data-dsh-native-glass') && !nativeFrames.some(frame => frame.style === 'regular' && frame.radius === 999)"),
    'Closing the selection action must remove its native frame', chromium);
  await evaluate('openQuote()');
  await poll(() => evaluate("native('quote')"), 'A new selection must get a new glass surface', chromium);
  await evaluate("quoteSurface.setAttribute('aria-hidden', 'true'); fixture('quote').remove()");
  for (const id of ['idle', 'workspace', 'action']) {
    await hover(id);
    await poll(() => evaluate(`native(${JSON.stringify(id)})`), `Missing native hover glass for ${id}`, chromium);
    assert.ok(await evaluate(`transparent(fixture(${JSON.stringify(id)}))`), `A native hover surface must not also paint a Web background: ${id}`);
  }
  assert.ok(await evaluate("native('current') && !native('idle') && !native('workspace')"));
  await evaluate("fixture('usage').setAttribute('aria-expanded', 'false')");
  await poll(() => evaluate("!native('usage')"), 'Closing usage must clear its idle native glass', chromium);
  await hover('usage');
  await poll(() => evaluate("native('usage')"), 'Missing native hover for the closed usage button', chromium);
  const handoffs = await evaluate('pointerHandoffs');
  assert.deepEqual([...new Set(handoffs.map(({id}) => id))], ['idle', 'workspace', 'action', 'usage']);
  assert.deepEqual(handoffs.filter(({native, oldRow}) => !native || oldRow), [],
    'Native hover must take ownership during the input turn without a departed row');
  await evaluate(`
    fixture('mode-action').parentElement.insertAdjacentHTML('beforeend',
      '<span><span id="late-action" role="button" tabindex="0" style="display:inline-block">Late action</span></span>');
  `);
  for (const id of ['mode-action', 'goal-action', 'language-action', 'late-action']) {
    await hover(id);
    await poll(() => evaluate(`native('${id}') && transparent(fixture('${id}'))`),
      `Missing native hover for the title slot action ${id}`, chromium);
  }
  await hover('goal-action');
  await poll(() => evaluate("native('goal-action') && lit('goal-action')"), 'Native hover must remain visible over a solid background', chromium);
  await evaluate("fixture('goal-action').setAttribute('aria-expanded', 'true')");
  await hover(null);
  await poll(() => evaluate("!native('goal-action') && lit('goal-action')"), 'An open menu must keep its trigger highlighted', chromium);
  await evaluate("fixture('goal-action').setAttribute('aria-expanded', 'false')");
  await poll(() => evaluate("!lit('goal-action')"), 'Closing the menu must release the highlight', chromium);
  for (const id of ['disabled-action', 'preset-label', 'panel-unavailable']) {
    await hover(id);
    await poll(() => evaluate(`!native('${id}') && !web('${id}') && !native('late-action')`),
      `Unexpected glass on the title slot item ${id}`, chromium);
  }
  await hover('rating');
  await poll(() => evaluate("native('rating') && lit('rating')"), 'Feedback inside a list slot needs glass', chromium);
  await evaluate("fixture('rating').setAttribute('aria-pressed','true'); fixture('rating').setAttribute('data-active','')");
  await hover(null);
  await poll(() => evaluate("native('rating')"), 'Selected rating should retain glass', chromium);
  await evaluate("fixture('rating').setAttribute('aria-pressed','false'); fixture('rating').removeAttribute('data-active')");
  await poll(() => evaluate("!native('rating')"), 'Clearing feedback should release glass', chromium);
  await hover('panel-toggle');
  await poll(() => evaluate("native('panel-toggle') && lit('panel-toggle')"), 'Missing session panel hover', chromium);
  await evaluate("fixture('panel-toggle').setAttribute('aria-expanded', 'true')");
  await hover(null);
  await poll(() => evaluate("!native('panel-toggle') && lit('panel-toggle')"), 'Open panel must retain its highlight', chromium);
  await evaluate("fixture('panel-toggle').setAttribute('aria-expanded', 'false')");
  await poll(() => evaluate("!lit('panel-toggle')"), 'Closed panel must release its highlight', chromium);
  const iconButtons = ['sidebar-icon', 'expand-right', 'views-more', 'header-more'];
  for (const id of iconButtons) {
    await hover(id);
    await poll(() => evaluate(`native('${id}') && transparent(fixture('${id}'))`),
      `Missing native hover for the shared icon button ${id}`, chromium);
  }
  for (const id of ['plain-ghost', 'modifier-only', 'disabled-icon']) {
    await hover(id);
    await poll(() => evaluate(`!native('${id}') && !web('${id}') && !native('header-more')`),
      `Unexpected shared glass on ${id}`, chromium);
  }
  await hover('ordinary');
  await poll(() => evaluate("native('ordinary') && transparent(fixture('plain-pane')) && nativePanes.some(id => id.startsWith('surface-'))"),
    'A new layout branch must acquire a backing automatically', chromium);
  await evaluate("window.plainBacking = solids.find(p => p.x === fixture('plain-pane').getBoundingClientRect().x).id");
  await hover(null);
  await poll(() => evaluate("!native('ordinary')"), 'Idle controls must release their lens', chromium);
  assert.ok(await evaluate("nativePanes.includes(plainBacking) && transparent(fixture('plain-pane'))"),
    'The flat column backing must survive the gap between hover targets');
  await hover('ordinary');
  await poll(() => evaluate("native('ordinary')"), 'The lens must resume over its retained backing', chromium);
  await evaluate("fixture('plain-pane').style.backgroundImage = 'linear-gradient(red, blue)'");
  await poll(() => evaluate("web('ordinary') && !native('ordinary') && !fixture('plain-pane').hasAttribute('data-dsh-native-fill')"),
    'An unsupported backdrop must stay in Chromium', chromium);
  await poll(() => evaluate("!nativePanes.includes(plainBacking)"), 'Unsafe backing must retire after Web paint', chromium);
  await evaluate("fixture('plain-pane').style.backgroundImage = 'none'");
  await poll(() => evaluate("native('ordinary')"), 'Solid backdrops must recover automatically', chromium);
  await evaluate("fixture('plain-pane').setAttribute('data-animating', '')");
  await poll(() => evaluate("!native('ordinary') && web('ordinary')"), 'Animation must return paint to Chromium', chromium);
  await evaluate("fixture('plain-pane').removeAttribute('data-animating')");
  await poll(() => evaluate("native('ordinary')"), 'Geometry must recover after animation', chromium);
  await hover(null);
  await evaluate(`
    const guide = fixture('guide-files').closest('[data-sidebar-right-guide]');
    const guideCards = ['guide-files', 'guide-terminal', 'guide-more'];
    const clearCards = () => guideCards.every(id => materialFrame(id, 'clear') && !web(id));
    guide.style.setProperty('--dsh-glass-cover-image', 'url("' + wallpaper.toDataURL() + '")');
    guide.style.setProperty('--dsh-glass-cover-opacity', '0.42');
    guide.style.setProperty('--dsh-glass-cover-blur', '3px');
  `);
  await poll(() => evaluate("clearCards() && guide.dataset.dshNativeWallpaper === 'cover' && nativePanes.some(id => id.startsWith('cover-'))"),
    'The guide must sample its wallpaper with permanent Clear lenses', chromium);
  assert.ok(await evaluate('!guideCards.some(lit)'), 'Resting cards must not be highlighted');
  assert.equal(await evaluate('coverBlur'), 3);
  await evaluate(`
    const lastWidth = guide.getBoundingClientRect().width;
    const coverCount = coverUploads.length;
    guide.style.setProperty('--dsh-glass-cover-blur', '0px');
  `);
  await poll(() => evaluate('coverBlur === 0 && coverUploads.length === coverCount'),
    'A blur-only change must reach AppKit without reuploading the cover', chromium);
  await evaluate(`
    guide.style.width = (lastWidth - 6) + 'px';
  `);
  await poll(() => evaluate("clearCards() && coverCount > 0 && nativePanes.some(id => id.startsWith('cover-')) && guide.getBoundingClientRect().width < lastWidth"),
    'The cover must remain installed during resize', chromium);
  for (const id of ['guide-files', 'guide-more', 'launch']) {
    await hover(id);
    const card = id === 'launch' ? 'guide-terminal' : id;
    await poll(() => evaluate(`native('${card}') && !web('${card}') && lit('${card}')`), 'Missing guide glass on ' + card, chromium);
  }
  assert.ok(await evaluate("transparent(fixture('launch'))"), 'The launch button must not obscure the terminal lens');
  assert.ok(await evaluate('coverUploads.length === coverCount'), 'Resizing and hovering should reuse the wallpaper');
  await evaluate(`
    const fileRect = fixture('guide-files').getBoundingClientRect();
    rejectId = nativeFrames.find(f => f.x === fileRect.x && f.y === fileRect.y).id;
    fixture('guide-files').style.width = (fileRect.width + 1) + 'px';
  `);
  await hover('guide-files');
  await poll(() => evaluate("!native('guide-files') && web('guide-files') && native('current')"), 'A rejected lens alone must fall back', chromium);
  await evaluate("rejectId = undefined");
  await hover('shell');
  await poll(() => evaluate("materialFrame('shell', 'clear') && clearCards() && !lit('guide-terminal')"),
    'The shell picker must keep the card and highlight the arrow independently', chromium);
  await evaluate("fixture('shell').setAttribute('aria-expanded', 'true')");
  await hover('launch');
  await poll(() => evaluate("native('guide-terminal') && transparent(fixture('launch')) && !native('shell')"),
    'An expanded shell picker must allow hover on the launch area', chromium);
  await hover('shell');
  await poll(() => evaluate("materialFrame('shell', 'clear') && clearCards() && !lit('guide-terminal')"),
    'Returning to the open picker must preserve the parent lens', chromium);
  await evaluate("fixture('shell').setAttribute('aria-expanded', 'false')");
  await hover('launch');
  assert.ok(await evaluate("native('guide-terminal') && !native('shell')"),
    'Returning from the nested picker must switch glass in the input turn');
  await evaluate(`
    const picker = document.createElement('div');
    const backingPicker = document.createElement('div');
    const launchRect = fixture('launch').getBoundingClientRect();
    picker.setAttribute('role','menu');
    picker.dataset.menuMaterial = 'translucent';
    picker.dataset.anchorSide = 'bottom';
    picker.style.cssText = 'position:fixed;z-index:100;width:42px;height:32px;--dsh-menu-anchor:--picker;--dsw-menu-surface-fill:#423857;left:' +
      (launchRect.left - 32) + 'px;top:' + launchRect.top + 'px';
    backingPicker.dataset.menuBacking = '';
    backingPicker.style.setProperty('--dsh-menu-anchor','--picker');
    document.body.append(picker,backingPicker);
  `);
  await poll(() => evaluate("picker.hasAttribute('data-dsh-native-glass') && clearCards()"),
    'A partially covered guide card must stay Clear behind the open picker', chromium);
  for (const id of ['guide-files','launch','guide-files','launch']) {
    await hover(id);
    assert.ok(await evaluate(`clearCards() && lit('${id === 'launch' ? 'guide-terminal' : 'guide-files'}') &&
      !lit('${id === 'launch' ? 'guide-files' : 'guide-terminal'}')`), 'Only the highlight should move between guide cards');
  }
  await evaluate('picker.remove(); backingPicker.remove()');
  await hover('dock-fullscreen');
  await poll(() => evaluate("native('dock-fullscreen') && !web('dock-fullscreen')"), 'Fullscreen must use AppKit', chromium);
  for (const id of ['dock-icon', 'dock-add']) {
    await hover(id);
    await poll(() => evaluate(`native('${id}') && !web('${id}')`),
      `Missing native glass for dock toolbar button ${id}`, chromium);
  }
  await evaluate('setVisible(false)');
  await hover('guide-files');
  await poll(() => evaluate("guideCards.every(id => web(id) && !native(id)) && !guide.hasAttribute('data-dsh-native-wallpaper')"), 'Guide must fall back when hidden', chromium);
  await hover('dock-fullscreen');
  await poll(() => evaluate(`web('dock-fullscreen') && (() => {
    const ctx = document.createElement('canvas').getContext('2d');
    ctx.fillStyle = getComputedStyle(fixture('dock-fullscreen')).backgroundColor;
    ctx.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
    return r > 210 && g > 200 && b > 245 && a >= 30 && a <= 36;
  })()`), 'Fullscreen must tint the glass centre with its icon colour', chromium);
  await hover('panel-toggle');
  await poll(() => evaluate("web('panel-toggle') && !native('panel-toggle')"), 'Missing Web session panel hover', chromium);
  await hover('views-more');
  await poll(() => evaluate("web('views-more') && !native('views-more')"),
    'Hiding must restore Web hover for the shared icon button', chromium);
  await hover('mode-action');
  await poll(() => evaluate("web('mode-action') && !native('mode-action')"),
    'Hiding must restore Web hover for title slot buttons', chromium);
  await evaluate('setVisible(true)');
  await cdp.call('DOM.enable');
  await cdp.call('CSS.enable');
  const {root} = await cdp.call('DOM.getDocument');
  async function forceHover(selector, hovering) {
    const {nodeId} = await cdp.call('DOM.querySelector', {nodeId: root.nodeId, selector});
    await cdp.call('CSS.forcePseudoState', {nodeId, forcedPseudoClasses: hovering ? ['hover'] : []});
  }
  await hover('workspace');
  await poll(() => evaluate("native('workspace') && !native('usage')"),
    'Moving from usage to the workspace must switch native hover glass', chromium);
  await evaluate(`
    const actions = document.createElement('span');
    actions.innerHTML = '<button id="row-menu" data-context-menu-trigger aria-expanded="false">...</button>' +
      '<button id="row-add" class="test_iconButton">+</button>';
    fixture('workspace').replaceChildren(...fixture('workspace').querySelectorAll('span'), actions);
    const sidebarLevel = (id, level) => {
      const rect = fixture(id).getBoundingClientRect();
      return native(id) && nativeFrames.some(f => f.sidebarGroup && (f.level ?? 0) === level &&
        f.x === rect.x && f.y === rect.y && f.w === rect.width);
    };
  `);
  for (const id of ['row-menu', 'row-add']) {
    await hover(id);
    await poll(() => evaluate(`sidebarLevel('workspace', 0) && sidebarLevel('${id}', 1)`),
      'Nested actions must stay above the grouped workspace lens', chromium);
  }
  await evaluate("fixture('current').append(actions)");
  await hover('row-menu');
  await poll(() => evaluate("sidebarLevel('current', 0) && sidebarLevel('row-menu', 1) && !native('row-add')"),
    'Only the hovered action should have a second lens on the selected session', chromium);
  await evaluate('setVisible(false)');
  await poll(() => evaluate("web('row-menu') && web('current') && !native('row-menu')"),
    'Nested actions must retain Web fallback', chromium);
  await evaluate("actions.remove(); fixture('workspace').append(' Workspace'); setVisible(true)");
  await hover('workspace');
  await poll(() => evaluate("native('workspace')"), 'Workspace glass must recover when visible', chromium);
  // Control CSS hover independently of the position reported to the renderer.
  await forceHover('#workspace', true);
  await hover(null);
  await evaluate(`
    const workspace = fixture('workspace');
    const scroller = fixture('sidebar-scroll');
    const bounds = workspace.getBoundingClientRect();
    const pointer = [bounds.left + bounds.width / 2, bounds.top + bounds.height / 2];
    const triangle = () => getComputedStyle(workspace.querySelector('.triangle')).display !== 'none';
    workspace.dispatchEvent(new PointerEvent('pointerover', {bubbles:true, pointerType:'mouse', clientX:pointer[0], clientY:pointer[1]}));
    workspace.setAttribute('aria-expanded', 'true');
    scroller.scrollTop = 16;
  `);
  const nextPaint = () => cdp.call('Runtime.evaluate', {
    expression: 'new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))', awaitPromise: true,
  });
  await nextPaint();
  assert.ok(await evaluate("document.elementFromPoint(...pointer) === fixture('idle') && workspace.matches('#workspace:hover') && triangle()"),
    'Fixture must preserve the old DSH hover while the pointer hits the next row');
  assert.ok(await evaluate("native('workspace') && !native('idle') && transparent(workspace)"),
    'Glass must stay with the DSH hover and triangle during scrolling');
  await forceHover('#workspace', false);
  await forceHover('#idle', true);
  await evaluate("scroller.dispatchEvent(new Event('scrollend'))");
  await poll(() => evaluate("native('idle') && !native('workspace')"),
    'Glass must switch when DSH moves the hover at scroll end', chromium);
  assert.ok(await evaluate('!triangle() && transparent(workspace)'), 'The old row must release its glass and triangle together');
  await forceHover('#idle', false);
  await evaluate("scroller.dispatchEvent(new Event('scrollend'))");
  await poll(() => evaluate("!native('idle') && !native('workspace')"), 'Leaving the list must clear hover glass', chromium);
  await evaluate('scroller.scrollTop = 0');

  await hover('compression');
  // Headless mouse dispatch can move the pointer without updating the CSS hover state.
  await forceHover('#compression', true);
  assert.equal(await evaluate("getComputedStyle(fixture('compression')).backgroundColor"), 'rgb(60, 46, 76)',
    'Compaction must retain host hover styling');
  assert.ok(await evaluate(`(async () => {
    const row = fixture('activity-summary');
    for (const length of [1, 12, 4, 24]) {
      row.textContent = 'Thinking ' + '…'.repeat(length);
      row.setAttribute('data-process-activity', length === 1 ? 'tools' : 'thinking');
      fixture('compression').disabled = length === 4;
      await new Promise(requestAnimationFrame);
      if (!plainHistory()) return false;
    }
    return true;
  })()`), 'Streaming activity and compaction must remain plain during updates');
  await evaluate('setVisible(false)');
  await poll(() => evaluate("!native('current') && web('current')"), 'Hiding must restore Web glass in the sidebar', chromium);
  assert.equal(await evaluate("getComputedStyle(fixture('conversation')).backgroundColor"), 'rgb(40, 35, 51)',
    'Losing the native wallpaper must restore the original conversation background');
  assert.ok(await evaluate("plainHistory() && web('thinking')"), 'Hiding must restore Web reading surfaces');
  await forceHover('#compression', false);
  await evaluate('setVisible(true)');
  await hover(null);
  await evaluate("fixture('chat-history').remove(); fixture('hero').closest('main').dataset.contentPhase = 'hero'");
  await evaluate(`
    dock.insertAdjacentHTML('beforeend', '<div data-composer-card id="input-card" style="position:relative;background:linear-gradient(red,blue) #322a40;--dsw-alias-button-info-fill:#feaade">' +
      '<div class="_row_abc_1"><button id="composer-add" class="test_add" aria-haspopup="listbox">+</button><button id="model" aria-expanded="false">Model</button>' +
      '<button id="voice" data-state="recording">Mic</button><button id="send" class="test_primary" disabled>Send</button></div></div>');
  `);
  assert.ok(await evaluate("web('composer-add') && getComputedStyle(fixture('composer-add')).boxShadow.includes('0.12') && !web('model')"), 'Only the add button has idle glass');
  await hover('composer-add');
  assert.ok(await evaluate("web('composer-add') && getComputedStyle(fixture('composer-add')).boxShadow.includes('0.2')"), 'Hover brightens the persistent lens');
  await hover('model');
  assert.ok(await evaluate("web('composer-add') && getComputedStyle(fixture('composer-add')).boxShadow.includes('0.12')"), 'Leaving restores idle glass');
  await evaluate("fixture('composer-add').disabled = true");
  assert.ok(await evaluate("!web('composer-add') && !native('composer-add')"));
  await evaluate("fixture('composer-add').disabled = false");
  await poll(() => evaluate("web('model') && !native('model')"), 'Complex input background must keep Web fallback', chromium);
  await evaluate("fixture('model').setAttribute('aria-expanded', 'true')");
  await hover('voice');
  await nextPaint();
  assert.ok(await evaluate("web('model') && !web('voice') && !native('voice')"));
  await evaluate(`fixture('model').removeAttribute('aria-expanded'); fixture('model').innerHTML = '<span class="test_chevronOpen">Permission</span>'`);
  await hover('send');
  await nextPaint();
  assert.ok(await evaluate("web('model') && lit('model')"), 'Permission menu must retain its active background');
  assert.ok(await evaluate("!web('send') && !native('send')"));
  await evaluate("fixture('input-card').style.background = '#322a40'");
  await poll(() => evaluate("native('composer-add') && regularFrame('model') && fixture('input-card').dataset.dshLensLayer === 'card' && getComputedStyle(fixture('input-card'), '::before').backgroundColor === 'rgb(50, 42, 64)'"), 'Solid card must retain its fill around native controls', chromium);
  await evaluate(`
    fixture('input-card').insertAdjacentHTML('beforeend',
      '<div data-composer-overlay><div id="commands" data-trigger-menu data-menu-material="translucent" ' +
      'style="position:absolute;bottom:100%;left:0;width:200px;height:50px;z-index:10;--dsh-menu-anchor:--commands;--dsw-menu-surface-fill:#423857">' +
      '<button id="command" role="option" aria-selected="true">Plan</button>' +
      '<button id="command-next" role="option" aria-selected="false">Feedback</button></div></div>');
    document.body.insertAdjacentHTML('beforeend','<div id="commands-base" data-menu-backing style="--dsh-menu-anchor:--commands"></div>');
  `);
  await poll(() => evaluate("regularFrame('commands') && native('command') && !native('command-next') && !document.querySelector('[data-dsh-native-menu-cutout]')"),
    'An inline picker must expose native glass without clipping its own shell', chromium);
  await evaluate("fixture('command').ariaSelected = 'false'; fixture('command-next').ariaSelected = 'true'");
  await poll(() => evaluate("native('command-next') && !native('command')"), 'Inline glass must follow keyboard selection', chromium);
  await evaluate("fixture('commands').remove(); fixture('commands-base').remove()");
  await evaluate("fixture('input-card').style.background = 'transparent'; fixture('send').disabled = false");
  await hover('model');
  await poll(() => evaluate("regularFrame('model') && !web('model')"), 'Transparent input should expose native Regular', chromium);
  await poll(() => evaluate("native('composer-add') && !web('composer-add')"), 'Native add lens must persist off hover', chromium);
  await hover('composer-add');
  assert.ok(await evaluate("native('composer-add') && getComputedStyle(fixture('composer-add')).boxShadow.includes('0.2')"));
  await hover('send');
  await poll(() => evaluate("regularFrame('send')"), 'Enabled primary action needs glass', chromium);
  await evaluate("fixture('input-card').remove()");
  await hover('hero');
  await poll(() => evaluate("native('hero')"), 'Missing native glass inside the hero composer seat', chromium);
  await evaluate(`
    let heroGlassRemoved = false;
    new MutationObserver(records => { heroGlassRemoved ||= records.some(record => record.oldValue !== null); })
      .observe(fixture('hero'), {attributes: true, attributeOldValue: true, attributeFilter: ['data-dsh-native-glass']});
    fixture('hero').setAttribute('aria-expanded', 'true');
  `);
  await hover(null);
  await nextPaint();
  await poll(() => evaluate("native('hero')"), 'An open hero menu must retain glass without hover', chromium);
  assert.equal(await evaluate('heroGlassRemoved'), false, 'Changing from hovered to expanded must keep native glass');
  await evaluate('setVisible(false)');
  await poll(() => evaluate("!native('hero') && web('hero') && !native('current') && web('current')"),
    'Hiding must restore Web glass in both panes', chromium);
  await hover('workspace');
  await poll(() => evaluate("web('workspace') && !native('workspace')"), 'Hiding must restore hover-only Web glass', chromium);
  await evaluate(`
    const hasSidebarTone = id => getComputedStyle(fixture(id)).backdropFilter.includes('brightness(');
    document.body.setAttribute('data-ds-dark-theme', '');
  `);
  assert.ok(await evaluate("hasSidebarTone('current') && hasSidebarTone('workspace') && !hasSidebarTone('hero')"),
    'The dark palette must calibrate both selected and hovered sidebar Clear without changing chat Clear');
  assert.ok(await evaluate(`['current', 'workspace'].every(id => {
    const {boxShadow} = getComputedStyle(fixture(id));
    return boxShadow !== 'none' && !boxShadow.includes('inset');
  }) && getComputedStyle(fixture('current')).borderLeftWidth === '3px'`),
    'Rows with transparent inline borders must draw one rim around the outside of the Web glass');
  assert.ok(await evaluate("getComputedStyle(fixture('update')).getPropertyValue('--dsh-glass-clear-highlight-mix').trim() === '0%'"),
    'The update button must keep its accent fill');
  await evaluate("document.body.removeAttribute('data-ds-dark-theme')");
  assert.ok(await evaluate("!hasSidebarTone('current') && !hasSidebarTone('workspace')"),
    'The light sidebar must keep its existing Clear calibration');
  console.log('Verified native Clear target states, hover, Web handoff and dark sidebar calibration.');
}

async function checkPluginTabs(cdp, evaluate, chromium) {
  await evaluate(`
    document.body.innerHTML = '<div class="test_centerCol"><section data-plugin-panel><div data-plugin-body style="height:120px;overflow:auto">' +
      '<div data-plugin-bar><div data-plugin-header-part="tabs">' +
      '<div role="tablist" style="display:flex;width:244px;padding:2px;border-radius:10px;background:rgb(60,46,76)">' +
      '<span aria-hidden="true" style="border-radius:8px;background:rgb(50,50,53)"></span>' +
      '<button role="tab" aria-selected="true">已安装</button><button role="tab" aria-selected="false">发现</button>' +
      '</div></div></div><section data-plugin-group="extensions" style="height:300px;padding-top:40px">' +
      '<button class="test_groupMore">更多</button></section></div></section></div>';
    style.dataset.dshPluginTabs = '';
    const pluginTrack = document.querySelector('[data-plugin-panel] [role=tablist]');
    const pluginBody = document.querySelector('[data-plugin-body]');
    const pluginButtons = Array.from(pluginTrack.querySelectorAll('button'));
    const nativeTrack = () => pluginTrack.hasAttribute('data-dsh-native-segments');
    const webTrack = () => !nativeTrack() && getComputedStyle(pluginTrack).backgroundColor === 'rgb(60, 46, 76)' &&
      getComputedStyle(pluginTrack.querySelector('span')).backgroundImage.includes('radial-gradient') &&
      getComputedStyle(pluginTrack).backgroundImage === 'none' && getComputedStyle(pluginButtons[0]).opacity === '1';
    pluginTrack.addEventListener('click', event => {
      if (!pluginButtons.includes(event.target)) return;
      for (const button of pluginButtons) button.setAttribute('aria-selected', String(button === event.target));
    });
  `);
  assert.ok(await evaluate('webTrack()'), 'The package must preserve the DSH tab labels with Web glass');
  await evaluate('setVisible(true)');
  await poll(() => evaluate('nativeTrack() && nativePluginTabs?.selected === 0'), 'Native segmented control did not attach', chromium);
  assert.ok(await evaluate(`(async () => {
    const current = nativePluginTabs;
    window.dispatchEvent(new Event('blur'));
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    return nativeTrack() && nativePluginTabs === current;
  })()`), 'Window blur must preserve the native segmented control');
  assert.deepEqual(await evaluate('nativePluginTabs.labels'), ['已安装', '发现']);
  assert.deepEqual(await evaluate('(({trackRadius,selectedRadius,inset}) => [trackRadius,selectedRadius,inset])(nativePluginTabs)'), [10,8,2]);
  await evaluate('pluginTrack.querySelector("span").style.borderRadius = "6px"');
  await poll(() => evaluate('nativePluginTabs.selectedRadius === 6'), 'Native corners did not follow the DSH indicator style', chromium);
  await evaluate('selectPluginTab(nativePluginTabs.key, 1)');
  await poll(() => evaluate('nativePluginTabs?.selected === 1 && pluginButtons[1].getAttribute("aria-selected") === "true"'),
    'Native selection did not update DSH', chromium);
  await evaluate('pluginButtons[0].click()');
  await poll(() => evaluate('nativePluginTabs?.selected === 0'), 'DSH selection did not update native control', chromium);
  await evaluate('setVisible(false)');
  await poll(() => evaluate('webTrack() && nativePluginTabs === null'), 'Hiding must restore Web glass on DSH tabs', chromium);
  await evaluate('acceptPluginTabs = false; setVisible(true)');
  await poll(() => evaluate('webTrack() && nativePluginTabs === null'), 'A rejected native control must leave DSH tabs intact', chromium);
  await evaluate('acceptPluginTabs = true; setVisible(true)');
  await poll(() => evaluate('nativeTrack()'), 'Native control did not restore after recovery', chromium);
  await evaluate('pluginBody.scrollTop = 30');
  await poll(() => evaluate('webTrack() && nativePluginTabs === null'), 'Scrolling must restore the sticky DSH control', chromium);
  console.log('Verified AppKit tab selection contract and Web fallback.');

  const more = "document.querySelector('.test_groupMore')";
  const nativeMore = `${more}.hasAttribute('data-dsh-native-glass')`;
  assert.equal(await evaluate(nativeMore), false, 'The idle More button must use DSH styling');
  const {x, y} = await evaluate(`(() => {
    const rect = ${more}.getBoundingClientRect();
    return {x: rect.left + rect.width / 2, y: rect.top + rect.height / 2};
  })()`);
  await cdp.call('Input.dispatchMouseEvent', {type: 'mouseMoved', x, y});
  await poll(() => evaluate(nativeMore), 'Missing native hover glass on the scrolled More button', chromium);
  await evaluate('setVisible(false)');
  await poll(() => evaluate(`!${nativeMore} && getComputedStyle(${more}).backgroundImage.includes('radial-gradient')`),
    'More must fall back to Web glass when hidden', chromium);
}

// A computed url() can still be a no-op. Compare the same live DOM text
// through the actual packaged lens with and without its displacement.
async function checkTextRefraction(cdp, evaluate, chromium, lensInstalled, material) {
  const clip = {x: 48, y: 64, width: 256, height: 94, scale: 1};
  await evaluate(`(() => {
    const scene = document.createElement('div');
    scene.id = 'glass-text-scene';
    scene.dataset.conversationRegion = 'chat';
    scene.style.cssText = 'position:fixed;left:48px;top:64px;width:256px;height:94px;z-index:100000;' +
      'isolation:isolate;overflow:hidden;background:#353048;color:#fff;font:600 16px/18px monospace';
    const words = document.createElement('div');
    words.textContent = 'ABC 0123456 def 黑白折射 '.repeat(20);
    scene.append(words);
    const face = document.createElement('div');
    face.id = 'glass-text-lens';
    face.dataset.messageBubble = '';
    face.style.cssText = 'position:absolute;inset:0;border-radius:20px;display:grid;place-items:center;color:white';
    face.textContent = 'Glass';
    scene.append(face);
    document.body.append(scene);
  })()`);
  try {
    await poll(() => evaluate(lensInstalled('#glass-text-lens', material)), 'Missing text test lens', chromium);
    const sample = async () => {
      await evaluate('new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done(true))))');
      const {data} = await cdp.call('Page.captureScreenshot', {format: 'png', clip});
      return data;
    };
    const active = await sample();
    await evaluate(`(() => {
      const face = document.getElementById('glass-text-lens');
      const lens = document.getElementById(face.dataset.dshBubbleLens);
      const bend = lens.querySelector('feDisplacementMap');
      bend.dataset.previous = bend.getAttribute('scale');
      bend.setAttribute('scale', '0.001');
    })()`);
    const straight = await sample();
    const stats = await evaluate(`(async () => {
      const face = document.getElementById('glass-text-lens');
      const lens = document.getElementById(face.dataset.dshBubbleLens);
      const bend = lens.querySelector('feDisplacementMap');
      bend.setAttribute('scale', bend.dataset.previous);
      delete bend.dataset.previous;
      async function pixels(data) {
        const image = new Image();
        image.src = 'data:image/png;base64,' + data;
        await image.decode();
        const canvas = document.createElement('canvas');
        canvas.width = ${clip.width};
        canvas.height = ${clip.height};
        const context = canvas.getContext('2d');
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        return context.getImageData(0, 0, canvas.width, canvas.height).data;
      }
      const a = await pixels(${JSON.stringify(active)});
      const b = await pixels(${JSON.stringify(straight)});
      let edge = 0, center = 0, samples = 0;
      for (let y = 2; y < 12; y++) {
        for (let x = 30; x < 226; x++) {
          const offset = (y * 256 + x) * 4;
          const middle = offset + 40 * 256 * 4;
          edge += Math.abs(a[offset] - b[offset]);
          center += Math.abs(a[middle] - b[middle]);
          samples++;
        }
      }
      return {edge: edge / samples, center: center / samples};
    })()`);
    console.log(`Web ${material} text displacement MAE: rim ${stats.edge.toFixed(2)}, center ${stats.center.toFixed(2)}.`);
    assert.ok(stats.edge > 2 && stats.center < 2,
      `${material} must bend lower text at the edge while preserving upper text. ${JSON.stringify(stats)}`);
  } finally {
    await evaluate('document.getElementById("glass-text-scene").remove()');
  }
}

async function checkStandaloneRefraction(cdp, chromium, bubbleMaterial) {
  async function evaluate(expression) {
    const {result, exceptionDetails} = await cdp.call('Runtime.evaluate', {expression, returnByValue: true, awaitPromise: true});
    assert.ok(!exceptionDetails, exceptionDetails?.exception?.description);
    return result.value;
  }
  const lensInstalled = (selector, material = 'clear') => `(() => {
    const element = document.querySelector(${JSON.stringify(selector)});
    const id = element?.getAttribute('data-dsh-bubble-lens') ?? element?.getAttribute('data-dsh-sidebar-lens');
    const backdrop = element && getComputedStyle(element).backdropFilter;
    return Boolean(id?.includes('-' + ${JSON.stringify(material)} + '-') && document.getElementById(id) && backdrop.includes(id));
  })()`;
  await poll(() => evaluate(lensInstalled('[data-slot="sidebar"] button[class$="_newSession"]')),
    'The real sidebar did not install the shared Web lens', chromium);
  assert.ok(await evaluate(`(() => {
    const sidebar = document.querySelector('[data-slot="sidebar"]');
    const start = sidebar.querySelector('button[class$="_newSession"]').getBoundingClientRect();
    const nav = sidebar.querySelector('nav[class$="_panelList"]').getBoundingClientRect();
    return start.left === nav.left && start.right === nav.right && start.width > 0;
  })()`), 'New Session and navigation must share both glass edges');
  assert.deepEqual(await evaluate(`(() => {
    const footer = document.createElement('div');
    footer.dataset.slot = 'sidebar.footer.action';
    footer.style.cssText = 'display:flex;width:264px';
    footer.innerHTML = '<div class="usg_layer" style="width:calc(100% + 4px);margin:4px -2px"><button data-usage-stats-badge></button></div>';
    document.body.append(footer);
    const layer = footer.firstElementChild;
    const bounds = () => [layer.getBoundingClientRect().left - footer.getBoundingClientRect().left, layer.offsetWidth];
    const wide = bounds();
    layer.classList.add('usg_rail');
    layer.style.cssText = 'width:36px;margin:0';
    const rail = bounds();
    footer.remove();
    return [wide, rail];
  })()`), [[0, 264], [0, 36]], 'Usage must follow the footer width only in expanded mode');

  await evaluate(`(() => {
    const fixture = document.createElement('div');
    fixture.id = 'web-glass-fixture';
    fixture.style.cssText = 'position:fixed;z-index:100000;left:40px;top:80px;width:200px;height:160px;overflow:auto';
    fixture.dataset.conversationRegion = 'chat';
    fixture.innerHTML = '<div id="web-glass-bubble" data-message-bubble style="height:40px;border-radius:12px;corner-shape:superellipse(1.5)">Bubble</div>' +
      '<div data-turn-tail><div data-clock="end"><button id="web-glass-hover" style="border-radius:9999px;corner-shape:superellipse(1.5)">Copy</button></div></div>' +
      '<div data-question-reply="answered"><div><div id="web-glass-reply" style="height:35px;border-radius:12px"><dl style="margin:0"><dt>Format?</dt><dd>Text</dd></dl></div></div></div>' +
      '<div style="height:1500px"></div><div id="web-glass-offscreen" data-message-bubble style="height:40px">Offscreen</div>';
    document.body.append(fixture);
  })()`);
  await poll(() => evaluate(lensInstalled('#web-glass-reply', bubbleMaterial)),
    `Answered questions must follow the Web ${bubbleMaterial} user bubble preference`, chromium);
  await poll(() => evaluate(lensInstalled('#web-glass-bubble', bubbleMaterial)),
    `Visible bubbles did not install the shared Web ${bubbleMaterial} lens`, chromium);

  await evaluate(`(() => {
    const fixture = document.querySelector('#web-glass-fixture');
    fixture.className = 'test_frame';
    fixture.dataset.animating = 'true';
    fixture.dataset.initialMap = document.getElementById(fixture.firstChild.dataset.dshBubbleLens).firstElementChild.getAttribute('href');
    fixture.style.width = '240px';
  })()`);
  await poll(() => evaluate(`(() => {
    const fixture = document.querySelector('#web-glass-fixture');
    const bubble = fixture.firstChild;
    const image = document.getElementById(bubble.dataset.dshBubbleLens)?.firstElementChild;
    return bubble.dataset.dshBubbleLens.includes('-motion-') &&
      image?.getAttribute('href') === fixture.dataset.initialMap &&
      Number(image.getAttribute('width')) === bubble.offsetWidth;
  })()`), 'Intermediate track sizes must reuse the bitmap at the live control width', chromium);
  await evaluate("delete document.querySelector('#web-glass-fixture').dataset.animating");
  await poll(() => evaluate(`(() => {
    const bubble = document.querySelector('#web-glass-bubble');
    return bubble.dataset.dshBubbleLens.includes('-' + bubble.offsetWidth + '-' + bubble.offsetHeight + '-');
  })()`), 'The final size needs a calibrated lens', chromium);
  await evaluate("document.querySelector('#web-glass-fixture').style.width = '200px'");
  await evaluate(`(() => {
    const fixture = document.querySelector('#web-glass-fixture');
    const row = document.createElement('div');
    row.id = 'history-row';
    row.dataset.chatTurn = 'history';
    row.dataset.chatNodeKey = 'message';
    row.innerHTML = '<div style="height:97px">History</div>';
    fixture.append(row);
  })()`);
  await poll(() => evaluate("document.querySelector('#history-row').style.contentVisibility === 'auto'"),
    'Far history rows should use their measured height', chromium);
  assert.equal(await evaluate("document.querySelector('#history-row').offsetHeight"), 97);
  await evaluate("document.querySelector('#web-glass-fixture').scrollTop = 3000");
  await poll(() => evaluate("document.querySelector('#history-row').style.contentVisibility === '' && document.querySelector('#history-row').style.containIntrinsicBlockSize === ''"),
    'Returning to history must release the row to host layout', chromium);
  await evaluate("document.querySelector('#web-glass-fixture').scrollTop = 0");
  await poll(() => evaluate(lensInstalled('#web-glass-bubble', bubbleMaterial)), 'Return to the visible bubble', chromium);
  assert.deepEqual(await evaluate(`(() => {
    const bubble = document.querySelector('#web-glass-bubble');
    const lens = document.getElementById(bubble.dataset.dshBubbleLens);
    const bend = lens.querySelector('feDisplacementMap');
    const css = getComputedStyle(bubble);
    const pixel = document.createElement('canvas').getContext('2d');
    pixel.fillStyle = css.backgroundColor;
    pixel.fillRect(0, 0, 1, 1);
    return [bend?.getAttribute('xChannelSelector'), bend?.getAttribute('yChannelSelector'),
      Number(bend?.getAttribute('scale')) > 0, lens.querySelectorAll('feImage').length,
      pixel.getImageData(0, 0, 1, 1).data[3], css.backgroundImage, css.filter];
  })()`), ['R', 'A', true, 2, 0, 'none', 'none'], 'Optics must apply once to the backdrop and leave the foreground sharp');
  const supportsCornerShape = await evaluate('CSS.supports("corner-shape", "round")');
  const cornerStyle = selector => evaluate(`(() => {
    const css = getComputedStyle(document.querySelector(${JSON.stringify(selector)}));
    return [css.cornerShape === 'superellipse(1)' ? 'round' : css.cornerShape, css.borderTopLeftRadius];
  })()`);
  if (supportsCornerShape) {
    assert.deepEqual(await cornerStyle('#web-glass-bubble'), ['round', '12px']);
    for (const [name, value] of [['prefers-reduced-transparency', 'reduce'], ['prefers-contrast', 'more']]) {
      await cdp.call('Emulation.setEmulatedMedia', {features: [{name, value}]});
      try {
        await poll(() => evaluate(`(() => {
          const bubble = document.querySelector('#web-glass-bubble');
          return !document.querySelector('svg[data-dsh-refraction]') &&
            !bubble.hasAttribute('data-dsh-bubble-lens') && !bubble.style.getPropertyValue('--dsh-glass-lens') &&
            getComputedStyle(bubble).backdropFilter === 'none';
        })()`), `${name} did not release Web lenses`, chromium);
        assert.deepEqual(await cornerStyle('#web-glass-bubble'), ['superellipse(1.5)', '12px']);
      } finally {
        await cdp.call('Emulation.setEmulatedMedia', {features: []});
      }
      await poll(() => evaluate(lensInstalled('#web-glass-bubble', bubbleMaterial)), 'Glass did not resume', chromium);
    }
  }
  assert.ok(await evaluate(`!document.querySelector('#web-glass-offscreen').hasAttribute('data-dsh-bubble-lens') &&
    !document.querySelector('#web-glass-hover').hasAttribute('data-dsh-bubble-lens')`), 'Idle and offscreen controls must not get lenses');
  const {x, y} = await evaluate(`(() => {
    const {left, top, width, height} = document.querySelector('#web-glass-hover').getBoundingClientRect();
    return {x: left + width / 2, y: top + height / 2};
  })()`);
  await cdp.call('Input.dispatchMouseEvent', {type: 'mouseMoved', x, y});
  await poll(() => evaluate(lensInstalled('#web-glass-hover')), 'Hover did not install the shared lens on a message action', chromium);
  if (supportsCornerShape) assert.deepEqual(await cornerStyle('#web-glass-hover'), ['round', '9999px']);
  await cdp.call('Input.dispatchMouseEvent', {type: 'mouseMoved', x: 0, y: 0});
  await poll(() => evaluate("!document.querySelector('#web-glass-hover').hasAttribute('data-dsh-bubble-lens')"),
    'The hover-only lens was not released', chromium);
  await evaluate(`(() => {
    const fixture = document.querySelector('#web-glass-fixture');
    fixture.style.height = '350px';
    fixture.innerHTML = '<div data-variant="think" data-expanded><div data-open><div id="thinking" data-disclosure-header>Thinking</div></div></div>' +
      '<div data-step-process><button id="process" data-process-activity="tools" aria-expanded="true">Tools</button></div>' +
      '<button id="compact" data-compaction-seq="10" disabled>Compacted</button>' +
      '<div class="chat_toBottomSlot"><button class="chat_toBottom" aria-label="Bottom" id="bottom">Down</button></div>' +
      '<div data-text-interaction-surface aria-hidden="false"><div data-slot="conversation.chat.text-interaction"><div data-selection-action-bar id="selection"><button>Quote</button></div></div></div>' +
      '<div data-composer-seat><section id="todo" data-testid="todo-panel">Tasks</section>' +
      '<div data-goal-bar><div id="goal">Goal</div></div><div data-queue-dock><div id="queue">Queue</div></div></div>' +
      '<aside id="activity" data-session-panel="docked">Session</aside>' +
      '<section id="outside" data-testid="todo-panel">Outside composer</section>';
  })()`);
  const reading = ['#selection', '#thinking', '#bottom', '#todo', '#goal', '#queue', '#activity'];
  await poll(() => evaluate(reading.map(id => lensInstalled(id, 'regular')).join(' && ')),
    'Reading surfaces must keep Regular even when bubbles use Clear', chromium);
  assert.ok(await evaluate(`(() => {
    const layers = ${JSON.stringify(reading)}.map(id => document.querySelector(id));
    const web = layers.every(el => {
      const lens = document.getElementById(el.dataset.dshBubbleLens);
      return lens?.querySelectorAll('feGaussianBlur').length === 2 &&
        getComputedStyle(el).backdropFilter.includes(lens.id) && getComputedStyle(el).textShadow !== 'none';
    });
    layers.forEach(el => el.setAttribute('data-dsh-native-glass', ''));
    const native = layers.every(el => getComputedStyle(el).backdropFilter.includes('blur(8px)'));
    layers.forEach(el => el.removeAttribute('data-dsh-native-glass'));
    return web && native && layers.every(el =>
      getComputedStyle(el).backdropFilter.includes(el.dataset.dshBubbleLens));
  })()`), 'Reading controls need refracted DOM text in Web mode and a protected backdrop in native mode');
  assert.ok(await evaluate(`['#process', '#compact'].every(id => {
    const row = document.querySelector(id);
    return !row.hasAttribute('data-dsh-bubble-lens') && getComputedStyle(row).backdropFilter === 'none';
  })`), 'Web fallback must leave activity and compaction unfiltered');
  assert.equal(await evaluate("document.querySelector('#outside').hasAttribute('data-dsh-bubble-lens')"), false);
  for (const [attribute, value] of [['data-session-panel-motion', 'exit'], ['data-session-panel', 'overlay']]) {
    await evaluate(`document.querySelector('#activity').setAttribute('${attribute}', '${value}')`);
    await poll(() => evaluate("!document.querySelector('#activity').hasAttribute('data-dsh-bubble-lens')"),
      'Moving and overlay panels must release their docked lens', chromium);
    await evaluate(`document.querySelector('#activity').removeAttribute('data-session-panel-motion');
      document.querySelector('#activity').setAttribute('data-session-panel', 'docked')`);
    await poll(() => evaluate(lensInstalled('#activity', 'regular')), 'Docking must restore the lens', chromium);
  }
  await evaluate(`document.querySelector('#thinking').closest('[data-expanded]').removeAttribute('data-expanded');
    document.querySelector('#process').setAttribute('aria-expanded', 'false')`);
  await poll(() => evaluate("!document.querySelector('#web-glass-fixture :is(#thinking,#process)[data-dsh-bubble-lens]')"),
    'Collapsed rows must release their lenses', chromium);
  await evaluate("document.querySelector('#web-glass-fixture').remove()");
  await checkTextRefraction(cdp, evaluate, chromium, lensInstalled, bubbleMaterial);
  if (bubbleMaterial === 'clear') {
    // At 3x, an uncorrected 128/255 neutral offset moves the entire center
    // by a physical pixel on a wide Clear lens.
    const viewport = {width: 1280, height: 800, mobile: false};
    await cdp.call('Emulation.setDeviceMetricsOverride', {...viewport, deviceScaleFactor: 3});
    try {
      await checkTextRefraction(cdp, evaluate, chromium, lensInstalled, bubbleMaterial);
    } finally {
      await cdp.call('Emulation.setDeviceMetricsOverride', {...viewport, deviceScaleFactor: 1});
    }
  }
  await evaluate(`document.body.insertAdjacentHTML('beforeend',
    '<div id="glass-menu" data-menu-material="translucent" role="menu" data-anchor-side="bottom" style="position:fixed;inset:20px auto auto 20px;width:230px;height:90px">' +
    '<div id="menu-backing" aria-hidden="true" style="position:absolute;inset:0;border-radius:14px"></div>' +
    '<button id="menu-choice" role="menuitem" class="test_selectedFill" style="position:relative;width:210px;height:35px">Choice</button></div>')`);
  await poll(() => evaluate(lensInstalled('#menu-backing', 'regular') + ' && ' + lensInstalled('#menu-choice')),
    'The menu backing and selection need independent Web lenses', chromium);
  assert.equal(await evaluate("getComputedStyle(document.querySelector('#glass-menu')).backdropFilter"), 'none',
    'A filter on the portal root would reparent fixed submenus');
  await evaluate("document.querySelector('#glass-menu').remove()");
}

export async function checkStandalone(scratch, archive, manifest) {
  assert.equal(process.platform, 'darwin', 'Standalone installation check requires macOS with the official DSH Desktop and Chrome');
  const app = resolve(process.env.DSH_GLASS_STOCK_APP || '/Applications/DeepSeek Harness.app');
  const chrome = resolve(process.env.DSH_GLASS_CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome');
  const plist = (field) => execFileSync('/usr/libexec/PlistBuddy', ['-c', `Print :${field}`, join(app, 'Contents', 'Info.plist')], {encoding: 'utf8'}).trim();
  assert.equal(plist('CFBundleIdentifier'), 'com.deepseek.dsh', 'DSH_GLASS_STOCK_APP must be the official app');
  assert.equal(plist('CFBundleShortVersionString'), dshVersion, 'Unexpected official DSH version');
  const resources = join(app, 'Contents', 'Resources');
  const executable = join(app, 'Contents', 'MacOS', 'DeepSeek Harness');
  const cli = join(resources, 'runtime', 'cli', 'bin', 'dsh');
  const home = join(scratch, 'home');
  const state = join(home, 'dsh');
  const profile = join(state, 'profiles', 'desktop');
  const browser = join(scratch, 'chrome');
  mkdirSync(home);
  mkdirSync(browser);
  const env = {
    PATH: '/usr/bin:/bin:/usr/sbin:/sbin',
    HOME: home,
    XDG_CONFIG_HOME: join(home, 'config'),
    XDG_CACHE_HOME: join(home, 'cache'),
    XDG_DATA_HOME: join(home, 'data'),
    TMPDIR: scratch,
    DSH_HOME: state,
    DSH_CLIENT_VERSION: dshVersion,
    DSH_TELEMETRY_DISABLED: '1',
    DSH_PRIMARY_RUNTIME: join(resources, 'runtime', 'primary-runtime'),
    ELECTRON_RUN_AS_NODE: '1',
  };
  const options = {cwd: scratch, env, stdio: 'inherit', timeout: 45_000};
  const hostArgs = mode => ['--expose-internals', hostScript, mode, resources, profile, manifest.name];
  execFileSync(executable, hostArgs('init'), options);
  execFileSync(cli, ['plugin', '--profile', 'desktop', 'add', archive, '--offline'], options);
  const installed = JSON.parse(readFileSync(join(profile, 'node_modules', manifest.name, 'package.json'), 'utf8'));
  const profileManifest = JSON.parse(readFileSync(join(profile, 'package.json'), 'utf8'));
  assert.equal(installed.version, manifest.version, 'Profile installed a different plugin version');
  assert.ok(profileManifest.dsh.profile.bundles.includes(manifest.name), 'Plugin missing from the isolated Profile selection');
  console.log(`Official Desktop CLI installed ${manifest.name}@${manifest.version} in an isolated Profile.`);

  let host, chromium, cdp;
  const hostLog = join(scratch, 'dsh-host.log');
  const chromeLog = join(scratch, 'chrome.log');
  try {
    host = start(executable, hostArgs('serve'), env, scratch, hostLog, true);
    let url;
    host.on('message', message => { url = message.url; });
    await poll(() => url, 'DSH Host did not report an active plugin', host);
    console.log('The live DSH Host inventory reports the standalone plugin active.');

    chromium = start(chrome, [
      '--headless', '--no-first-run', '--no-default-browser-check', '--disable-background-networking',
      '--disable-component-update', '--disable-sync', '--use-mock-keychain',
      `--user-data-dir=${browser}`, '--remote-debugging-port=0', 'about:blank',
    ], env, scratch, chromeLog);
    const portFile = join(browser, 'DevToolsActivePort');
    const target = await poll(async () => {
      let port;
      try { [port] = readFileSync(portFile, 'utf8').split('\n'); }
      catch (error) { if (error.code === 'ENOENT') return; throw error; }
      const response = await fetch(`http://127.0.0.1:${port}/json/list`, {
        signal: AbortSignal.timeout(2000),
      }).catch(() => undefined);
      if (!response?.ok) return;
      const pages = await response.json();
      return pages.find(page => page.type === 'page' && page.url === 'about:blank');
    }, 'Dedicated Chrome tab did not start', chromium);
    cdp = await devTools(target.webSocketDebuggerUrl);
    await cdp.call('Emulation.setDeviceMetricsOverride', {width: 1280, height: 800, deviceScaleFactor: 1, mobile: false});
    const navigation = await cdp.call('Page.navigate', {url});
    assert.equal(navigation.errorText, undefined);
    await poll(async () => {
      const {result} = await cdp.call('Runtime.evaluate', {
        expression: 'Boolean(document.querySelector("style[data-dsh-liquid-glass]")) && !window.dshGlassPilot',
        returnByValue: true,
      });
      return result?.value === true;
    }, 'Standalone Client did not mount on the real DSH web page', chromium);
    const {result: web} = await cdp.call('Runtime.evaluate', {
      expression: '!document.querySelector("style[data-dsh-native-targets], style[data-dsh-plugin-tabs]")',
    });
    assert.equal(web.value, true, 'The default Web plugin must not publish a native manifest');
    await checkStandaloneRefraction(cdp, chromium, 'clear');
    await cdp.call('Runtime.evaluate', {expression: "localStorage.setItem('dsh-liquid-glass-material-v1', 'regular')"});
    await cdp.call('Page.reload');
    await checkStandaloneRefraction(cdp, chromium, 'regular');
    console.log('The real DSH Client installed both bubble materials and kept shared Clear lenses on sidebar and hovered controls without the native bridge.');
    await cdp.call('Page.enable');
    await cdp.call('Runtime.evaluate', {expression: "localStorage.setItem('dsh-liquid-glass-native-v1', 'true')"});
    const mockBridge = await cdp.call('Page.addScriptToEvaluateOnNewDocument', {source: `
      window.dshGlassPilot = {available() { throw Error('Unexpected probe from the plugin'); }};
    `});
    await cdp.call('Page.reload');
    await poll(async () => {
      const {result} = await cdp.call('Runtime.evaluate', {returnByValue: true, expression: `[
        typeof window.dshGlassPilot?.available, localStorage.getItem('dsh-liquid-glass-native-v1'),
        !!document.querySelector('style[data-dsh-liquid-glass]'), !!document.querySelector('style[data-dsh-native-targets]')
      ]`});
      const [bridge, preference, mounted, published] = result.value ?? [];
      if (bridge === 'function' && mounted) {
        assert.equal(preference, 'true');
        assert.ok(published, 'Bridge was present before the Client mounted, but its manifest was missing');
      }
      return published;
    }, 'Explicit native preference did not publish the Desktop manifest', chromium);
    await cdp.call('Page.removeScriptToEvaluateOnNewDocument', {identifier: mockBridge.identifier});
    const renderer = readFileSync(join(profile, 'node_modules', manifest.name, 'desktop/renderer.js'), 'utf8');
    const {result} = await cdp.call('Runtime.evaluate', {returnByValue: true, expression: `(() => {
      const style = document.querySelector('style[data-dsh-liquid-glass]');
      return {css: style.textContent, targets: JSON.parse(style.dataset.dshNativeTargets)};
    })()`});
    await checkSidebarWallpaper(cdp, chromium, renderer, result.value);
  } catch (error) {
    for (const log of [hostLog, chromeLog]) {
      try { console.error(readFileSync(log, 'utf8').slice(-2500).replace(/token=[^&\s]+/g, 'token=[redacted]')); }
      catch (readError) { if (readError.code !== 'ENOENT') throw readError; }
    }
    throw error;
  } finally {
    cdp?.close();
    await Promise.all([stop(chromium), stop(host)]);
  }
}
