import { Button, IconChevronDownOutlineRegular, Menu } from '@deepseek-ai/dsh-client-ui-primitives'
import React, {useMemo, useState, useSyncExternalStore} from 'react';
import type {ComponentType} from 'react';
import {WebRefraction} from './web-refraction';
import {glassSurfaces} from './surfaces';
import {materialKey, readMaterial, type Material} from './preferences';

type Slot =
  | {name: 'shell.overlay'; id: string; order: number}
  | {name: 'plugins.bundle.config'; key: string};
interface ClientContext {
  slots: {
    inject(name: string, register: () => unknown): void;
    register<Props extends object>(slot: Slot, component: ComponentType<Props>): unknown;
  };
}

export const inject = ['slots'];

export function apply(ctx: ClientContext) {
  let material: Material = 'clear';
  try {
    material = readMaterial(localStorage);
    localStorage.setItem(materialKey, material);
  } catch {
    // Use the in-memory setting when storage is unavailable.
  }
  const listeners = new Set<() => void>();
  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
  };
  const snapshot = () => material;
  let failed = false;
  const saveFailed = () => failed;
  function setMaterial(value: Material) {
    material = value;
    try { localStorage.setItem(materialKey, value); failed = false; } catch { failed = true; }
    for (const listener of listeners) listener();
  }

  function GlassSurfaces() {
    const bubbleMaterial = useSyncExternalStore(subscribe, snapshot);
    const {webTargets, css} = useMemo(() => glassSurfaces(bubbleMaterial), [bubbleMaterial]);
    return <>
      <style data-dsh-liquid-glass="">{css}</style>
      <WebRefraction key={bubbleMaterial} targets={webTargets}/>
    </>;
  }

  function GlassSettings() {
    const bubbleMaterial = useSyncExternalStore(subscribe, snapshot);
    const showError = useSyncExternalStore(subscribe, saveFailed);
    const [open, setOpen] = useState(false);
    const materials = [{id: 'clear', label: 'Clear（通透）'}, {id: 'regular', label: 'Regular（标准）'}];
    const row = {display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12} as const;
    return <section aria-label="玻璃效果" style={{display: 'grid', gap: 20, fontSize: 13, lineHeight: 1.5, color: 'var(--dsw-alias-label-primary)'}}>
      <div style={row}>
        <div style={{display: 'grid', gap: 4}}>
          用户气泡玻璃
          {showError && <span role="alert">无法保存材质，当前修改仅在本页有效。</span>}
          <span style={{fontSize: 12, color: 'var(--dsw-alias-label-secondary)'}}>仅影响自己发送的消息。</span>
        </div>
        <Menu open={open} onClose={() => setOpen(false)} portal align="end"
          items={materials} selectedId={bubbleMaterial}
          onSelect={id => {
            setOpen(false);
            setMaterial(id === 'regular' ? 'regular' : 'clear');
          }}
          anchor={<Button variant="outline" aria-label="用户气泡玻璃" aria-haspopup="menu"
            aria-expanded={open} onClick={() => setOpen(!open)}>
            {materials.find(item => item.id === bubbleMaterial)?.label}<IconChevronDownOutlineRegular />
          </Button>} />
      </div>
    </section>;
  }

  ctx.slots.inject('shell.overlay', () => ctx.slots.register(
    {name: 'shell.overlay', id: 'dsh-liquid-glass-surfaces', order: 10}, GlassSurfaces,
  ));
  ctx.slots.inject('plugins.bundle.config', () => ctx.slots.register(
    {name: 'plugins.bundle.config', key: '@local/dsh-liquid-glass'}, GlassSettings,
  ));
}
