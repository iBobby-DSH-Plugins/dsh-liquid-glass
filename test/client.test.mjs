import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import test from 'node:test';
import {runInNewContext} from 'node:vm';

const require = createRequire(import.meta.url);
const React = require('react');
const code = readFileSync(new URL('../lib/client.js', import.meta.url), 'utf8');

function load(storage, react = React) {
  let module;
  runInNewContext(code, {window: {__ModuleLoader__: {load(value) { module = value; }}}, localStorage: storage});
  assert.equal(module.id, '@local/dsh-liquid-glass');
  return module.factory(specifier => {
    if (specifier === '@deepseek-ai/dsh-client-ui-primitives') return {Menu: 'menu', Button: 'button', IconChevronDownOutlineRegular: 'svg'};
    if (specifier === 'react-dom') return {flushSync: callback => callback()};
    assert.equal(specifier, 'react');
    return react;
  });
}

test('Client registers shared Web surfaces and settings', () => {
  const registered = new Map();
  const client = load({getItem: () => null, setItem() {}});
  client.apply({slots: {
    inject: (name, callback) => callback(),
    register: (slot, component) => registered.set(slot.name, {slot, component}),
  }});
  assert.deepEqual([...registered.keys()], ['shell.overlay', 'plugins.bundle.config']);
  assert.equal(registered.get('plugins.bundle.config').slot.key, '@local/dsh-liquid-glass');
  assert.equal(typeof registered.get('shell.overlay').component, 'function');
});

test('Web glass settings persist independent materials and emit only Web targets', () => {
  const stored = new Map([['dsh-liquid-glass-material-v1', 'regular'], ['dsh-liquid-glass-enabled-v1', 'false']]);
  const storage = {getItem: key => stored.get(key), setItem: (key, value) => stored.set(key, value)};
  const react = {
    ...React, useSyncExternalStore: (_subscribe, snapshot) => snapshot(),
    useId: () => 'test-lens', useMemo: create => create(),
    useState: () => [false, () => {}], useEffect: () => {},
  };
  function mount() {
    const components = new Map();
    load(storage, react).apply({slots: {
      inject: (_name, callback) => callback(),
      register: (slot, component) => components.set(slot.name, component),
    }});
    return components;
  }

  let components = mount();
  const surfaces = () => components.get('shell.overlay')();
  const settings = () => components.get('plugins.bundle.config')();
  const materialSelect = () => settings().props.children.props.children.at(-1);
  const styleProps = () => surfaces().props.children[0].props;
  assert.equal(styleProps()['data-dsh-native-targets'], undefined);
  assert.equal(styleProps()['data-dsh-plugin-tabs'], undefined);
  assert.equal(React.Children.count(settings().props.children), 1);
  assert.equal(materialSelect().type, 'menu');
  assert.doesNotMatch(code, /启用 Liquid Glass|dsh-liquid-glass-enabled-v1/);
  function checkEnabled(bubbleMaterial) {
    const [style, refraction] = surfaces().props.children;
    assert.equal(style.type, 'style');
    assert.equal(style.props['data-dsh-liquid-glass'], '');
    assert.equal(style.props['data-dsh-native-targets'], undefined);
    assert.equal(style.props['data-dsh-plugin-tabs'], undefined);
    const css = style.props.children;
    assert.doesNotMatch(css, /data-process-activity|data-compaction-seq|data-dsh-native|dshGlassPilot|repack/i);
    assert.doesNotMatch(css, /-webkit-text-stroke|text-shadow|paint-order/i);
    const webTargets = JSON.parse(JSON.stringify(refraction.props.targets));
    assert.deepEqual(webTargets[0], {
      selector: 'button[class$="_newSession"][aria-label]:has([class*="_newSessionLabel"])', pane: 'sidebar', material: 'clear', hover: false,
    });
    const bubbleSelector = '[data-conversation-region="chat"] :is([data-message-bubble], [data-question-reply] > div > div:has(> :is(dl, p)))';
    assert.deepEqual(webTargets.find(({selector}) => selector === bubbleSelector),
      {selector: bubbleSelector, pane: 'chat', material: bubbleMaterial, hover: false});
    const quote = webTargets.find(({selector}) => selector.includes('[data-text-interaction-surface]'));
    assert.ok(quote);
    assert.equal(quote.pane, 'chat');
    assert.equal(quote.material, 'regular');
    assert.equal(quote.hover, false);
    const readingSurfaces = ['todo-panel', 'data-goal-bar', 'data-queue-dock', 'data-variant="think"',
      'toBottomSlot', 'data-session-panel="docked"'];
    for (const marker of readingSurfaces) {
      const matching = webTargets.filter(({selector}) => selector.includes(marker));
      assert.equal(matching.length, 1, marker);
      assert.equal(matching[0].material, 'regular', marker);
      assert.equal(matching[0].hover, false, marker);
    }
    const menu = webTargets.find(({selector}) => selector.includes('[data-menu-material]'));
    assert.ok(menu);
    assert.equal(menu.material, 'regular');
    assert.ok(menu.selector.endsWith(' > :first-child[aria-hidden="true"]'));
    assert.ok(webTargets.some(target => target.hover && target.pane === 'sidebar'));
    assert.ok(webTargets.some(target => target.hover && target.pane === 'chat'));
    const backingSuffix = ' > :first-child[aria-hidden="true"]';
    for (const target of webTargets) {
      assert.deepEqual(Object.keys(target).sort(), ['hover', 'material', 'pane', 'selector']);
      const {selector, hover} = target;
      assert.doesNotMatch(selector, /:hover$/);
      const backing = selector.endsWith(backingSuffix) ? backingSuffix : '';
      const base = backing ? selector.slice(0, -backing.length) : selector;
      const webSelector = hover ? `:is(${base}):hover` : base;
      const companion = selector.includes('[role="tablist"]') || selector.includes('[role="menuitem"]');
      assert.equal(css.includes(companion ? base : `:is(${webSelector})${backing}`), true, `Missing Web surface for ${selector}`);
    }
    const guide = webTargets.filter(target => target.selector.includes('[data-sidebar-right-guide]'));
    assert.deepEqual(guide.map(({material, hover}) => [material, hover]), [['clear', false], ['clear', true]]);
    assert.ok(!guide[0].selector.includes(':hover'), 'The card stays mounted under the shell picker');
    assert.ok(webTargets.some(t => t.selector.includes('[role="tablist"]') && t.material === 'clear'));
    assert.ok(webTargets.some(t => t.selector.includes('[role="menuitem"]') && t.hover));
    assert.equal(materialSelect().props.selectedId, bubbleMaterial);
    const bubbleRule = `:is(${bubbleSelector}) {`;
    const bubbleStart = css.indexOf(bubbleRule);
    assert.ok(bubbleStart >= 0);
    const bubbleCss = css.slice(bubbleStart);
    const opacity = Number(bubbleCss.match(/--dsh-glass-base-opacity: (\d+)%;/)[1]);
    const bubbleRules = bubbleCss.split('\n}\n').filter(rule => rule.includes(bubbleSelector)).join('\n}\n') + '\n}';
    const darkOpacity = bubbleRules.match(/:where\(body\[data-ds-dark-theme\]\)[^{]+\{[^}]*--dsh-glass-base-opacity: (\d+)%;/);
    if (bubbleMaterial === 'regular') assert.ok(Number(darkOpacity?.[1]) > opacity);
    else assert.equal(darkOpacity, null);
    assert.match(bubbleRules, /backdrop-filter: var\(--dsh-glass-lens/);
    return opacity;
  }

  const save = storage.setItem;
  storage.setItem = () => { throw Error('denied'); };
  materialSelect().props.onSelect('regular');
  const error = () => settings().props.children.props.children[0].props.children.find(x => x?.props?.role === 'alert');
  assert.ok(error());
  storage.setItem = save;
  materialSelect().props.onSelect('regular');
  assert.equal(error(), undefined);
  const regularOpacity = checkEnabled('regular');
  materialSelect().props.onSelect('clear');
  assert.equal(stored.get('dsh-liquid-glass-material-v1'), 'clear');
  assert.ok(regularOpacity > checkEnabled('clear'));
  materialSelect().props.onSelect('regular');
  assert.equal(stored.get('dsh-liquid-glass-enabled-v1'), 'false');
  components = mount();
  checkEnabled('regular');
  assert.equal(materialSelect().props.selectedId, 'regular');
});

test('Built client has no native bridge or repack IPC wiring', () => {
  for (const token of ['dshGlassPilot', 'data-dsh-native', 'dsh-liquid-glass-native-v1', 'liquid-glass.repack', 'repack-host']) {
    assert.equal(code.includes(token), false, token);
  }
});

test('Existing bubble material migrates once and independent settings take priority', () => {
  const stored = new Map([['cyrene-background-v1', '{"nativeBubbleGlass":"regular"}']]);
  const client = load({getItem: key => stored.get(key), setItem: (key, value) => stored.set(key, value)});
  const slots = {inject() {}};
  client.apply({slots});
  assert.equal(stored.get('dsh-liquid-glass-material-v1'), 'regular');
  stored.set('dsh-liquid-glass-material-v1', 'clear');
  client.apply({slots});
  assert.equal(stored.get('dsh-liquid-glass-material-v1'), 'clear');
});
