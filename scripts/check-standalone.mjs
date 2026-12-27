import assert from 'node:assert/strict';
import {execFileSync, spawn} from 'node:child_process';
import {once} from 'node:events';
import {closeSync, mkdirSync, openSync, readFileSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {fileURLToPath} from 'node:url';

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

export async function checkStandaloneRefraction(cdp, chromium, bubbleMaterial) {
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
    return layers.every(el => {
      const lens = document.getElementById(el.dataset.dshBubbleLens);
      return lens?.querySelectorAll('feGaussianBlur').length === 2 &&
        getComputedStyle(el).backdropFilter.includes(lens.id) &&
        getComputedStyle(el).textShadow === 'none' &&
        getComputedStyle(el).getPropertyValue('-webkit-text-stroke-width') === '0px';
    });
  })()`), 'Reading controls need refracted DOM text and a Regular lens without foreground ink');
  assert.ok(await evaluate(`[...document.querySelectorAll('[data-dsh-bubble-lens], [data-dsh-sidebar-lens]')].every(el => {
    const css = getComputedStyle(el);
    return css.textShadow === 'none' && css.getPropertyValue('-webkit-text-stroke-width') === '0px';
  })`), 'Glass surfaces must not add a text stroke or shadow');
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
  await evaluate(`(() => {
    window.__menuLensBindings = [];
    window.__menuLensObserver = new MutationObserver(records => {
      for (const record of records) {
        if (record.target.id !== 'menu-backing' && record.target.id !== 'menu-choice') continue;
        const id = record.target.getAttribute('data-dsh-bubble-lens') ?? record.target.getAttribute('data-dsh-sidebar-lens');
        if (id) window.__menuLensBindings.push({
          target: record.target.id,
          filterMounted: Boolean(document.getElementById(id)),
        });
      }
    });
    window.__menuLensObserver.observe(document.body, {
      subtree: true, attributes: true, attributeFilter: ['data-dsh-bubble-lens', 'data-dsh-sidebar-lens'],
    });
  })()`);
  const firstMenuFrame = await evaluate(`(async () => {
    document.body.insertAdjacentHTML('beforeend',
    '<div id="glass-menu" data-menu-material="translucent" role="menu" data-anchor-side="bottom" style="position:fixed;inset:20px auto auto 20px;width:230px;height:90px">' +
    '<div id="menu-backing" aria-hidden="true" style="position:absolute;inset:0;border-radius:14px"></div>' +
    '<button id="menu-choice" role="menuitem" class="test_selectedFill" style="position:relative;width:210px;height:35px">Choice</button></div>');
    await Promise.resolve();
    await new Promise(resolve => requestAnimationFrame(resolve));
    return ['menu-backing', 'menu-choice'].map(id => {
      const element = document.getElementById(id);
      const lens = element.getAttribute('data-dsh-bubble-lens') ?? element.getAttribute('data-dsh-sidebar-lens');
      return Boolean(lens && getComputedStyle(element).backdropFilter.includes(lens));
    });
  })()`);
  assert.deepEqual(firstMenuFrame, [true, true],
    'A new menu lens must bind before its first painted frame');
  await poll(() => evaluate(lensInstalled('#menu-backing', 'regular') + ' && ' + lensInstalled('#menu-choice')),
    'The menu backing and selection need independent Web lenses', chromium);
  const menuLensBindings = await evaluate(`(() => {
    window.__menuLensObserver.disconnect();
    return window.__menuLensBindings;
  })()`);
  assert.deepEqual(menuLensBindings.map(({target}) => target).sort(), ['menu-backing', 'menu-choice'],
    'The menu backing and selection must both bind a lens');
  assert.ok(menuLensBindings.every(({filterMounted}) => filterMounted),
    'A lens must not replace the CSS blur before its SVG filter is mounted');
  assert.equal(await evaluate("getComputedStyle(document.querySelector('#glass-menu')).backdropFilter"), 'none',
    'A filter on the portal root would reparent fixed submenus');
  await evaluate("document.querySelector('#glass-menu').remove()");
}

export async function checkStandalone(scratch, archive, manifest) {
  assert.equal(process.platform, 'darwin', 'Standalone installation check requires macOS with DSH Desktop and Chrome');
  const app = resolve(process.env.DSH_GLASS_STOCK_APP || '/Applications/DeepSeek Harness.app');
  const chrome = resolve(process.env.DSH_GLASS_CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome');
  const plist = (field) => execFileSync('/usr/libexec/PlistBuddy', ['-c', `Print :${field}`, join(app, 'Contents', 'Info.plist')], {encoding: 'utf8'}).trim();
  // Use a stock npm runtime for Web checks when Desktop is on a different release.
  const runtime = process.env.DSH_GLASS_WEB_RUNTIME;
  const dshVersion = runtime
    ? JSON.parse(readFileSync(join(runtime, 'node_modules/@deepseek-ai/dsh/package.json'), 'utf8')).version
    : plist('CFBundleShortVersionString');
  const resources = join(app, 'Contents', 'Resources');
  const executable = runtime ? process.execPath : join(app, 'Contents', 'MacOS', 'DeepSeek Harness');
  const cli = runtime ? join(runtime, 'node_modules/.bin/dsh') : join(resources, 'runtime', 'cli', 'bin', 'dsh');
  const home = join(scratch, 'home');
  const state = join(home, 'dsh');
  const profileName = runtime ? 'web' : 'desktop';
  const profile = join(state, 'profiles', profileName);
  const browser = join(scratch, 'chrome');
  mkdirSync(home);
  mkdirSync(browser);
  const env = {
    PATH: runtime ? process.env.PATH : '/usr/bin:/bin:/usr/sbin:/sbin',
    HOME: home,
    XDG_CONFIG_HOME: join(home, 'config'),
    XDG_CACHE_HOME: join(home, 'cache'),
    XDG_DATA_HOME: join(home, 'data'),
    TMPDIR: scratch,
    DSH_HOME: state,
    DSH_CLIENT_VERSION: dshVersion,
    DSH_TELEMETRY_DISABLED: '1',
    ...(runtime ? {DSH_GLASS_WEB_RUNTIME: runtime} : {
      DSH_PRIMARY_RUNTIME: join(resources, 'runtime', 'primary-runtime'),
      ELECTRON_RUN_AS_NODE: '1',
    }),
  };
  const options = {cwd: scratch, env, stdio: 'inherit', timeout: 45_000};
  const hostArgs = mode => ['--expose-internals', hostScript, mode, resources, profile, manifest.name];
  execFileSync(executable, hostArgs('init'), options);
  execFileSync(cli, ['plugin', '--profile', profileName, 'add', archive, '--offline'], options);
  const installed = JSON.parse(readFileSync(join(profile, 'node_modules', manifest.name, 'package.json'), 'utf8'));
  const profileManifest = JSON.parse(readFileSync(join(profile, 'package.json'), 'utf8'));
  assert.equal(installed.version, manifest.version, 'Profile installed a different plugin version');
  assert.ok(profileManifest.dsh.profile.bundles.includes(manifest.name), 'Plugin missing from the isolated Profile selection');
  console.log(`Official DSH CLI installed ${manifest.name}@${manifest.version} in an isolated Profile.`);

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
      '--disable-component-update', '--disable-sync', '--use-mock-keychain', '--no-sandbox',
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
        expression: 'Boolean(document.querySelector("style[data-dsh-liquid-glass]"))',
        returnByValue: true,
      });
      return result?.value === true;
    }, 'Standalone Client did not mount on the real DSH web page', chromium);
    const {result: web} = await cdp.call('Runtime.evaluate', {
      expression: 'Boolean(document.querySelector("style[data-dsh-liquid-glass]")) && ' +
        '!document.querySelector("style[data-dsh-native-targets], style[data-dsh-plugin-tabs]")',
    });
    assert.equal(web.value, true, 'The Client must use Web glass without a native manifest');
    await checkStandaloneRefraction(cdp, chromium, 'clear');
    await cdp.call('Runtime.evaluate', {expression: "localStorage.setItem('dsh-liquid-glass-material-v1', 'regular')"});
    await cdp.call('Page.reload');
    await checkStandaloneRefraction(cdp, chromium, 'regular');
    console.log('The real DSH Client installed both bubble materials and kept shared Clear lenses on sidebar and hovered controls.');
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
