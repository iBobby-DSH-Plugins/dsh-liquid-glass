import React, {useEffect, useId, useState} from 'react';
import {flushSync} from 'react-dom';
import {createDisplacementMap} from './glass-optics';
import {lensAttributes, RefractionFilters, type Lens} from './glass-refraction';
import {trackHistoryVisibility} from './history-visibility';
import type {WebTarget} from './glass-surface';

const targetContext = '[data-slot="sidebar"], [data-conversation-region="chat"], header[data-window-drag], [data-sidebar-right-guide]';
const targetStructure = '[data-trigger-menu], [data-chat-node-key], [data-slot="sidebar"], [data-conversation-region], header[data-window-drag], [data-conversation-header-corner], [class*="_newSessionLabel"], [data-sidebar-right-guide]';
const contextAttributes = ['data-slot', 'data-conversation-region', 'data-window-drag', 'data-conversation-header-corner', 'data-sidebar-right-guide', 'data-sidebar-right-guide-entry'];
const targetAttributes = [
  ...contextAttributes, 'data-animating', 'data-dragging',
  'class', 'role', 'disabled', 'href', 'aria-current', 'aria-expanded', 'aria-selected', 'aria-label',
  'aria-disabled', 'aria-haspopup', 'aria-pressed', 'data-row-key', 'data-message-bubble', 'data-question-reply',
  'data-variant', 'data-expanded', 'data-open', 'data-disclosure-header',
  'hidden', 'data-chat-motion', 'data-chat-node-key', 'data-turn-process-member',
  'data-composer-seat', 'data-composer-card', 'data-state', 'aria-busy', 'data-testid', 'data-goal-bar', 'data-queue-dock',
  'data-session-panel', 'data-session-panel-motion',
  'aria-checked', 'data-highlighted', 'data-menu-material', 'data-model-menu', 'data-menu-phase', 'data-anchor-side', 'data-submenu-layout', 'aria-hidden',
  'data-turn-tail', 'data-clock', 'data-active', 'data-unavailable',
  'data-forge-header', 'data-sidebar-right-expand', 'data-disabled',
  'data-forge-current-branch', 'data-forge-base-branch', 'data-forge-worktree', 'data-sidebar-workspace-header',
];

const opticalMedia = '(prefers-reduced-transparency: no-preference) and (prefers-contrast: no-preference)';

export function WebRefraction({targets}: {targets: WebTarget[]}) {
  const [allowed, setAllowed] = useState(() => matchMedia(opticalMedia).matches);
  useEffect(() => {
    const query = matchMedia(opticalMedia);
    const sync = () => setAllowed(query.matches);
    query.addEventListener('change', sync);
    sync();
    return () => query.removeEventListener('change', sync);
  }, []);
  return allowed ? <VisibleLenses targets={targets}/> : null;
}

function VisibleLenses({targets}: {targets: WebTarget[]}) {
  const prefix = `dsh-web-lens-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const [dark, setDark] = useState(() => document.body.hasAttribute('data-ds-dark-theme'));
  const [lenses, setLenses] = useState<Lens[]>([]);

  useEffect(() => {
    // Firefox parses url() on backdrop-filter but does not apply the SVG
    // graph. Keep the CSS material for those engines.
    if (!CSS.supports('backdrop-filter', 'url(#dsh-lens)') || typeof OffscreenCanvas !== 'function' ||
        !/Chrom(?:e|ium)\//.test(navigator.userAgent)) return;
    setDark(document.body.hasAttribute('data-ds-dark-theme'));
    const history = trackHistoryVisibility();
    const fixed = targets.filter(target => !target.hover);
    const hover = matchMedia('(hover: hover)').matches ? targets.filter(target => target.hover) : [];
    const fixedSelector = fixed.map(target => target.selector).join(', ');
    const observed = new Map<Element, WebTarget>();
    const visible = new Set<Element>();
    const hovered = new Map<Element, WebTarget>();
    const dirty = new Set<Element>();
    const assignments = new Map<Element, Lens>();
    const maps = new Map<string, Lens>();
    const moving = new Map<Element, string>();
    let motionId = 0;
    let active = new Set<Lens>();
    let pointer: Element | null = Array.from(document.querySelectorAll(':hover')).at(-1) ?? null;
    let frame = 0;
    let rescan = true;
    // The SVG filter is committed by a later React render. Activating the CSS
    // url(#id) in the same animation frame paints before that filter exists,
    // leaving a frame with no backdrop blur. Keep the CSS fallback until the
    // filter element is actually in the document, then bind the lens.
    const pending = new Set<Element>();
    const requested = new Set<Lens>();

    function schedule() {
      if (!frame) frame = requestAnimationFrame(refresh);
    }

    const resize = new ResizeObserver(entries => {
      for (const {target, borderBoxSize} of entries) {
        const size = borderBoxSize[0];
        const lens = assignments.get(target);
        // A newly observed element can already have been measured by refresh.
        if (size && lens && Math.round(size.inlineSize) === lens.width && Math.round(size.blockSize) === lens.height) continue;
        dirty.add(target);
      }
      if (dirty.size) schedule();
    });
    // Prepare a short band before a bubble enters the viewport. DSH scrolls
    // nested panes, so the margin needs to apply at each scroll clip.
    const margins = {rootMargin: '240px 0px', scrollMargin: '240px 0px'};
    const intersections = new IntersectionObserver(entries => {
      for (const {target, isIntersecting} of entries) {
        if (!observed.has(target)) continue;
        if (isIntersecting) visible.add(target);
        else visible.delete(target);
        track(target);
      }
      schedule();
    }, margins);

    function track(element: Element) {
      dirty.add(element);
      if (visible.has(element) || hovered.has(element)) resize.observe(element, {box: 'border-box'});
      else resize.unobserve(element);
    }

    function syncFixed() {
      const next = new Map<Element, WebTarget>();
      for (const element of document.querySelectorAll(fixedSelector)) {
        const target = fixed.find(rule => element.matches(rule.selector));
        if (target) next.set(element, target);
      }
      for (const element of observed.keys()) {
        if (next.has(element)) continue;
        intersections.unobserve(element);
        observed.delete(element);
        visible.delete(element);
        track(element);
      }
      for (const [element, target] of next) {
        if (!observed.has(element)) {
          intersections.observe(element);
          // IntersectionObserver reports after the first paint. Seed targets
          // that are wholly in the viewport so their lens can land in that
          // paint; clipped targets still wait for the observer.
          const bounds = element.getBoundingClientRect();
          if (bounds.width > 0 && bounds.height > 0 && bounds.top >= 0 && bounds.left >= 0 &&
              bounds.bottom <= window.innerHeight && bounds.right <= window.innerWidth) {
            visible.add(element);
          }
        }
        if (observed.get(element) !== target) {
          observed.set(element, target);
          if (visible.has(element)) dirty.add(element);
        }
      }
    }

    function syncHover() {
      const previous = new Map(hovered);
      hovered.clear();
      // Resolve the pointer's ancestor chain only. Idle rows never need a filter.
      for (let element = pointer?.isConnected ? pointer : null; element && hover.length; element = element.parentElement) {
        const target = hover.find(rule => element.matches(rule.selector));
        if (target) hovered.set(element, target);
      }
      for (const [element, target] of previous) {
        if (hovered.get(element) !== target) track(element);
      }
      for (const [element, target] of hovered) {
        if (previous.get(element) !== target) track(element);
      }
    }

    function release(element: Element) {
      if (!assignments.has(element)) return;
      element.removeAttribute(lensAttributes.sidebar);
      element.removeAttribute(lensAttributes.chat);
      if (element instanceof HTMLElement) element.style.removeProperty('--dsh-glass-lens');
      moving.delete(element);
      assignments.delete(element);
    }

    function assign(element: Element, attribute: string, lens: Lens) {
      assignments.set(element, lens);
      if (element.getAttribute(attribute) === lens.id) return;
      const other = attribute === lensAttributes.chat ? lensAttributes.sidebar : lensAttributes.chat;
      element.removeAttribute(other);
      element.setAttribute(attribute, lens.id);
      // Keep a scrolling row's filter binding local to that row.
      if (element instanceof HTMLElement) element.style.setProperty('--dsh-glass-lens', `url(#${lens.id})`);
    }

    function refresh() {
      frame = 0;
      if (pending.size) {
        for (const element of pending) dirty.add(element);
        pending.clear();
      }
      requested.clear();
      if (rescan) {
        rescan = false;
        history.sync();
        syncFixed();
      }
      syncHover();
      for (const element of dirty) {
        const target = (visible.has(element) ? observed.get(element) : undefined) ?? hovered.get(element);
        if (!target || !element.isConnected) {
          release(element);
          continue;
        }
        const {pane, material} = target;
        const attribute = lensAttributes[pane];
        const bounds = element.getBoundingClientRect();
        const width = Math.round(bounds.width);
        const height = Math.round(bounds.height);
        if (!width || !height) {
          release(element);
          continue;
        }
        // Reuse the bitmap, not the SVG viewport. Percentages on feImage
        // resolve against the outer viewport in Chromium. Give independently
        // resizing controls separate dimensions even if they shared a lens.
        const previous = assignments.get(element);
        if (previous?.material === material && element.closest('[class$="_frame"]:is([data-animating], [data-dragging])')) {
          if (previous.width === width && previous.height === height) continue;
          const id = moving.get(element) ?? `${prefix}-${material}-motion-${++motionId}`;
          moving.set(element, id);
          const lens = {...previous, id, width, height};
          if (!document.getElementById(lens.id)) {
            requested.add(lens);
            pending.add(element);
            continue;
          }
          assign(element, attribute, lens);
          continue;
        }
        moving.delete(element);
        const corner = getComputedStyle(element).borderTopLeftRadius;
        const parsedRadius = parseFloat(corner) || 0;
        const radius = Math.round(Math.min(corner.endsWith('%') ? parsedRadius * Math.min(width, height) / 100 : parsedRadius,
          width / 2, height / 2));
        const id = `${prefix}-${material}-${width}-${height}-${radius}`;
        let lens = maps.get(id);
        if (!lens) {
          const map = createDisplacementMap(width, height, radius, material);
          if (!map) {
            release(element);
            continue;
          }
          lens = {id, ...map, width, height, material};
          maps.set(id, lens);
        }
        if (!document.getElementById(lens.id)) {
          requested.add(lens);
          pending.add(element);
          continue;
        }
        assign(element, attribute, lens);
      }
      dirty.clear();
      const next = new Set([...assignments.values(), ...requested]);
      // Keep only a small warm cache to reuse maps when moving between equally sized rows.
      for (const [id, lens] of maps) {
        if (maps.size <= next.size + 24) break;
        if (!next.has(lens)) maps.delete(id);
      }
      const changed = next.size !== active.size || [...next].some(lens => !active.has(lens));
      if (changed) {
        active = next;
        // A filter requested in this frame must be in the DOM before this
        // frame paints. Flush that small state update so the retry below can
        // bind the lens without spending a whole animation frame on the CSS
        // fallback.
        if (pending.size) flushSync(() => setLenses([...active]));
        else setLenses([...active]);
      }
      if (pending.size) {
        if (!changed) {
          // The state update did not commit the new filter: retry next frame
          // instead of spinning in this callback.
          schedule();
          return;
        }
        for (const element of pending) dirty.add(element);
        pending.clear();
        refresh();
      }
    }

    function trackPointer(target: EventTarget | null) {
      const next = target instanceof Element ? target : null;
      if (next === pointer) return;
      pointer = next;
      schedule();
    }

    function syncFocus(event: FocusEvent) {
      if (!(event.target instanceof Element) || !event.target.closest('[data-slot="sidebar"], [data-menu-material]')) return;
      rescan = true;
      schedule();
    }
    const onPointerOver = (event: PointerEvent) => trackPointer(event.target);
    const onPointerOut = (event: PointerEvent) => trackPointer(event.relatedTarget);
    if (hover.length) {
      document.addEventListener('pointerover', onPointerOver);
      document.addEventListener('pointerout', onPointerOut);
    }

    document.addEventListener('focusin', syncFocus);
    document.addEventListener('focusout', syncFocus);

    const structure = `${targetStructure}, ${fixedSelector}`;
    const changes = new MutationObserver(records => {
      for (const record of records) {
        if (!(record.target instanceof HTMLElement)) continue;
        if (record.target === document.body && record.attributeName === 'data-ds-dark-theme') {
          setDark(document.body.hasAttribute('data-ds-dark-theme'));
          continue;
        }
        if (record.attributeName === 'data-animating' || record.attributeName === 'data-dragging') {
          if (record.target.matches('[class$="_frame"]')) {
            for (const element of moving.keys()) dirty.add(element);
            schedule();
          }
          continue;
        }
        const inContext = Boolean(record.target.closest(targetContext));
        const relevant = record.type === 'attributes'
          ? inContext || observed.has(record.target) || record.target.matches(structure) || contextAttributes.includes(record.attributeName ?? '')
          : Array.from(record.addedNodes).some(node => node instanceof HTMLElement &&
            (node.matches(structure) || node.querySelector(structure))) ||
            Array.from(record.removedNodes).some(node => node instanceof HTMLElement &&
              (inContext || node.matches(targetStructure) || node.querySelector(targetStructure)));
        if (!relevant) continue;
        if (assignments.has(record.target)) dirty.add(record.target);
        rescan = true;
      }
      if (rescan) schedule();
    });
    changes.observe(document.body, {subtree: true, childList: true, attributes: true,
      attributeFilter: [...targetAttributes, 'data-ds-dark-theme']});
    schedule();

    return () => {
      document.removeEventListener('pointerover', onPointerOver);
      document.removeEventListener('pointerout', onPointerOut);
      document.removeEventListener('focusin', syncFocus);
      document.removeEventListener('focusout', syncFocus);
      changes.disconnect();
      history.dispose();
      intersections.disconnect();
      resize.disconnect();
      cancelAnimationFrame(frame);
      for (const element of assignments.keys()) release(element);
    };
  }, [prefix, targets]);

  return <RefractionFilters lenses={lenses} dark={dark}/>;
}
