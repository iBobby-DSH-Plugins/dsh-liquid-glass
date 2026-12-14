import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import test from 'node:test';
import {runInNewContext} from 'node:vm';

const require = createRequire(import.meta.url);
const React = require('react');
const code = readFileSync(new URL('../lib/client.js', import.meta.url), 'utf8');

function load(storage, react = React, page = {}) {
  let module;
  runInNewContext(code, {window: {...page, __ModuleLoader__: {load(value) { module = value; }}}, localStorage: storage});
  assert.equal(module.id, '@local/dsh-liquid-glass');
  return module.factory(specifier => {
    if (specifier === '@deepseek-ai/dsh-client-ui-primitives') return {Switch: 'button', Menu: 'menu', Button: 'button', IconChevronDownOutlineRegular: 'svg'};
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
  assert.deepEqual([...registered.keys()], ['shell.overlay', 'settings.section', 'plugins.detail.actions']);
  assert.equal(registered.get('settings.section').slot.label, 'Liquid Glass');
  assert.equal(typeof registered.get('shell.overlay').component, 'function');
});

test('Only the Liquid Glass bundle on Desktop without the bridge has a repack control', () => {
  const details = {subject: {kind: 'bundle', pkg: {name: '@local/dsh-liquid-glass'}}};
  const location = {protocol: 'dsh-app:', hostname: 'app'};
  function action(page) {
    let component;
    load({getItem: () => null, setItem() {}}, React, page).apply({slots: {
      inject: (_name, register) => register(),
      register(slot, implementation) {
        if (slot.name === 'plugins.detail.actions') component = implementation;
      },
    }});
    return component;
  }
  assert.ok(action({location})(details));
  assert.equal(action({location, dshGlassPilot: {}})(details), null);
  assert.equal(action({location: {protocol: 'https:', hostname: 'app'}})(details), null);
  assert.equal(action({location})({subject: {kind: 'bundle', pkg: {name: 'other'}}}), null);
});

test('Client pairs native targets with Web fallback and preserves independent materials and the glass toggle', () => {
  const stored = new Map([['dsh-liquid-glass-material-v1', 'regular']]);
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
  const checkbox = settings => settings().props.children[1].props.children[1];

  let components = mount();
  const surfaces = () => components.get('shell.overlay')();
  const settings = () => components.get('settings.section')();
  const materialSelect = () => settings().props.children[2].props.children.at(-1);
  function checkEnabled(bubbleMaterial) {
    assert.ok(checkbox(settings).props.checked);
    const [style, refraction] = surfaces().props.children;
    assert.equal(style.type, 'style');
    for (const output of [style.props.children, style.props['data-dsh-native-targets']]) {
      assert.doesNotMatch(output, /data-process-activity|data-compaction-seq/);
    }
    assert.equal(style.props['data-dsh-liquid-glass'], '');
    const targets = JSON.parse(style.props['data-dsh-native-targets']);
    assert.deepEqual(targets[0], {
      selector: 'button[class$="_newSession"][aria-label]:has([class*="_newSessionLabel"])', pane: 'sidebar', material: 'clear', anchor: true,
    });
    assert.deepEqual(targets.at(-1), {
      selector: '[data-conversation-region="chat"] :is([data-message-bubble], [data-question-reply] > div > div:has(> :is(dl, p)))', pane: 'chat', material: bubbleMaterial,
    });
    const quote = targets.find(({selector}) => selector.includes('[data-text-interaction-surface]'));
    assert.ok(quote);
    assert.equal(quote.pane, 'chat');
    assert.equal(quote.hover, undefined);
    // The installed renderer rejects the entire manifest above either limit.
    assert.ok(targets.length <= 20 && style.props['data-dsh-native-targets'].length <= 16_384);
    const readingSurfaces = ['todo-panel', 'data-goal-bar', 'data-queue-dock', 'data-variant="think"',
      'toBottomSlot', 'data-session-panel="docked"'];
    for (const marker of readingSurfaces) {
      const matching = targets.filter(({selector}) => selector.includes(marker));
      assert.equal(matching.length, 1, marker);
      assert.equal(matching[0].material, 'regular', marker);
      assert.equal(matching[0].hover, undefined, marker);
    }
    for (const target of targets.slice(0, -1)) {
      const regular = target.scope === 'plugins' || target === quote || target.selector.startsWith('[data-conversation-region="chat"] [data-composer-seat] [data-composer-card]') ||
        readingSurfaces.some(marker => target.selector.includes(marker));
      assert.equal(target.material, regular ? 'regular' : 'clear');
    }
    const menu = targets.find(({portal}) => portal === 'menu');
    assert.equal(menu?.tint, '--dsw-menu-surface-fill');
    assert.ok(targets.some(target => target.hover && target.pane === 'sidebar'));
    assert.ok(targets.some(target => target.hover && target.pane === 'chat'));
    for (const target of targets) {
      const {selector, hover} = target;
      assert.doesNotMatch(selector, /:hover$/);
      const webSelector = hover ? `:is(${selector}):hover` : selector;
      assert.equal(style.props.children.includes(`:is(${webSelector}):not([data-dsh-native-glass])`), true);
    }
    const webTargets = JSON.parse(JSON.stringify(refraction.props.targets));
    const guide = webTargets.filter(target => target.selector.includes('[data-sidebar-right-guide]'));
    assert.deepEqual(guide.map(({material, hover}) => [material, hover]), [['clear', false], ['clear', true]]);
    assert.ok(!guide[0].selector.includes(':hover'), 'The card stays mounted under the shell picker');
    assert.deepEqual(webTargets, targets
      .map(({selector, pane, material, hover = false}) => ({selector, pane, material, hover})));
    const bubbleSelector = webTargets.at(-1).selector;
    assert.equal(materialSelect().props.selectedId, bubbleMaterial);
    const bubbleRule = `:is(${bubbleSelector}):not([data-dsh-native-glass]) {`;
    const bubbleStart = style.props.children.indexOf(bubbleRule);
    assert.ok(bubbleStart >= 0);
    const bubbleCss = style.props.children.slice(bubbleStart);
    const opacity = Number(bubbleCss.match(/--dsh-glass-base-opacity: (\d+)%;/)[1]);
    const bubbleRules = bubbleCss.split('\n}\n').filter(rule => rule.includes(bubbleSelector)).join('\n}\n') + '\n}';
    const darkOpacity = bubbleRules.match(/:where\(body\[data-ds-dark-theme\]\)[^{]+\{[^}]*--dsh-glass-base-opacity: (\d+)%;/);
    if (bubbleMaterial === 'regular') assert.ok(Number(darkOpacity?.[1]) > opacity);
    else assert.equal(darkOpacity, null);
    const lightLensRule = bubbleRules.match(/:where\(body:not\(\[data-ds-dark-theme\]\)\)[^{]+:where\(\[data-dsh-sidebar-lens\], \[data-dsh-bubble-lens\]\) \{[^}]*--dsh-glass-refraction-finish: url\(#([^)]*)\)/);
    const {type: filters} = refraction.type(refraction.props);
    const lens = {id: 'test-lens', map: 'data:image/png;base64,', width: 32, height: 24, material: bubbleMaterial};
    const [defs] = filters({lenses: [lens]}).props.children;
    const [toneFilter] = defs.props.children;
    assert.equal(toneFilter ? toneFilter.props.id : null, lightLensRule?.[1] ?? null);
    assert.equal(Boolean(toneFilter), bubbleMaterial === 'clear');
    if (toneFilter) {
      const [transfer, matrix] = toneFilter.props.children;
      const [red, green, blue] = transfer.props.children;
      const curve = red.props.tableValues.split(' ').map(Number);
      assert.equal(green.props.tableValues, red.props.tableValues);
      assert.equal(blue.props.tableValues, red.props.tableValues);
      assert.equal(curve[0], 0);
      assert.equal(curve.at(-1), 1);
      assert.ok(curve.slice(1).every((value, index) => value > curve[index]));
      const weights = matrix.props.values.split(' ').map(Number);
      assert.equal(weights.length, 20);
      for (const channel of [0, 5, 10]) {
        assert.ok(weights[channel] + weights[channel + 1] + weights[channel + 2] + weights[channel + 4] >= 1);
      }
    }
    assert.equal(settings().props.children[3].props.children, '当前使用 Web 玻璃。');
    return opacity;
  }

  const regularOpacity = checkEnabled('regular');
  materialSelect().props.onSelect('clear');
  assert.equal(stored.get('dsh-liquid-glass-material-v1'), 'clear');
  assert.ok(regularOpacity > checkEnabled('clear'));
  materialSelect().props.onSelect('regular');
  checkbox(settings).props.onChange(false);
  assert.equal(checkbox(settings).props.checked, false);
  assert.equal(surfaces(), null);
  assert.equal(stored.get('dsh-liquid-glass-enabled-v1'), 'false');

  components = mount();
  assert.equal(checkbox(settings).props.checked, false);
  assert.equal(surfaces(), null);
  checkbox(settings).props.onChange(true);
  checkEnabled('regular');
});

test('Existing native bubble material migrates once and independent settings take priority', () => {
  const stored = new Map([['cyrene-background-v1', '{"nativeBubbleGlass":"regular"}']]);
  const client = load({getItem: key => stored.get(key), setItem: (key, value) => stored.set(key, value)});
  const slots = {inject() {}};
  client.apply({slots});
  assert.equal(stored.get('dsh-liquid-glass-material-v1'), 'regular');
  stored.set('dsh-liquid-glass-material-v1', 'clear');
  client.apply({slots});
  assert.equal(stored.get('dsh-liquid-glass-material-v1'), 'clear');
});
