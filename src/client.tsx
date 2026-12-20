import { Button, IconChevronDownOutlineRegular, Menu, Switch } from '@deepseek-ai/dsh-client-ui-primitives'
import React, {useMemo, useState, useSyncExternalStore} from 'react';
import type {ComponentType} from 'react';
import {WebRefraction} from './web-refraction';
import {glassSurfaces} from './surfaces';
import {enabledKey, materialKey, preferNativeKey, readMaterial, type Material} from './preferences';
import {RepackAction} from './repack-client';

type Slot = {name: string; id: string; order: number; label?: string};
interface ClientContext {
  slots: {
    inject(name: string, register: () => unknown): void;
    register<Props extends object>(slot: Slot, component: ComponentType<Props>): unknown;
  };
}

export const inject = ['slots'];

export function apply(ctx: ClientContext) {
  const hasBridge = typeof (window as Window & {dshGlassPilot?: {available?: unknown}}).dshGlassPilot?.available === 'function';
  type Settings = {enabled: boolean; bubbleMaterial: Material; preferNative: boolean};
  const keys = {enabled: enabledKey, bubbleMaterial: materialKey, preferNative: preferNativeKey};
  let settings: Settings = {enabled: true, bubbleMaterial: 'clear', preferNative: false};
  try {
    settings = {
      enabled: localStorage.getItem(enabledKey) !== 'false',
      bubbleMaterial: readMaterial(localStorage),
      preferNative: hasBridge && localStorage.getItem(preferNativeKey) === 'true',
    };
    localStorage.setItem(materialKey, settings.bubbleMaterial);
  } catch {
    // Use the in-memory setting when storage is unavailable.
  }
  const listeners = new Set<() => void>();
  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
  };
  const snapshot = () => settings;
  function update<K extends keyof Settings>(key: K, value: Settings[K]) {
    settings = {...settings, [key]: value};
    try { localStorage.setItem(keys[key], String(value)); } catch { /* Keep the in-memory setting. */ }
    for (const listener of listeners) listener();
  }

  function GlassSurfaces() {
    const {enabled, bubbleMaterial, preferNative} = useSyncExternalStore(subscribe, snapshot);
    const {nativeTargets, webTargets, css} = useMemo(() => glassSurfaces(bubbleMaterial), [bubbleMaterial]);
    if (!enabled) return null;
    return <>
      <style data-dsh-liquid-glass="" data-dsh-plugin-tabs={preferNative ? '' : undefined}
        data-dsh-native-targets={preferNative ? JSON.stringify(nativeTargets) : undefined}>
        {css}
      </style>
      <WebRefraction key={bubbleMaterial} targets={webTargets}/>
    </>;
  }

  function GlassSettings() {
    const {enabled, bubbleMaterial, preferNative} = useSyncExternalStore(subscribe, snapshot);
    const [open, setOpen] = useState(false);
    const materials = [{id: 'clear', label: 'Clear（通透）'}, {id: 'regular', label: 'Regular（标准）'}];
    return <section style={{display: 'grid', gap: 24, maxWidth: 720, color: 'var(--dsw-alias-label-primary)'}}>
      <h2 style={{margin: 0, fontSize: 16, lineHeight: '24px', fontWeight: 500}}>Liquid Glass</h2>
      <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between'}}>
        启用 Liquid Glass
        <Switch checked={enabled} label="启用 Liquid Glass" onChange={value => update('enabled', value)}/>
      </div>
      {enabled && <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between'}}>
        用户气泡玻璃
        <Menu open={open} onClose={() => setOpen(false)} portal align="end"
          items={materials} selectedId={bubbleMaterial}
          onSelect={id => {
            setOpen(false);
            const value = id === 'regular' ? 'regular' : 'clear';
            update('bubbleMaterial', value);
          }}
          anchor={<Button variant="outline" aria-label="用户气泡玻璃" aria-haspopup="menu"
            aria-expanded={open} onClick={() => setOpen(!open)}>
            {materials.find(item => item.id === bubbleMaterial)?.label}<IconChevronDownOutlineRegular />
          </Button>} />
      </div>}
      {enabled && hasBridge && <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between'}}>
        优先使用原生玻璃
        <Switch checked={preferNative} label="优先使用原生玻璃"
          onChange={value => update('preferNative', value)}/>
      </div>}
      {enabled && !preferNative && <p>当前使用 Web 玻璃。</p>}
    </section>;
  }

  const register = (name: string, id: string, order: number, component: ComponentType, label?: string) =>
    ctx.slots.inject(name, () => ctx.slots.register({name, id, order, label}, component));
  register('shell.overlay', 'dsh-liquid-glass-surfaces', 10, GlassSurfaces);
  register('settings.section', 'dsh-liquid-glass-settings', 1060, GlassSettings, 'Liquid Glass');
  ctx.slots.inject('plugins.detail.actions', () => ctx.slots.register({
    name: 'plugins.detail.actions', id: 'dsh-liquid-glass-repack', order: 0,
  }, RepackAction));
}
