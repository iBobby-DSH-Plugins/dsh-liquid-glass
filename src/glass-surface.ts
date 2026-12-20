import {lensAttributes} from './glass-refraction';
import type {Material} from './preferences';

const nativeGlass = '[data-dsh-native-glass]';
export type WebTarget = {selector: string; pane: keyof typeof lensAttributes; material: Material; hover: boolean};
type WebLift = 'control' | 'card' | 'tool' | 'badge';
type EdgeProfile = {top: number[]; bottom: number[]};

// Clear lets the wallpaper show through. Regular uses more of the theme fill to stabilize contrast behind text.
const webMaterials = {
  clear: {
    opacity: '29%', compactOpacity: '21%', highlight: '30%', sideRim: '5%',
    edge: {top: [0.85, 0.53, 0.20, 0.08, 0.02, 0], bottom: [0.87, 0.54, 0.20, 0.08, 0.02, 0]},
    lightEdge: {top: [0.95, 0.75, 0.50, 0.22, 0.04, 0], bottom: [0.96, 0.78, 0.52, 0.21, 0.04, 0]},
  },
  regular: {
    opacity: '44%', compactOpacity: '42%', highlight: '18%', sideRim: '4%',
    edge: {top: [0.52, 0.31, 0.11, 0.04, 0.01, 0], bottom: [0.57, 0.36, 0.13, 0.04, 0.01, 0]},
    lightEdge: {top: [0.76, 0.53, 0.29, 0.13, 0.03, 0], bottom: [0.74, 0.50, 0.28, 0.12, 0.03, 0]},
  },
};
const edgeReflectionStops = [0, 0.5, 1, 2.1, 4, 6];
const darkSidebarEdge = {
  top: [0.61, 0.33, 0.15, 0.07, 0.03, 0],
  bottom: [0.64, 0.33, 0.15, 0.07, 0.03, 0],
};

// CSS-only first paint and the contrasting ink behind the foreground glyphs.
export const webPaletteCss = `
[${lensAttributes.chat}] { --dsh-reading-filter: blur(8px) url(#dsh-reading-backdrop); }
body { --dsh-glass-ink: color-mix(in srgb, var(--dsw-alias-bg-layer-1, white) 80%, white); }
body[data-ds-dark-theme] {
  --dsh-glass-ink: color-mix(in srgb, var(--dsw-alias-bg-layer-1, black) 80%, black);
  --dsh-glass-sidebar-filter: brightness(1.095) saturate(1.11);
  --dsh-glass-sidebar-opacity: 13%;
  --dsh-glass-sidebar-highlight: 96%;
}
/* Keep at least one device pixel of separation beside a glyph. The stroke
   is painted behind the fill, so only its outer half can be seen. */
@media (resolution < 2dppx) {
  body { --dsh-glass-stroke: min(2.8px, .2em); }
  body[data-ds-dark-theme] {
    --dsh-glass-ink: color-mix(in srgb, var(--dsw-alias-bg-layer-1, black) 90%, white);
    --dsh-glass-ink-strength: 98%;
  }
}
@media (resolution < 1.5dppx) {
  body { --dsh-glass-stroke: min(4px, .28em); }
}
`;

// Both reflections live in one background layer, clipped to the surface's rounded edge.
function edgeReflection(light: string, {top, bottom}: EdgeProfile) {
  const distance = (index: number) => `${edgeReflectionStops[index]}px`;
  const stop = (strength: number, position: string) =>
    `color-mix(in srgb, ${light} calc(var(--dsh-glass-reflection, 100%) * ${strength}), transparent) ${position}`;
  const topStops = top.map((strength, index) => stop(strength, distance(index)));
  const bottomStops = bottom.map((strength, index) => stop(strength, `calc(100% - ${distance(index)})`)).reverse();
  return `linear-gradient(to bottom, ${[...topStops, ...bottomStops].join(', ')})`;
}

export const nativeGlassCss = `
${nativeGlass} {
  /* A Web fill can drift away from its native glass view when the page scrolls. */
  background: transparent !important;
}
`;

export function glassTarget({selector, pane = 'chat', scope, material = 'clear', tint, portal, compact, lift, anchor, transient, hover = false}: {
  selector: string;
  pane?: 'sidebar' | 'chat';
  scope?: 'plugins';
  material?: Material;
  tint?: `--${string}`;
  portal?: 'menu';
  compact?: boolean;
  lift?: WebLift;
  anchor?: boolean;
  transient?: boolean;
  hover?: boolean;
}) {
  const activeSelector = hover ? `:is(${selector}):hover` : selector;
  // Blur the menu backing only. A filter on the portal would reparent fixed submenus.
  const backing = portal === 'menu' ? ' > :first-child[aria-hidden="true"]' : '';
  const surface = `:is(${activeSelector}):not(${nativeGlass})${backing}`;
  return {
    // The desktop renderer resolves hover separately from target eligibility.
    native: {selector, pane, material, ...(scope ? {scope} : {}), ...(tint ? {tint} : {}),
      ...(portal ? {portal} : {}), ...(anchor ? {anchor} : {}),
      ...(transient ? {transient} : {}), ...(hover ? {hover} : {})},
    web: {selector: selector + backing, pane, material, hover} satisfies WebTarget,
    webCss: glassSurface(surface, pane, material, compact, hover, lift),
  };
}

// Draw the contrasting edge under the glyphs. An element filter would
// displace the upper text along with the background.
export const foregroundInk = `
  paint-order: stroke fill;
  -webkit-text-stroke: var(--dsh-glass-stroke, min(2px, .14em)) color-mix(in srgb, var(--dsh-glass-ink) var(--dsh-glass-ink-strength, 79%), transparent);
  text-shadow: 0 0 2px color-mix(in srgb, var(--dsh-glass-ink) 88%, transparent);`;

// Important declarations in this layer take precedence over unlayered host and theme rules.
export function glassSurface(surface: string, pane: WebTarget['pane'], material: Material, compact = false, hover = false, lift?: WebLift) {
  const blur = compact ? '6px' : '10px';
  const tone = webMaterials[material];
  const opacity = compact ? tone.compactOpacity : tone.opacity;
  const shadow = `${compact ? '0 1px 4px' : '0 4px 16px'} rgb(24 20 32 / 15%)`;
  const base = 'var(--dsw-alias-bg-layer-1, Canvas)';
  const light = 'var(--dsh-glass-light, white)';
  const rim = 'var(--dsh-glass-edge-shadow, inset 0 0 0 1px)';
  const palette = 'var(--dsh-glass-fill, var(--dsh-glass-base-fill))';
  const surfaceFill = lift
    ? `color-mix(in srgb, ${palette}, ${light} var(--dsh-glass-${lift}-lift, 0%))`
    : palette;
  const fill = 'color-mix(in srgb, var(--dsh-glass-surface-fill) var(--dsh-glass-opacity, var(--dsh-glass-base-opacity)), transparent)';
  const backdrop = `blur(${blur}) var(--dsh-glass-backdrop-tone,)`;
  // Size the gradient tile, since Chromium rejects mixed units in gradient radii.
  const glint = (corner: string, size: string, strength: string) =>
    `radial-gradient(ellipse 100% 100% at ${corner}, color-mix(in srgb, ${light} ${strength}, transparent), transparent) ${corner} / ${size} no-repeat`;
  const lower = glint('bottom right', 'min(60px, 32%) min(18px, 50%)', material === 'regular' ? '4%' : '5%');
  const softReflection = material === 'regular'
    ? `${glint('top left', 'min(72px, 36%) min(22px, 55%)', 'var(--dsh-glass-reflection, 9%)')}, ${lower}`
    : lower;
  const fallback = `
    background: var(--dsh-glass-fallback, var(--dsw-alias-bg-layer-1, Canvas)) !important;
    border-color: var(--dsh-glass-edge, var(--dsw-alias-border-l2, transparent)) !important;
    box-shadow: none !important;
    -webkit-backdrop-filter: none !important;
    backdrop-filter: none !important;`;
  // Keep the wallpaper's color visible through Regular. Match the brighter
  // AppKit material in light mode while limiting bright backdrops in dark mode.
  const regularTone = material === 'regular' ? `
${surface} {
  --dsh-glass-backdrop-tone: brightness(1.09) saturate(1.4);
}
:where(body[data-ds-dark-theme]) ${surface} {
  --dsh-glass-base-fill: color-mix(in srgb, ${base}, ${light} 25%);
  --dsh-glass-base-opacity: ${compact ? '44%' : '46%'};
  --dsh-glass-backdrop-tone: saturate(1.45);
}
` : '';
  const lightPalette = `
:where(body:not([data-ds-dark-theme])) ${surface} {
  --dsh-glass-edge-reflection: ${edgeReflection(light, tone.lightEdge)};
  ${material === 'clear' ? `
  --dsh-glass-base-fill: color-mix(in srgb, ${base}, ${light} 69%);
  --dsh-glass-base-opacity: ${compact ? tone.compactOpacity : '31.5%'};
  --dsh-glass-soft-reflection: radial-gradient(ellipse 75% 12px at 72% bottom,
    color-mix(in srgb, ${light} 11%, transparent), transparent);
  box-shadow: 0 0 0 0.65px color-mix(in srgb, var(--dsw-alias-label-primary, CanvasText) 11%, transparent),
    ${rim} color-mix(in srgb, ${light} ${tone.sideRim}, transparent) !important;` : ''}
}
`;
  // Native Clear lifts the dark sidebar backdrop. A pale, low-opacity fill
  // plus a small backdrop adjustment matches that lift across wallpaper tones.
  const darkSidebarClear = material === 'clear' && pane === 'sidebar' ? `
:where(body[data-ds-dark-theme]) ${surface} {
  --dsh-glass-surface-fill: color-mix(in srgb, white var(--dsh-glass-clear-highlight-mix, var(--dsh-glass-sidebar-highlight)), var(--dsh-glass-fill, ${base}));
  --dsh-glass-base-opacity: var(--dsh-glass-sidebar-opacity);
  --dsh-glass-backdrop-tone: var(--dsh-glass-sidebar-filter);
  --dsh-glass-edge-reflection: ${edgeReflection(light, darkSidebarEdge)};
  background-origin: border-box !important;
}
` : '';
  const ready = `${surface}:where([${lensAttributes.sidebar}], [${lensAttributes.chat}])`;
  const css = `
${surface} {
  --dsh-glass-edge-reflection: ${edgeReflection(light, tone.edge)};
  --dsh-glass-soft-reflection: ${softReflection};
  --dsh-glass-base-fill: color-mix(in srgb, ${base}, ${light} ${tone.highlight});
  --dsh-glass-surface-fill: ${surfaceFill};
  --dsh-glass-base-opacity: ${opacity};
  background:
    var(--dsh-glass-edge-reflection),
    var(--dsh-glass-soft-reflection),
    ${fill} !important;
  border-color: transparent !important;
  -webkit-backdrop-filter: ${backdrop} !important;
  backdrop-filter: ${backdrop} !important;
  box-shadow: ${shadow},
    ${rim} color-mix(in srgb, ${light} ${tone.sideRim}, transparent) !important;
}
${regularTone}
${lightPalette}
${darkSidebarClear}
@supports (backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px)) {
  @media (prefers-reduced-transparency: no-preference) and (prefers-contrast: no-preference) {
    ${surface} {
      /* Use a circular arc to match AppKit more closely while keeping the DSH radius. */
      corner-shape: round !important;
    }
    /* The filter already includes the material tone and specular rim. Only
       semantic tints and interaction feedback belong on top of it. */
    ${ready} {
      --dsh-glass-base-opacity: ${lift ? '6%' : '0%'};
      background: ${fill} !important;
      backdrop-filter: var(--dsh-glass-lens, ${backdrop}) !important;
      box-shadow: ${rim} transparent !important;
      ${foregroundInk}
    }
  }
}
@supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) {
  ${surface} {${fallback}}
}
@media (prefers-reduced-transparency: reduce), (prefers-contrast: more) {
  ${surface} {${fallback}}
}
`;
  return hover ? `@media (hover: hover) {${css}}` : css;
}
