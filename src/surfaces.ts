import {glassSurface, glassTarget, nativeGlassCss, sidebarToneCss} from './glass-surface';
import type {Material} from './preferences';
import {sidebarStart, sidebarEntry, sidebarTrigger, sidebarSettings, sidebarControls, sidebarFooter, sidebarListRow, updateButton} from './sidebar-glass-selectors';

const chat = '[data-conversation-region="chat"]';
// Settled replies omit data-message-bubble. Keep the timestamp and copy action outside the lens.
const bubbleFace = ':is([data-message-bubble], [data-question-reply] > div > div:has(> :is(dl, p)))';
export const userBubble = `${chat} ${bubbleFace}`;
const thinkingHeader = `${chat} [data-variant="think"][data-expanded] > [data-open] > [data-disclosure-header]`;
const composer = `${chat} [data-composer-seat]`;
// Only the InputBar row. Attachments, overlay actions and picker contents
// have independent interaction and recording/error colors belong to their owner.
const composerRow = `${composer} [data-composer-card] > ${hostClass('row')}`;
const composerButton = `${composerRow} button:not(:disabled, [aria-disabled="true"], [aria-busy="true"], [hidden] *, [role="menu"] *, [role="listbox"] *, [role="dialog"] *, [data-state="recording"], [data-state="starting"], [data-state="transcribing"], [data-state$="error"])`;
const composerTool = `${composerButton}:not(${hostClass('primary')})`;
const addTrigger = `${hostClass('add')}[aria-haspopup="listbox"]`;
const composerAdd = `${composerTool}${addTrigger}`;
const otherComposerTool = `${composerTool}:not(:where(${addTrigger}))`;
const composerPrimary = `${composerButton}${hostClass('primary')}`;
// PermissionSelect exposes only the chevron class while its menu is open.
const permissionOpen = `:has(> ${hostClass('chevronOpen')})`;
// The command picker can remain visible with aria-expanded=false.
const commandOpen = ':where([data-composer-card]:has([data-trigger-menu] [id^="dsh-slash-option-command-"]) button[aria-haspopup="listbox"])';
const composerOpen = `${composerTool}:is([aria-expanded="true"], [aria-pressed="true"], ${permissionOpen}, ${commandOpen})`;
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
const quoteBar = `${chat} ${chatTextInteraction} ${quoteSlot} [data-selection-action-bar]`;

// Shared Button also produces icon controls when compact ghost buttons render
// a bare SVG or the primitive's icon wrapper. Match that shape across DSH.
const namedIcon = `:is([aria-label], [aria-labelledby]):has(> svg:only-child, > span${hostClass('icon')}:only-child > svg:only-child)`;
const compactGhostIcon = `${hostClass('button')}${hostClass('ghost')}${hostClass('sm')}${namedIcon}`;
const dockTabIcon = `[data-dockkit-strip] button${namedIcon}`;
const iconButton = `button:is(${hostClass('iconButton')}, ${compactGhostIcon}, ${dockTabIcon}):not(:disabled, [aria-disabled="true"])`;
const guide = '[data-sidebar-right-guide]';
const guideMenu = `${guide} [data-sidebar-right-guide-entry] button[aria-haspopup="menu"]:not(:disabled, [aria-disabled="true"])`;
const guideCard = `${guide} :is([data-sidebar-right-guide-entry], button${hostClass('entry')}[aria-haspopup="menu"]):not(:disabled, [aria-disabled="true"])`;
// The shell picker owns its highlight, but never removes the launch card's lens.
const guideAction = `${guideCard}:not(:has(button[aria-haspopup="menu"]:hover))`;
const startActions = `:is(${sidebarStart}, ${guideAction})`;
const sidebarColumn = '[class$="_frame"] > [class$="_sidebarCol"]';
const sidebarIconButton = `${sidebarColumn} ${iconButton}`;
const otherIconButton = `${iconButton}:not(${sidebarColumn} *, ${composerRow} *)`;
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
const addPluginFace = `${addPlugin} button:is([class*="_addPrimary"], [class*="_addMore"])`;
const pluginCards = '[data-plugin-panel] :is([data-plugin-package], [data-plugin-item])[class*="_cardLink"]';
const pluginSwitch = `${pluginCards} button[role="switch"]:not(:disabled, [aria-disabled="true"])`;
const portalMenu = ':is(body, body > [data-document-portal]) > [data-menu-material]:is([role="menu"]:is([data-anchor-side], [data-submenu-layout="side"]), [data-model-menu]:is([role="menu"], [role="group"])):not([aria-hidden="true"], [data-menu-phase="dismiss"], [data-menu-phase="replace"])';

const triggerMenu = '[data-trigger-menu][data-menu-material]';
const menuSurface = `:is(${portalMenu}, ${triggerMenu})`;

// Selection must be discovered immediately. Its paint is shared with the dock.
const readingCards = `:is(${quoteBar}, ${dockCards}, ${toBottom})`;
const sharedTargets = [
  glassTarget({selector: sidebarStart, pane: 'sidebar', compact: true, anchor: true}),
  glassTarget({selector: `${selectedSession}, ${currentSidebarEntry}, ${activeSidebarControl}, ${activeSidebarFooter}`, pane: 'sidebar', compact: true}),
  glassTarget({selector: updateButton, pane: 'sidebar', compact: true}),
  glassTarget({selector: `${sidebarRows}, ${sidebarEntry}, ${sidebarControls}, ${sidebarFooter}, ${sidebarIconButton}`, pane: 'sidebar', compact: true, hover: true}),
  glassTarget({selector: quoteBar, material: 'regular', transient: true}),
  // Keep the composer ahead of long history when Desktop reaches its frame limit.
  glassTarget({selector: `${dockCards}, ${sessionPanel}`, material: 'regular'}),
  glassTarget({selector: `${thinkingHeader}, ${toBottom}, ${composerOpen}:not(:where(${addTrigger}))`, material: 'regular', lift: 'tool', compact: true}),
  glassTarget({selector: `${previewBadge}, :where(${composerAdd}), ${ratedTurn}, ${turnUsage}[aria-expanded="true"], ${heroRow} ${heroMenu}[aria-expanded="true"]`, compact: true, lift: 'badge'}),
  glassTarget({selector: guideCard, compact: true}),
  glassTarget({selector: guideMenu, compact: true, hover: true}),
  glassTarget({selector: otherComposerTool, lift: 'tool', compact: true, material: 'regular', hover: true}),
  glassTarget({selector: composerPrimary, compact: true, material: 'regular', hover: true,
    tint: '--dsw-alias-button-info-fill'}),
  glassTarget({selector: chatControls, lift: 'control', compact: true, hover: true}),
  glassTarget({selector: addPlugin, scope: 'plugins', material: 'regular',
    tint: '--dsw-alias-button-primary-fill'}),
  glassTarget({selector: `${refreshPlugins}, ${morePlugins}`, scope: 'plugins', lift: 'card',
    material: 'regular', hover: true}),
  glassTarget({selector: menuSurface, scope: 'plugins', material: 'regular', portal: 'menu',
    tint: '--dsw-menu-surface-fill'}),
  glassTarget({selector: `${pluginCards}:not([data-plugin-highlight])`, scope: 'plugins', lift: 'card',
    material: 'regular', hover: true}),
  glassTarget({selector: `${pluginSwitch}[aria-checked="true"]`, scope: 'plugins',
    material: 'regular', tint: '--dsw-alias-brand-primary'}),
  glassTarget({selector: `${pluginSwitch}[aria-checked="false"]`, scope: 'plugins',
    material: 'regular', lift: 'tool'}),
];

// Calibrate dark Web bubbles when Chromium owns the background.
function chatWallpaperBubbleCss(material: Material) {
  const [highlight, brightness, saturation] = material === 'clear'
    ? ['28%', '1.44', '.90']
    : ['15%', '1.55', '1.04'];
  const fill = `color-mix(in srgb, var(--dsh-glass-fill, var(--dsw-alias-bg-layer-1, Canvas)), var(--dsh-glass-light, white) ${highlight})`;
  const filter = `brightness(${brightness}) saturate(${saturation})`;
  return `
:where(body[data-ds-dark-theme]) ${chat}:not([data-dsh-native-wallpaper]) ${bubbleFace}:not([data-dsh-native-glass]) {
  --dsh-glass-surface-fill: ${fill};
  --dsh-glass-backdrop-tone: ${filter};
  --dsh-glass-refraction-finish: blur(0.8px) var(--dsh-glass-backdrop-tone);${material === 'regular' ? `
  --dsh-glass-base-opacity: 46%;
  --dsh-glass-edge-strength: .67;
  --dsh-glass-edge-width: .82;` : ''}
}`;
}

export function glassSurfaces(bubbleMaterial: Material) {
  const targets = [
    ...sharedTargets,
    glassTarget({selector: userBubble, material: bubbleMaterial}),
  ];
  return {
    nativeTargets: targets.map(({native}) => native),
    webTargets: targets.map(({web}) => web),
    css: `@layer dsh-liquid-glass {\n${nativeGlassCss}${sidebarToneCss}${targets.map(({webCss}) => webCss).join('\n')}\n${chatWallpaperBubbleCss(bubbleMaterial)}\n${surfaceStyles}\n}`,
  };
}

const readingGlass = `:is(${readingCards}, ${thinkingHeader}, ${sessionPanel})`;

// Companion controls are composed by the native segmented control and menu
// adapters. Preserve their DOM hit targets and selection ink on handoff.
const webTab = '[data-plugin-panel] [data-plugin-bar]:not([data-measuring]) [data-plugin-header-part="tabs"] > [role="tablist"]:not([data-dsh-native-segments]) > span[aria-hidden="true"]';
const webMenuRow = `${menuSurface} button:not([data-dsh-native-glass], :disabled, [aria-disabled="true"]):is(
  [role="menuitem"]:is(:hover, :focus-visible, ${hostClass('selectedFill')}),
  [data-trigger-menu] [role="option"][aria-selected="true"],
  [data-model-menu][role="group"] [role="menuitemradio"][data-highlighted],
  [data-model-menu][role="menu"] [role="menuitemradio"]:is(:hover, :focus-visible)
)`;
const highlightedControls = `:is(${chatControls}, ${otherComposerTool})`;
const surfaceStyles = `
${glassSurface(webTab, 'chat', 'clear', true)}
${glassSurface(webMenuRow, 'chat', 'clear', true)}
${webMenuRow} {
  --dsh-glass-fill: var(--dsw-alias-interactive-bg-hover);
  --dsh-glass-opacity: 80%;
}
${webMenuRow}${hostClass('danger')} {
  --dsh-glass-fill: var(--dsw-alias-interactive-bg-hover-danger);
}

/* Mix the theme's actual fill, including custom wallpaper palettes. */
body[data-ds-dark-theme] {
  --dsh-glass-control-lift: 76%;
  --dsh-glass-badge-lift: 54%;
  --dsh-glass-card-lift: 26%;
  --dsh-glass-tool-lift: 22%;
}

/* Keep the semantic tint when the platform cannot draw a native track. */
${pluginSwitch}[aria-checked="true"], ${addPlugin} {
  --dsh-glass-fill: var(--dsw-alias-brand-primary);
  --dsh-glass-opacity: 80%;
}
:where(body[data-ds-dark-theme]) ${addPlugin}:not([data-dsh-native-glass]) {
  --dsh-glass-opacity: 98%;
}
${menuSurface}:not([data-dsh-native-glass]) {
  --dsh-glass-fill: var(--dsw-menu-surface-fill, var(--dsw-alias-bg-layer-1));
  --dsh-glass-opacity: 92%;
}

${triggerMenu} > :first-child[aria-hidden="true"] {
  --dsh-glass-filter: var(--dsh-reading-filter, blur(10px));
}
${triggerMenu} button[role="option"] {
  /* A row must not inherit the full menu displacement map. */
  --dsh-glass-filter: blur(6px);
}

/* The 0.3 content factory inserts a wrapper. The desktop bridge clears
   that wrapper, but the main conversation still paints its own opaque base. */
[data-slot="main.conversation"] > [data-phase]:has(${chat}[data-dsh-native-wallpaper="chat"]) {
  background-color: transparent !important;
}
/* Chromium clears native targets before AppKit paints. Keep feedback in the
   control's own layer, including when a menu takes the pointer away. */
${composerOpen}:not(:disabled),
${highlightedControls}:is(:hover, :focus-visible, [aria-expanded="true"], [aria-pressed="true"]) {
  --dsh-control-highlight: 9%;
  box-shadow: inset 0 0 0 1px color-mix(in srgb, currentColor 16%, transparent),
    inset 0 0 0 64px color-mix(in srgb, currentColor var(--dsh-control-highlight), transparent) !important;
}
${composerOpen}:not(:disabled), ${highlightedControls}:is([aria-expanded="true"], [aria-pressed="true"]) {
  --dsh-control-highlight: 16%;
}
${highlightedControls}:active {
  --dsh-control-highlight: 21%;
}
${composerPrimary}:hover {
  --dsh-glass-fill: var(--dsw-alias-button-info-hover, var(--dsw-alias-button-info-fill));
  --dsh-glass-opacity: 84%;
  --dsh-glass-fallback: var(--dsw-alias-button-info-fill);
}
/* Tint the Web fallback so compact controls stay visible on a flat backdrop. */
${guideMenu}:hover, ${guideMenu}[aria-expanded="true"],
[data-sidebar-right-panel] [data-dockkit-strip] ${iconButton}:hover {
  --dsh-glass-fill: currentColor;
  --dsh-glass-opacity: 13%;
}
[data-sidebar-right-panel] [data-dockkit-strip] ${iconButton}:active {
  --dsh-glass-opacity: 21%;
}
${guideMenu}[aria-expanded="true"]:not(:hover) {
  background-color: var(--dsw-alias-interactive-bg-hover) !important;
}
/* The terminal's full-size launch button sits above the card lens.
   Keep its focus ring and press feedback, and leave the menu independent. */
${guideCard} > button${hostClass('main')}:not(:active, :disabled) {
  background: transparent !important;
}
${guideCard} :is(${hostClass('entryDescription')}, ${hostClass('description')}) {
  color: var(--dsw-alias-label-secondary, currentColor) !important;
}
/* Protect small text over bright art without adding a backdrop filter or
   an opaque parent fill that would block the nested shell picker. */
:where(body[data-ds-dark-theme] [data-dsh-native-wallpaper="cover"]) ${guideCard}[data-dsh-native-glass] {
  --dsh-start-shade: inset 0 0 0 60px rgb(16 12 28 / 30%);
  box-shadow: var(--dsh-start-shade) !important;
}
/* Keep the Regular edge and tint through native frame replacement on resize. */
${thinkingHeader} {
  --dsh-thinking-tint: 4%;
  box-shadow: inset 0 1px 0 rgb(255 255 255 / 22%),
    inset 0 0 0 1px color-mix(in srgb, currentColor 12%, transparent),
    inset 0 0 0 64px color-mix(in srgb, currentColor var(--dsh-thinking-tint), transparent) !important;
}
${thinkingHeader}:is(:hover, :focus-visible):not(:disabled) {
  --dsh-thinking-tint: 11%;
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
${readingGlass} {
  --dsh-glass-fill: var(--dsw-alias-bg-layer-1, Canvas);
  --dsh-glass-opacity: 72%;
  --dsh-glass-surface-fill: var(--dsh-glass-fill);
  --dsh-glass-reflection: 24%;
  /* Diffuse before displacement. Blurring a clipped SVG output leaves
     partly transparent edges that reveal the original sharp glyphs. */
  --dsh-glass-filter: var(--dsh-reading-filter, blur(8px)) !important;
}
${thinkingHeader} {
  border-radius: var(--dsw-radius-sm, 8px) !important;
  padding-inline: 6px !important;
  box-sizing: border-box;
}
${thinkingHeader} > [data-disclosure-row],
${composer} ${todo} button[aria-expanded] > ${hostClass('progress')} {
  color: var(--dsw-alias-label-primary-dimmed, CanvasText) !important;
}
${thinkingHeader}:hover:not(:disabled), ${thinkingHeader}:hover > [data-disclosure-row] {
  color: var(--dsw-alias-label-primary, CanvasText) !important;
}
@media (prefers-reduced-transparency: no-preference) and (prefers-contrast: no-preference) {
  @supports (backdrop-filter: blur(1px)) {
    /* The seat must not become a backdrop root. Keep the same fade when
       AppKit hands off so each lens can sample the scrolling DOM directly. */
    ${chat}[data-content-phase="active"] [data-composer-seat]:has(:is(${todo}, ${goal}, ${queue})) {
      background: linear-gradient(transparent, var(--dsw-alias-bg-base, Canvas) 72px) !important;
    }
    /* AppKit sees the wallpaper only. Keep the Regular displacement and
       diffusion above DOM text in both modes, including the first paint
       before the size-specific SVG filter is ready. */
    ${readingGlass} {
      backdrop-filter: var(--dsh-glass-filter, blur(8px)) !important;
    }
    ${readingGlass}[data-dsh-native-glass] {
      background-color: color-mix(in srgb, var(--dsh-glass-fill) var(--dsh-glass-opacity), transparent) !important;
    }
    ${readingCards} {
      --dsh-glass-fill: color-mix(in srgb, var(--dsw-alias-bg-layer-1, Canvas) 88%, var(--dsw-alias-label-primary, CanvasText));
      --dsh-glass-opacity: 64%;
    }
    ${readingCards}[data-dsh-native-glass] {
      box-shadow: inset 0 1px 0 rgb(255 255 255 / 24%),
        inset 0 0 0 1px color-mix(in srgb, currentColor 12%, transparent) !important;
    }
  }
}
/* The host fades the fill over 200ms. Swap it in the same paint as the
   lens so switching renderers cannot expose an empty or double-tinted button. */
${sidebarStart}, ${guideCard} {
  transition-property: none !important;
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
@media (prefers-reduced-transparency: no-preference) and (prefers-contrast: no-preference) {
  /* Keep the fill inside the circle and below the glyph on both renderers. */
  ${composerAdd} {
    --dsh-add-light: 12%;
    --dsh-glass-edge-shadow: inset 0 0 0 64px rgb(255 255 255 / var(--dsh-add-light)), inset 0 0 0 1px;
  }
  ${composerAdd}[data-dsh-native-glass] {
    box-shadow: var(--dsh-glass-edge-shadow) color-mix(in srgb, currentColor 14%, transparent) !important;
  }
  ${composerAdd}:is(:hover, :focus-visible) { --dsh-add-light: 20%; }
  ${composerAdd}:is([aria-expanded="true"], ${commandOpen}, :active) { --dsh-add-light: 24%; }
}
@media (hover: hover) {
  @media (prefers-reduced-transparency: no-preference) and (prefers-contrast: no-preference) {
    @supports ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) {
      /* AppKit owns the permanent lens. Overlay a highlight without replacing it. */
      ${startActions}[data-dsh-native-glass]:not(:disabled, [aria-disabled="true"]):is(:hover, :focus-visible, [aria-expanded="true"]) {
        box-shadow: inset 0 0 0 64px rgb(255 255 255 / 6%), var(--dsh-start-shade, 0 0 transparent) !important;
      }
      ${startActions}:not(:disabled, [aria-disabled="true"], [data-dsh-native-glass]):is(:hover, :focus-visible, [aria-expanded="true"]) {
        background-color: color-mix(in srgb, var(--dsh-glass-surface-fill) var(--dsh-glass-opacity, var(--dsh-glass-base-opacity)), rgb(255 255 255 / 6%)) !important;
      }
    }
  }
}
`;
