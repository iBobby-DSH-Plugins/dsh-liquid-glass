import {glassTarget, nativeGlassCss, sidebarToneCss} from './glass-surface';
import type {Material} from './preferences';
import {sidebarStart, sidebarEntry, sidebarTrigger, sidebarSettings, sidebarControls, sidebarFooter, sidebarListRow, updateButton} from './sidebar-glass-selectors';

const chat = '[data-conversation-region="chat"]';
export const userBubble = `${chat} [data-message-bubble]`;
const thinkingHeader = `${chat} [data-variant="think"][data-expanded] > [data-open] > [data-disclosure-header]`;
const compactionToggle = `${chat} button[data-compaction-seq]`;
const processHeader = `${chat} [data-step-process] button[data-process-activity][aria-expanded="true"]`;
const historyHeaders = `:is(${thinkingHeader}, ${compactionToggle}, ${processHeader})`;
const composer = `${chat} [data-composer-seat]`;
const todo = 'section[data-testid="todo-panel"]';
const goal = '[data-goal-bar] > div';
const queue = '[data-queue-dock] > div';
const dockCards = `${composer} :is(${todo}, ${goal}, ${queue})`;
// The overlay covers messages. During the slide, a native frame would lag the CSS transform.
const sessionPanel = `${chat} aside[data-session-panel="docked"]:not([data-session-panel-motion])`;
const turnActions = `${chat} [data-turn-tail] [data-clock="end"]`;
const turnAction = `${turnActions} > button:not(:disabled, [data-unavailable])`;
const feedbackAction = `${turnActions} > [data-slot="conversation.chat.assistant-actions"] button[aria-pressed]:not(:disabled, [aria-disabled="true"])`;
const ratedTurn = `${feedbackAction}[data-active][aria-pressed="true"]`;
const turnUsage = `${turnActions} > ${hostClass('endInfo')} button[aria-haspopup="dialog"]`;
// The Desktop bundle contains both [hash]_[local] and _[local]_[hash]_[line].
function hostClass(name: string) {
  return `:is([class~="${name}"], [class$="_${name}"], [class*="_${name} "], [class^="_${name}_"], [class*=" _${name}_"])`;
}

const toBottom = `${chat} ${hostClass('toBottomSlot')} > button${hostClass('toBottom')}[aria-label]`;
const chatTextInteraction = '[data-text-interaction-surface][aria-hidden="false"]';
const quoteSlot = '[data-slot="conversation.chat.text-interaction"]';
const quoteAction = `${chat} ${chatTextInteraction} > ${quoteSlot} > button${hostClass('action')}:not(:disabled, [aria-disabled="true"])`;

// Shared Button also produces icon controls when compact ghost buttons render
// a bare SVG or the primitive's icon wrapper. Match that shape across DSH.
const namedIcon = `:is([aria-label], [aria-labelledby]):has(> svg:only-child, > span${hostClass('icon')}:only-child > svg:only-child)`;
const compactGhostIcon = `${hostClass('button')}${hostClass('ghost')}${hostClass('sm')}${namedIcon}`;
const dockTabIcon = `[data-dockkit-strip] button${namedIcon}`;
const iconButton = `button:is(${hostClass('iconButton')}, ${compactGhostIcon}, ${dockTabIcon}):not(:disabled, [aria-disabled="true"])`;
const guide = '[data-sidebar-right-guide]';
const guideMenu = `${guide} [data-sidebar-right-guide-entry] button[aria-haspopup="menu"]:not(:disabled, [aria-disabled="true"])`;
const guideCard = `${guide} :is([data-sidebar-right-guide-entry], button${hostClass('entry')}[aria-haspopup="menu"]):not(:disabled, [aria-disabled="true"], :has(button[aria-haspopup="menu"]:is(:hover, [aria-expanded="true"])))`;
// The right panel sits outside the desktop bridge's chat and sidebar roots.
const guideTargets = [
  glassTarget({selector: guideCard, pane: 'chat', material: 'regular', hover: true}),
  glassTarget({selector: guideMenu, pane: 'chat', compact: true, hover: true}),
];
const sidebarColumn = '[class$="_frame"] > [class$="_sidebarCol"]';
const sidebarIconButton = `${sidebarColumn} ${iconButton}`;
const otherIconButton = `${iconButton}:not(${sidebarColumn} *)`;
const forgeHeader = 'header[data-window-drag]:has([data-conversation-header-corner]) button[data-forge-header]:not(:disabled, [aria-disabled="true"])';
const headerAction = ':is([data-slot="conversation.session.header.actions"], [data-slot="conversation.session.header.utilities"]) :is(button, [role="button"]):not(:disabled, [aria-disabled="true"])';
const forkAction = `${chat} [data-dfac-fork-row] :is(button.dfac-action, button[data-dfac-usage]):not(:disabled)`;
const previewBadge = `${chat} [class$="_titleGroup"] > [class$="_previewBadge"]`;
const heroRow = `${chat} [class$="_heroWorkspaceRow"]`;
const heroMenu = 'button[aria-haspopup="menu"]:not(:disabled)';
const heroControl = `${heroRow} :is(${heroMenu}, button:is([data-forge-current-branch], [data-forge-base-branch]), [data-forge-worktree] label:not([data-disabled]))`;
const chatControls = `:is(${turnAction}, ${feedbackAction}, ${turnUsage}, ${forkAction}, ${heroControl}, ${forgeHeader}, ${headerAction}, ${otherIconButton})`;
const selectedSession = '[data-slot="sidebar"] [data-row-key^="session:"][aria-selected="true"]';
const sidebarRows = `body [data-slot="sidebar"] ${sidebarListRow}`;
const currentSidebarEntry = `${sidebarEntry}:has(> button[aria-current="page"], :focus-visible)`;
const activeSidebarControl = `${sidebarControls}:is([aria-current="page"], [aria-expanded="true"])`;
const activeSidebarFooter = `${sidebarFooter}:is([aria-current="page"], [aria-expanded="true"])`;
const pluginToolbar = '[data-plugin-bar]:not([data-measuring]) [data-plugin-toolbar]:not([hidden])';
const refreshPlugins = `${pluginToolbar} > button[aria-busy="false"]:not(:disabled)`;
const morePlugins = '[data-plugin-group="extensions"] button[class$="_groupMore"]:not(:disabled, [aria-disabled="true"])';
const addPluginGroup = `${pluginToolbar} > [role="group"][class$="_addGroup"]`;
const addPlugin = `${addPluginGroup}:not(:has(button:disabled))`;
const addPluginFace = `${addPlugin}[data-dsh-native-glass] button:is([class*="_addPrimary"], [class*="_addMore"])`;
const pluginCards = '[data-plugin-panel] :is([data-plugin-package], [data-plugin-item])[class*="_cardLink"]';
const pluginSwitch = `${pluginCards} button[role="switch"]:not(:disabled, [aria-disabled="true"])`;
const addPluginMenu = `body:has(${addPluginGroup} button[aria-expanded="true"]:not(:disabled)) > [data-menu-material][role="menu"][class*="_addMenu"]`;

const sharedTargets = [
  glassTarget({selector: sidebarStart, pane: 'sidebar', compact: true, anchor: true}),
  glassTarget({selector: `${selectedSession}, ${currentSidebarEntry}, ${activeSidebarControl}, ${activeSidebarFooter}`, pane: 'sidebar', compact: true}),
  glassTarget({selector: updateButton, pane: 'sidebar', compact: true}),
  glassTarget({selector: `${sidebarRows}, ${sidebarEntry}, ${sidebarControls}, ${sidebarFooter}, ${sidebarIconButton}`, pane: 'sidebar', compact: true, hover: true}),
  glassTarget({selector: quoteAction, pane: 'chat', material: 'regular', transient: true, nativeOnly: true}),
  // Keep the composer ahead of long history when Desktop reaches its frame limit.
  glassTarget({selector: `${dockCards}, ${sessionPanel}`, pane: 'chat', material: 'regular'}),
  glassTarget({selector: `${historyHeaders}, ${toBottom}`, pane: 'chat', material: 'regular', compact: true}),
  glassTarget({selector: `${previewBadge}, ${ratedTurn}, ${turnUsage}[aria-expanded="true"], ${heroRow} ${heroMenu}[aria-expanded="true"]`, pane: 'chat', compact: true}),
  glassTarget({selector: chatControls, pane: 'chat', compact: true, hover: true}),
  glassTarget({selector: addPlugin, pane: 'chat', scope: 'plugins', material: 'regular',
    tint: '--dsw-alias-button-primary-fill', nativeOnly: true}),
  glassTarget({selector: `${refreshPlugins}, ${morePlugins}`, pane: 'chat', scope: 'plugins',
    material: 'regular', hover: true, nativeOnly: true}),
  glassTarget({selector: addPluginMenu, pane: 'chat', scope: 'plugins', material: 'regular', portal: 'menu',
    tint: '--dsw-menu-surface-fill', nativeOnly: true}),
  glassTarget({selector: `${pluginCards}:not([data-plugin-highlight])`, pane: 'chat', scope: 'plugins',
    material: 'regular', hover: true, nativeOnly: true}),
  glassTarget({selector: `${pluginSwitch}[aria-checked="true"]`, pane: 'chat', scope: 'plugins',
    material: 'regular', tint: '--dsw-alias-brand-primary', nativeOnly: true}),
  glassTarget({selector: `${pluginSwitch}[aria-checked="false"]`, pane: 'chat', scope: 'plugins',
    material: 'regular', nativeOnly: true}),
];

// Match the native tone on the shared desktop wallpaper after the focus handoff.
function chatWallpaperBubbleCss(material: Material) {
  const [highlight, brightness, saturation] = material === 'clear'
    ? ['28%', '1.44', '.90']
    : ['15%', '1.55', '1.04'];
  const fill = `color-mix(in srgb, var(--dsh-glass-fill, var(--dsw-alias-bg-layer-1, Canvas)), var(--dsh-glass-light, white) ${highlight})`;
  const filter = `brightness(${brightness}) saturate(${saturation})`;
  const handoff = material === 'regular' ? `
:where(body[data-ds-dark-theme]) [data-conversation-region="chat"] {
  --dsh-glass-chat-handoff-fill: ${fill};
  --dsh-glass-chat-handoff-filter: ${filter};
  --dsh-glass-chat-handoff-opacity: 46%;
}` : '';
  return `${handoff}
:where(body[data-ds-dark-theme]) [data-conversation-region="chat"][data-dsh-web-chat-wallpaper]:not([data-dsh-native-wallpaper]) [data-message-bubble]:not([data-dsh-native-glass]) {
  --dsh-glass-surface-fill: var(--dsh-glass-chat-handoff-fill, ${fill});
  --dsh-glass-backdrop-tone: var(--dsh-glass-chat-handoff-filter, ${filter});
  --dsh-glass-refraction-finish: blur(0.8px) var(--dsh-glass-backdrop-tone);${material === 'regular' ? `
  --dsh-glass-base-opacity: var(--dsh-glass-chat-handoff-opacity);
  --dsh-glass-edge-strength: .67;
  --dsh-glass-edge-width: .82;` : ''}
}`;
}

export function glassSurfaces(bubbleMaterial: Material) {
  const targets = [
    ...sharedTargets,
    glassTarget({selector: userBubble, pane: 'chat', material: bubbleMaterial}),
  ];
  return {
    nativeTargets: targets.map(({native}) => native),
    webTargets: [...targets, ...guideTargets].flatMap(({web}) => web ? [web] : []),
    css: `@layer dsh-liquid-glass {\n${nativeGlassCss}${sidebarToneCss}${[...targets, ...guideTargets].map(({webCss}) => webCss).join('\n')}\n${chatWallpaperBubbleCss(bubbleMaterial)}\n${surfaceStyles}\n}`,
  };
}

const nativeQuoteAction = `${quoteAction}[data-dsh-native-glass]`;
const nativeQuoteSurface = `${chatTextInteraction}:has(> ${quoteSlot} > button[data-dsh-native-glass])`;

const surfaceStyles = `
/* The 0.3 content factory inserts a wrapper. The desktop bridge clears
   that wrapper, but the main conversation still paints its own opaque base. */
[data-slot="main.conversation"] > [data-phase]:has(${chat}[data-dsh-native-wallpaper="chat"]) {
  background-color: transparent !important;
}
/* Chromium clears native targets before AppKit paints. Keep feedback in the
   control's own layer, including when a menu takes the pointer away. */
${chatControls}:is(:hover, :focus-visible, [aria-expanded="true"], [aria-pressed="true"]) {
  --dsh-control-highlight: 9%;
  box-shadow: inset 0 0 0 1px color-mix(in srgb, currentColor 16%, transparent),
    inset 0 0 0 64px color-mix(in srgb, currentColor var(--dsh-control-highlight), transparent) !important;
}
${chatControls}:is([aria-expanded="true"], [aria-pressed="true"]) {
  --dsh-control-highlight: 16%;
}
${chatControls}:active {
  --dsh-control-highlight: 21%;
}
/* The right pane uses Web glass even on Desktop. Tint the lens centre
   with the icon colour so the hover stays visible on a flat backdrop. */
${guideMenu}:hover, ${guideMenu}[aria-expanded="true"],
[data-sidebar-right-panel] [data-dockkit-strip] ${iconButton}:hover {
  --dsh-glass-fill: currentColor;
  --dsh-glass-opacity: 13%;
}
[data-sidebar-right-panel] [data-dockkit-strip] ${iconButton}:active {
  --dsh-glass-opacity: 21%;
}
${guideMenu}[aria-expanded="true"]:not(:hover), ${guideCard}[aria-expanded="true"]:not(:hover) {
  background-color: var(--dsw-alias-interactive-bg-hover) !important;
}
/* The terminal's full-size launch button sits above the card lens.
   Keep its focus ring and press feedback, and leave the menu independent. */
${guideCard}:hover > button${hostClass('main')}:hover:not(:active, :disabled) {
  background: transparent !important;
}
${guideCard}:hover :is(${hostClass('entryDescription')}, ${hostClass('description')}) {
  color: var(--dsw-alias-label-secondary, currentColor) !important;
}
/* Keep the Regular edge and tint through native frame replacement on resize. */
${historyHeaders} {
  --dsh-history-tint: 4%;
  box-shadow: inset 0 1px 0 rgb(255 255 255 / 22%),
    inset 0 0 0 1px color-mix(in srgb, currentColor 12%, transparent),
    inset 0 0 0 64px color-mix(in srgb, currentColor var(--dsh-history-tint), transparent) !important;
}
${historyHeaders}:is(:hover, :focus-visible):not(:disabled) {
  --dsh-history-tint: 11%;
}
${compactionToggle}:is([aria-busy="true"], :active) {
  --dsh-history-tint: 15%;
}

@supports (backdrop-filter: blur(1px)) {
  ${chat} :has(> ${nativeQuoteSurface}) {
    isolation: isolate;
  }
  ${chat} ${nativeQuoteSurface} {
    z-index: auto;
  }
  ${chat} ${nativeQuoteSurface}::before {
    /* Give Chromium an opaque backdrop behind the glyphs it is blurring.
       Inset the fill so AppKit can still draw the capsule rim. */
    content: '';
    position: absolute;
    inset: 2px;
    z-index: -1;
    border-radius: 999px;
    background: var(--dsw-alias-button-floating-fill, Canvas);
    pointer-events: none;
  }
  ${nativeQuoteAction} {
    /* Preserve the host's order below the sticky composer. */
    position: relative;
    z-index: 6;
    backdrop-filter: blur(7px) !important;
  }
}
${addPlugin} {
  border-radius: var(--dsw-radius-md);
}
${addPluginFace} {
  background: transparent !important;
}
@media (hover: hover) {
  ${addPluginFace}:hover {
    background: color-mix(in srgb, currentColor 9%, transparent) !important;
  }
}
${addPluginFace}:active {
  background: color-mix(in srgb, currentColor 15%, transparent) !important;
}
/* Keep the host's sticky positions, hit targets, scrolling and status colours.
   AppKit is behind Chromium, so the stickies also need to blur DOM text. */
${composer} :is(${goal}, ${queue})::before {
  content: none !important;
}
${historyHeaders}, ${toBottom}, ${dockCards}, ${sessionPanel} {
  --dsh-glass-fill: var(--dsw-alias-bg-layer-1, Canvas);
  --dsh-glass-opacity: 72%;
  --dsh-glass-reflection: 24%;
  --dsh-glass-refraction-finish: blur(8px) !important;
}
${historyHeaders} {
  border-radius: var(--dsw-radius-sm, 8px) !important;
  padding-inline: 6px !important;
  box-sizing: border-box;
}
${thinkingHeader} > [data-disclosure-row], ${compactionToggle}, ${processHeader},
${composer} ${todo} button[aria-expanded] > ${hostClass('progress')} {
  color: var(--dsw-alias-label-primary-dimmed, CanvasText) !important;
}
${historyHeaders}:hover:not(:disabled), ${thinkingHeader}:hover > [data-disclosure-row] {
  color: var(--dsw-alias-label-primary, CanvasText) !important;
}
@media (prefers-reduced-transparency: no-preference) and (prefers-contrast: no-preference) {
  @supports (backdrop-filter: blur(1px)) {
    /* DSH normally fades to a solid background after 36px. Let the native
       dock show through, while still obscuring messages behind the seat. */
    ${chat}[data-content-phase="active"] [data-composer-seat]:has(:is(${todo}, ${goal}, ${queue})[data-dsh-native-glass]) {
      background: linear-gradient(transparent, color-mix(in srgb, var(--dsw-alias-bg-base, Canvas) 48%, transparent) 36px) !important;
      backdrop-filter: blur(14px);
    }
    :is(${thinkingHeader}, ${toBottom})[data-dsh-native-glass] {
      backdrop-filter: blur(8px) !important;
    }
  }
}
[data-dsh-native-wallpaper="sidebar"] ${sidebarStart} {
  /* The wallpaper is in AppKit and unavailable to Chromium's backdrop filter. */
  --dsh-glass-filter: none !important;
}
/* Let the sidebar root own both gutters. The host adds a second inset
   to New Session and the usage badge extends beyond its footer slot. */
[data-slot="sidebar"] ${hostClass('newSessionRow')} {
  margin-inline: 0 !important;
}
/* A rail divider can leave the flex wrapper one pixel narrower than its button. */
[data-slot="sidebar"] ${hostClass('collapsed')} ${sidebarEntry} {
  width: max-content !important;
}
[data-slot="sidebar.footer.action"] .usg_layer:not(.usg_rail):has([data-usage-stats-badge]) {
  margin-inline: 0 !important;
  width: 100% !important;
}
${selectedSession}, ${sidebarRows}, ${sidebarEntry}, ${sidebarTrigger}, ${sidebarSettings} {
  /* The host's transparent inline borders inset a shadow from the glass silhouette. */
  --dsh-glass-edge-shadow: 0 0 0 0.65px;
}
${updateButton} {
  --dsh-glass-fill: var(--dsh-glass-update-fill, #4D96AD);
  --dsh-glass-opacity: 24%;
  --dsh-glass-clear-highlight-mix: 0%;

  position: relative;
  z-index: 2;
}
@media (hover: hover) {
  ${sidebarRows}:where([data-dsh-native-hover="sidebar"] *):hover {
    /* Chromium can keep :hover on a departed row during a scroll gesture. */
    background-color: transparent !important;
  }
  @media (prefers-reduced-transparency: no-preference) and (prefers-contrast: no-preference) {
    @supports ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) {
      ${sidebarStart}:not(:disabled, [aria-disabled="true"], [data-dsh-native-glass]):hover {
        background-color: color-mix(in srgb, var(--dsh-glass-surface-fill) var(--dsh-glass-opacity, var(--dsh-glass-base-opacity)), rgb(255 255 255 / 6%)) !important;
      }
    }
  }
}
`;
