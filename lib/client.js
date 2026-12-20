window.__ModuleLoader__.load({
	id: "@local/dsh-liquid-glass",
	factory: (require) => {
		var module = { exports: {} };
		var exports = module.exports;
		Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
		// \0rolldown/runtime.js
		var __create = Object.create;
		var __defProp = Object.defineProperty;
		var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
		var __getOwnPropNames = Object.getOwnPropertyNames;
		var __getProtoOf = Object.getPrototypeOf;
		var __hasOwnProp = Object.prototype.hasOwnProperty;
		var __copyProps = (to, from, except, desc) => {
			if (from && typeof from === "object" || typeof from === "function") for (var keys = __getOwnPropNames(from), i = 0, n = keys.length, key; i < n; i++) {
				key = keys[i];
				if (!__hasOwnProp.call(to, key) && key !== except) __defProp(to, key, {
					get: ((k) => from[k]).bind(null, key),
					enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable
				});
			}
			return to;
		};
		var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(isNodeMode || !mod || !mod.__esModule || !__hasOwnProp.call(mod, "default") ? __defProp(target, "default", {
			value: mod,
			enumerable: true
		}) : target, mod));
		let _deepseek_ai_dsh_client_ui_primitives = require("@deepseek-ai/dsh-client-ui-primitives");
		let react = require("react");
		react = __toESM(react, 1);
		// src/glass-optics.ts
		function lensProfile(shortSide, radius, material) {
			const clear = material === "clear";
			return {
				peak: clear ? Math.min(49, .52 * shortSide + .4) : Math.min(34.6, .307 * shortSide + .2) + 7.3 * Math.min(1, Math.max(0, (shortSide - 69) / 55)),
				bevel: clear ? Math.min(19.7, Math.max(1, .366 * shortSide - .45)) : Math.min(20, .247 * shortSide + .78),
				normalRadius: Math.min(shortSide / 2, radius * 1.52),
				radial: !clear && shortSide > 64,
				falloff: clear ? 1.9 : 2.15
			};
		}
		const reflection = [
			1,
			.53,
			.18,
			.13,
			.099,
			.079,
			.063,
			.051,
			.041,
			.033,
			.025,
			.02,
			.015,
			.01,
			.005,
			0
		];
		function reflectionAt(depth) {
			const index = Math.max(0, depth * 2 - .5);
			if (index >= reflection.length - 1) return 0;
			const lower = Math.floor(index);
			return reflection[lower] + (reflection[lower + 1] - reflection[lower]) * (index - lower);
		}
		function createDisplacementMap(width, height, radius, material) {
			const shortSide = Math.min(width, height);
			const { peak, bevel, normalRadius, radial, falloff } = lensProfile(shortSide, radius, material);
			const clear = material === "clear";
			const strength = clear ? 1.08 : 1 + Math.min(.25, Math.max(0, (175 - shortSide) / 475));
			const density = Math.min(2, Math.sqrt(384e3 / (width * height)), 2048 / width, 1536 / height);
			const cols = Math.max(1, Math.round(width * density));
			const rows = Math.max(1, Math.round(height * density));
			const canvas = new OffscreenCanvas(cols, rows);
			const context = canvas.getContext("2d", { willReadFrequently: true });
			const output = document.createElement("canvas");
			const encoder = output.getContext("bitmaprenderer");
			if (!context || !encoder) return;
			const image = context.createImageData(cols, rows);
			const pixels = new Uint32Array(image.data.buffer);
			const highlights = context.createImageData(cols, rows);
			const specular = new Uint32Array(highlights.data.buffer);
			const span = Math.max(normalRadius, bevel, 8);
			const cornerCols = Math.min(Math.ceil(cols / 2), Math.ceil(span * cols / width) + 1);
			const halfRows = Math.ceil(rows / 2);
			const endY = radial ? halfRows : Math.min(halfRows, Math.ceil(span * rows / height) + 1);
			for (let row = 0; row < endY; row++) {
				const y = (row + .5) * height / rows;
				const top = row * cols;
				const bottom = (rows - 1 - row) * cols;
				const endX = radial && y < bevel ? Math.ceil(cols / 2) : cornerCols;
				for (let col = 0; col < endX; col++) {
					const x = (col + .5) * width / cols;
					const qx = Math.max(radius - x, 0);
					const qy = Math.max(radius - y, 0);
					const depth = qx && qy ? radius - Math.sqrt(qx * qx + qy * qy) : Math.min(x, y);
					const nx = Math.max(normalRadius - x, 0);
					const ny = Math.max(normalRadius - y, 0);
					const length = Math.sqrt(nx * nx + ny * ny);
					const ux = length ? nx / length : Number(x < y);
					const uy = length ? ny / length : Number(x >= y);
					const rx = radial ? ux + .8 * (1 - 2 * x / width) : ux;
					const ry = radial ? uy + .8 * (1 - 2 * y / height) : uy;
					const unit = radial ? 1 / Math.sqrt(rx * rx + ry * ry) : 1;
					const corner = radius > 0 ? Math.max(0, Math.min(1, (1.34 - Math.max(x, y) / radius) / .54)) : 0;
					const turn = Math.max(0, depth - 1.5);
					const offset = Math.min(.14 * Math.max(0, depth), .21 * turn * turn / Math.max(radius, .5 * bevel));
					const t = Math.max(0, (depth - corner * offset) / bevel);
					const crest = clear ? (.99 + .09 * Math.max(0, 1 - Math.max(0, depth) / 1.45)) / strength : 1;
					const bend = t < 1 ? 127.5 * crest * (1 - t) ** 1.62 / (1 + falloff * t) : 0;
					const gray = Math.round(127.5 + rx * unit * bend);
					const alpha = Math.min(250, 128 + 2 * Math.round(ry * unit * bend / 2));
					const right = cols - 1 - col;
					const leftValue = gray * 65793;
					const rightValue = (255 - gray) * 65793;
					pixels[top + col] = leftValue | alpha << 24;
					pixels[top + right] = rightValue | alpha << 24;
					pixels[bottom + col] = leftValue | 256 - alpha << 24;
					pixels[bottom + right] = rightValue | 256 - alpha << 24;
					const light = 4278190080 | Math.round(255 * reflectionAt(depth) * uy ** 4) * 65793;
					specular[top + col] = specular[top + right] = light;
					specular[bottom + col] = specular[bottom + right] = light;
				}
				if (2 * endX < cols) {
					pixels.fill(pixels[top + endX - 1], top + endX, top + cols - endX);
					pixels.fill(pixels[bottom + endX - 1], bottom + endX, bottom + cols - endX);
					specular.fill(specular[top + endX - 1], top + endX, top + cols - endX);
					specular.fill(specular[bottom + endX - 1], bottom + endX, bottom + cols - endX);
				}
			}
			for (let row = endY; row < rows - endY; row++) pixels.copyWithin(row * cols, (endY - 1) * cols, endY * cols);
			if (2 * endY < rows) specular.fill(4278190080, endY * cols, (rows - endY) * cols);
			context.putImageData(image, 0, 0);
			output.width = cols;
			output.height = rows;
			encoder.transferFromImageBitmap(canvas.transferToImageBitmap());
			const map = output.toDataURL();
			context.putImageData(highlights, 0, 0);
			const strip = new OffscreenCanvas(Math.ceil(cols / 6), rows);
			const buffer = strip.getContext("2d", { willReadFrequently: true });
			if (!buffer) return;
			buffer.drawImage(canvas, 0, 0, strip.width, strip.height);
			output.width = strip.width;
			encoder.transferFromImageBitmap(strip.transferToImageBitmap());
			return {
				map,
				reflection: output.toDataURL(),
				scale: 2 * peak * strength
			};
		}
		// src/glass-refraction.tsx
		const lensAttributes = {
			sidebar: "data-dsh-sidebar-lens",
			chat: "data-dsh-bubble-lens"
		};
		const luma = [
			.2126,
			.7152,
			.0722
		];
		function colorMatrix(gain, luminance, offset, compression = 0) {
			return [...luma.map((_, channel) => [
				...luma.map((weight, i) => luminance * weight + (i === channel ? gain : 0)),
				0,
				offset
			]), [
				...luma.map((weight) => -compression * weight),
				1,
				0
			]].flat().join(" ");
		}
		const clearTone = colorMatrix(1.059, -.107, .126);
		const LensFilter = react.default.memo(function LensFilter({ lens, dark }) {
			const { id, width, height, map, scale, material } = lens;
			const clear = material === "clear";
			const shortSide = Math.min(width, height);
			const thickness = Math.min(1, Math.max(0, (shortSide - 64) / 40));
			const blur = clear ? .45 : .55 + Math.min(6, Math.max(0, shortSide - 64) * .048);
			const lightRegularTone = colorMatrix(1.17, -.593 + .024 * thickness, .412);
			const frostOpacity = `1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 ${(dark ? .81 : .905) - .12 * thickness} 0`;
			const compression = .44 + .15 * thickness;
			const exposure = !clear && dark ? .96 : 1;
			const paper = (.128 + .125 / (compression + .005)) * 255 * exposure;
			const scatter = .08 * Math.min(1, Math.max(0, (shortSide - 104) / 96));
			const glintGain = clear ? .41 : dark ? -.09 - .035 * thickness - scatter : -.027;
			const glintOffset = clear ? .328 : dark ? .198 - .022 * thickness + scatter : .15;
			return /* @__PURE__ */ react.default.createElement("filter", {
				id,
				x: "0",
				y: "0",
				width,
				height,
				filterUnits: "userSpaceOnUse",
				colorInterpolationFilters: "sRGB"
			}, /* @__PURE__ */ react.default.createElement("feImage", {
				href: map,
				preserveAspectRatio: "none",
				x: "0",
				y: "0",
				width,
				height,
				result: "encoded"
			}), /* @__PURE__ */ react.default.createElement("feColorMatrix", {
				in: "encoded",
				type: "matrix",
				result: "lens",
				values: `1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 1 ${-.5 / 255}`
			}), /* @__PURE__ */ react.default.createElement("feGaussianBlur", {
				in: "SourceGraphic",
				stdDeviation: blur,
				edgeMode: "duplicate",
				result: "detail"
			}), clear || !dark ? /* @__PURE__ */ react.default.createElement("feColorMatrix", {
				in: "detail",
				type: "matrix",
				values: clear ? clearTone : lightRegularTone,
				result: "tinted"
			}) : /* @__PURE__ */ react.default.createElement(react.default.Fragment, null, /* @__PURE__ */ react.default.createElement("feColorMatrix", {
				in: "detail",
				type: "matrix",
				values: colorMatrix(1.38 * exposure, (-.549 - .008 * thickness) * exposure, (.134 - .004 * thickness) * exposure, compression),
				result: "shade"
			}), /* @__PURE__ */ react.default.createElement("feFlood", {
				floodColor: `rgb(${paper} ${paper} ${paper})`,
				result: "paper"
			}), /* @__PURE__ */ react.default.createElement("feComposite", {
				in: "shade",
				in2: "paper",
				operator: "over",
				result: "tinted"
			})), /* @__PURE__ */ react.default.createElement("feDisplacementMap", {
				in: "tinted",
				in2: "lens",
				scale,
				xChannelSelector: "R",
				yChannelSelector: "A",
				result: "bent"
			}), !clear && /* @__PURE__ */ react.default.createElement(react.default.Fragment, null, /* @__PURE__ */ react.default.createElement("feGaussianBlur", {
				in: "tinted",
				stdDeviation: dark ? 11.65 : 12.4,
				edgeMode: "duplicate",
				result: "diffuse"
			}), /* @__PURE__ */ react.default.createElement("feColorMatrix", {
				in: "diffuse",
				type: "matrix",
				values: frostOpacity,
				result: "wash"
			}), /* @__PURE__ */ react.default.createElement("feBlend", {
				in: "wash",
				in2: "bent",
				mode: dark ? "darken" : "lighten",
				result: "frost"
			})), clear && /* @__PURE__ */ react.default.createElement("feGaussianBlur", {
				in: "bent",
				stdDeviation: ".23",
				edgeMode: "duplicate",
				result: "smoothed"
			}), /* @__PURE__ */ react.default.createElement("feImage", {
				href: lens.reflection,
				preserveAspectRatio: "none",
				x: "0",
				y: "0",
				width,
				height,
				result: "glint"
			}), /* @__PURE__ */ react.default.createElement("feComposite", {
				in: clear ? "smoothed" : "frost",
				in2: "glint",
				operator: "arithmetic",
				k1: glintGain / exposure,
				k2: 1 / exposure,
				k3: glintOffset
			}));
		});
		function RefractionFilters({ lenses, dark }) {
			if (!lenses.length) return null;
			return /* @__PURE__ */ react.default.createElement("svg", {
				"data-dsh-refraction": "",
				"aria-hidden": "true",
				width: "0",
				height: "0",
				style: { position: "absolute" }
			}, /* @__PURE__ */ react.default.createElement("defs", null, lenses.map((lens) => /* @__PURE__ */ react.default.createElement(LensFilter, {
				key: lens.id,
				lens,
				dark
			})), /* @__PURE__ */ react.default.createElement("filter", {
				id: "dsh-reading-backdrop",
				colorInterpolationFilters: "sRGB"
			}, /* @__PURE__ */ react.default.createElement("feFlood", {
				floodColor: "var(--dsw-alias-bg-layer-1, Canvas)",
				floodOpacity: "0.94",
				result: "paper"
			}), /* @__PURE__ */ react.default.createElement("feComposite", {
				in: "SourceGraphic",
				in2: "paper",
				operator: "over"
			}))));
		}
		// src/history-visibility.ts
		const rowSelector = "[data-conversation-region=\"chat\"] [data-chat-turn][data-chat-node-key]:not([hidden], [data-turn-process-member], [data-chat-motion])";
		function trackHistoryVisibility() {
			const tracked = /* @__PURE__ */ new Set();
			const managed = /* @__PURE__ */ new Map();
			function release(row) {
				const size = managed.get(row);
				if (!size) return;
				managed.delete(row);
				if (row.style.containIntrinsicBlockSize === size) row.style.removeProperty("contain-intrinsic-block-size");
				if (row.style.contentVisibility === "auto") row.style.removeProperty("content-visibility");
			}
			const observer = new IntersectionObserver((entries) => {
				for (const entry of entries) {
					const row = entry.target;
					if (!tracked.has(row)) continue;
					const height = entry.boundingClientRect.height;
					if (entry.isIntersecting || !height) release(row);
					else if (!row.style.contentVisibility && !row.style.containIntrinsicBlockSize) {
						row.style.containIntrinsicBlockSize = `auto ${height}px`;
						row.style.contentVisibility = "auto";
						managed.set(row, row.style.containIntrinsicBlockSize);
					}
				}
			}, {
				rootMargin: "800px 0px",
				scrollMargin: "800px 0px"
			});
			return {
				sync() {
					const rows = new Set(document.querySelectorAll(rowSelector));
					for (const row of tracked) {
						if (rows.has(row)) continue;
						observer.unobserve(row);
						tracked.delete(row);
						release(row);
					}
					for (const row of rows) {
						if (tracked.has(row)) continue;
						tracked.add(row);
						observer.observe(row);
					}
				},
				dispose() {
					observer.disconnect();
					tracked.clear();
					for (const row of managed.keys()) release(row);
				}
			};
		}
		// src/web-refraction.tsx
		const targetContext = "[data-slot=\"sidebar\"], [data-conversation-region=\"chat\"], header[data-window-drag], [data-sidebar-right-guide]";
		const targetStructure = "[data-trigger-menu], [data-chat-node-key], [data-slot=\"sidebar\"], [data-conversation-region], header[data-window-drag], [data-conversation-header-corner], [class*=\"_newSessionLabel\"], [data-sidebar-right-guide]";
		const contextAttributes = [
			"data-slot",
			"data-conversation-region",
			"data-window-drag",
			"data-conversation-header-corner",
			"data-sidebar-right-guide",
			"data-sidebar-right-guide-entry"
		];
		const targetAttributes = [
			...contextAttributes,
			"data-animating",
			"data-dragging",
			"class",
			"role",
			"disabled",
			"href",
			"aria-current",
			"aria-expanded",
			"aria-selected",
			"aria-label",
			"aria-disabled",
			"aria-haspopup",
			"aria-pressed",
			"data-row-key",
			"data-message-bubble",
			"data-question-reply",
			"data-variant",
			"data-expanded",
			"data-open",
			"data-disclosure-header",
			"hidden",
			"data-chat-motion",
			"data-chat-node-key",
			"data-turn-process-member",
			"data-composer-seat",
			"data-composer-card",
			"data-state",
			"aria-busy",
			"data-testid",
			"data-goal-bar",
			"data-queue-dock",
			"data-session-panel",
			"data-session-panel-motion",
			"aria-checked",
			"data-highlighted",
			"data-menu-material",
			"data-model-menu",
			"data-menu-phase",
			"data-anchor-side",
			"data-submenu-layout",
			"aria-hidden",
			"data-turn-tail",
			"data-clock",
			"data-active",
			"data-unavailable",
			"data-forge-header",
			"data-sidebar-right-expand",
			"data-disabled",
			"data-forge-current-branch",
			"data-forge-base-branch",
			"data-forge-worktree",
			"data-sidebar-workspace-header"
		];
		const opticalMedia = "(prefers-reduced-transparency: no-preference) and (prefers-contrast: no-preference)";
		function WebRefraction({ targets }) {
			const [allowed, setAllowed] = (0, react.useState)(() => matchMedia(opticalMedia).matches);
			(0, react.useEffect)(() => {
				const query = matchMedia(opticalMedia);
				const sync = () => setAllowed(query.matches);
				query.addEventListener("change", sync);
				sync();
				return () => query.removeEventListener("change", sync);
			}, []);
			return allowed ? /* @__PURE__ */ react.default.createElement(VisibleLenses, { targets }) : null;
		}
		function VisibleLenses({ targets }) {
			const prefix = `dsh-web-lens-${(0, react.useId)().replace(/[^a-zA-Z0-9_-]/g, "")}`;
			const [dark, setDark] = (0, react.useState)(() => document.body.hasAttribute("data-ds-dark-theme"));
			const [lenses, setLenses] = (0, react.useState)([]);
			(0, react.useEffect)(() => {
				if (!CSS.supports("backdrop-filter", "url(#dsh-lens)") || typeof OffscreenCanvas !== "function" || !/Chrom(?:e|ium)\//.test(navigator.userAgent)) return;
				setDark(document.body.hasAttribute("data-ds-dark-theme"));
				const history = trackHistoryVisibility();
				const fixed = targets.filter((target) => !target.hover);
				const hover = matchMedia("(hover: hover)").matches ? targets.filter((target) => target.hover) : [];
				const fixedSelector = fixed.map((target) => target.selector).join(", ");
				const observed = /* @__PURE__ */ new Map();
				const visible = /* @__PURE__ */ new Set();
				const hovered = /* @__PURE__ */ new Map();
				const dirty = /* @__PURE__ */ new Set();
				const assignments = /* @__PURE__ */ new Map();
				const maps = /* @__PURE__ */ new Map();
				const moving = /* @__PURE__ */ new Map();
				let motionId = 0;
				let active = /* @__PURE__ */ new Set();
				let pointer = Array.from(document.querySelectorAll(":hover")).at(-1) ?? null;
				let frame = 0;
				let rescan = true;
				function schedule() {
					if (!frame) frame = requestAnimationFrame(refresh);
				}
				const resize = new ResizeObserver((entries) => {
					for (const { target, borderBoxSize } of entries) {
						const size = borderBoxSize[0];
						const lens = assignments.get(target);
						if (size && lens && Math.round(size.inlineSize) === lens.width && Math.round(size.blockSize) === lens.height) continue;
						dirty.add(target);
					}
					if (dirty.size) schedule();
				});
				const intersections = new IntersectionObserver((entries) => {
					for (const { target, isIntersecting } of entries) {
						if (!observed.has(target)) continue;
						if (isIntersecting) visible.add(target);
						else visible.delete(target);
						track(target);
					}
					schedule();
				}, {
					rootMargin: "240px 0px",
					scrollMargin: "240px 0px"
				});
				function track(element) {
					dirty.add(element);
					if (visible.has(element) || hovered.has(element)) resize.observe(element, { box: "border-box" });
					else resize.unobserve(element);
				}
				function syncFixed() {
					const next = /* @__PURE__ */ new Map();
					for (const element of document.querySelectorAll(fixedSelector)) {
						const target = fixed.find((rule) => element.matches(rule.selector));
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
						if (!observed.has(element)) intersections.observe(element);
						if (observed.get(element) !== target) {
							observed.set(element, target);
							if (visible.has(element)) dirty.add(element);
						}
					}
				}
				function syncHover() {
					const previous = new Map(hovered);
					hovered.clear();
					for (let element = pointer?.isConnected ? pointer : null; element && hover.length; element = element.parentElement) {
						const target = hover.find((rule) => element.matches(rule.selector));
						if (target) hovered.set(element, target);
					}
					for (const [element, target] of previous) if (hovered.get(element) !== target) track(element);
					for (const [element, target] of hovered) if (previous.get(element) !== target) track(element);
				}
				function release(element) {
					if (!assignments.has(element)) return;
					element.removeAttribute(lensAttributes.sidebar);
					element.removeAttribute(lensAttributes.chat);
					if (element instanceof HTMLElement) element.style.removeProperty("--dsh-glass-lens");
					moving.delete(element);
					assignments.delete(element);
				}
				function assign(element, attribute, lens) {
					assignments.set(element, lens);
					if (element.getAttribute(attribute) === lens.id) return;
					const other = attribute === lensAttributes.chat ? lensAttributes.sidebar : lensAttributes.chat;
					element.removeAttribute(other);
					element.setAttribute(attribute, lens.id);
					if (element instanceof HTMLElement) element.style.setProperty("--dsh-glass-lens", `url(#${lens.id})`);
				}
				function refresh() {
					frame = 0;
					if (rescan) {
						rescan = false;
						history.sync();
						syncFixed();
					}
					syncHover();
					for (const element of dirty) {
						const target = (visible.has(element) ? observed.get(element) : void 0) ?? hovered.get(element);
						if (!target || !element.isConnected) {
							release(element);
							continue;
						}
						const { pane, material } = target;
						const attribute = lensAttributes[pane];
						const bounds = element.getBoundingClientRect();
						const width = Math.round(bounds.width);
						const height = Math.round(bounds.height);
						if (!width || !height) {
							release(element);
							continue;
						}
						const previous = assignments.get(element);
						if (previous?.material === material && element.closest("[class$=\"_frame\"]:is([data-animating], [data-dragging])")) {
							if (previous.width === width && previous.height === height) continue;
							const id = moving.get(element) ?? `${prefix}-${material}-motion-${++motionId}`;
							moving.set(element, id);
							assign(element, attribute, {
								...previous,
								id,
								width,
								height
							});
							continue;
						}
						moving.delete(element);
						const corner = getComputedStyle(element).borderTopLeftRadius;
						const parsedRadius = parseFloat(corner) || 0;
						const radius = Math.round(Math.min(corner.endsWith("%") ? parsedRadius * Math.min(width, height) / 100 : parsedRadius, width / 2, height / 2));
						const id = `${prefix}-${material}-${width}-${height}-${radius}`;
						let lens = maps.get(id);
						if (!lens) {
							const map = createDisplacementMap(width, height, radius, material);
							if (!map) {
								release(element);
								continue;
							}
							lens = {
								id,
								...map,
								width,
								height,
								material
							};
							maps.set(id, lens);
						}
						assign(element, attribute, lens);
					}
					dirty.clear();
					const next = new Set(assignments.values());
					for (const [id, lens] of maps) {
						if (maps.size <= next.size + 24) break;
						if (!next.has(lens)) maps.delete(id);
					}
					if (next.size !== active.size || [...next].some((lens) => !active.has(lens))) {
						active = next;
						setLenses([...active]);
					}
				}
				function trackPointer(target) {
					const next = target instanceof Element ? target : null;
					if (next === pointer) return;
					pointer = next;
					schedule();
				}
				function syncFocus(event) {
					if (!(event.target instanceof Element) || !event.target.closest("[data-slot=\"sidebar\"], [data-menu-material]")) return;
					rescan = true;
					schedule();
				}
				const onPointerOver = (event) => trackPointer(event.target);
				const onPointerOut = (event) => trackPointer(event.relatedTarget);
				if (hover.length) {
					document.addEventListener("pointerover", onPointerOver);
					document.addEventListener("pointerout", onPointerOut);
				}
				document.addEventListener("focusin", syncFocus);
				document.addEventListener("focusout", syncFocus);
				const structure = `${targetStructure}, ${fixedSelector}`;
				const changes = new MutationObserver((records) => {
					for (const record of records) {
						if (!(record.target instanceof HTMLElement)) continue;
						if (record.target === document.body && record.attributeName === "data-ds-dark-theme") {
							setDark(document.body.hasAttribute("data-ds-dark-theme"));
							continue;
						}
						if (record.attributeName === "data-animating" || record.attributeName === "data-dragging") {
							if (record.target.matches("[class$=\"_frame\"]")) {
								for (const element of moving.keys()) dirty.add(element);
								schedule();
							}
							continue;
						}
						const inContext = Boolean(record.target.closest(targetContext));
						if (!(record.type === "attributes" ? inContext || observed.has(record.target) || record.target.matches(structure) || contextAttributes.includes(record.attributeName ?? "") : Array.from(record.addedNodes).some((node) => node instanceof HTMLElement && (node.matches(structure) || node.querySelector(structure))) || Array.from(record.removedNodes).some((node) => node instanceof HTMLElement && (inContext || node.matches(targetStructure) || node.querySelector(targetStructure))))) continue;
						if (assignments.has(record.target)) dirty.add(record.target);
						rescan = true;
					}
					if (rescan) schedule();
				});
				changes.observe(document.body, {
					subtree: true,
					childList: true,
					attributes: true,
					attributeFilter: [...targetAttributes, "data-ds-dark-theme"]
				});
				schedule();
				return () => {
					document.removeEventListener("pointerover", onPointerOver);
					document.removeEventListener("pointerout", onPointerOut);
					document.removeEventListener("focusin", syncFocus);
					document.removeEventListener("focusout", syncFocus);
					changes.disconnect();
					history.dispose();
					intersections.disconnect();
					resize.disconnect();
					cancelAnimationFrame(frame);
					for (const element of assignments.keys()) release(element);
				};
			}, [prefix, targets]);
			return /* @__PURE__ */ react.default.createElement(RefractionFilters, {
				lenses,
				dark
			});
		}
		// src/glass-surface.ts
		const nativeGlass = "[data-dsh-native-glass]";
		const webMaterials = {
			clear: {
				opacity: "29%",
				compactOpacity: "21%",
				highlight: "30%",
				sideRim: "5%",
				edge: {
					top: [
						.85,
						.53,
						.2,
						.08,
						.02,
						0
					],
					bottom: [
						.87,
						.54,
						.2,
						.08,
						.02,
						0
					]
				},
				lightEdge: {
					top: [
						.95,
						.75,
						.5,
						.22,
						.04,
						0
					],
					bottom: [
						.96,
						.78,
						.52,
						.21,
						.04,
						0
					]
				}
			},
			regular: {
				opacity: "44%",
				compactOpacity: "42%",
				highlight: "18%",
				sideRim: "4%",
				edge: {
					top: [
						.52,
						.31,
						.11,
						.04,
						.01,
						0
					],
					bottom: [
						.57,
						.36,
						.13,
						.04,
						.01,
						0
					]
				},
				lightEdge: {
					top: [
						.76,
						.53,
						.29,
						.13,
						.03,
						0
					],
					bottom: [
						.74,
						.5,
						.28,
						.12,
						.03,
						0
					]
				}
			}
		};
		const edgeReflectionStops = [
			0,
			.5,
			1,
			2.1,
			4,
			6
		];
		const darkSidebarEdge = {
			top: [
				.61,
				.33,
				.15,
				.07,
				.03,
				0
			],
			bottom: [
				.64,
				.33,
				.15,
				.07,
				.03,
				0
			]
		};
		const webPaletteCss = `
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
		function edgeReflection(light, { top, bottom }) {
			const distance = (index) => `${edgeReflectionStops[index]}px`;
			const stop = (strength, position) => `color-mix(in srgb, ${light} calc(var(--dsh-glass-reflection, 100%) * ${strength}), transparent) ${position}`;
			const topStops = top.map((strength, index) => stop(strength, distance(index)));
			const bottomStops = bottom.map((strength, index) => stop(strength, `calc(100% - ${distance(index)})`)).reverse();
			return `linear-gradient(to bottom, ${[...topStops, ...bottomStops].join(", ")})`;
		}
		const nativeGlassCss = `
${nativeGlass} {
  /* A Web fill can drift away from its native glass view when the page scrolls. */
  background: transparent !important;
}
`;
		function glassTarget({ selector, pane = "chat", scope, material = "clear", tint, portal, compact, lift, anchor, transient, hover = false }) {
			const activeSelector = hover ? `:is(${selector}):hover` : selector;
			const backing = portal === "menu" ? " > :first-child[aria-hidden=\"true\"]" : "";
			const surface = `:is(${activeSelector}):not(${nativeGlass})${backing}`;
			return {
				native: {
					selector,
					pane,
					material,
					...scope ? { scope } : {},
					...tint ? { tint } : {},
					...portal ? { portal } : {},
					...anchor ? { anchor } : {},
					...transient ? { transient } : {},
					...hover ? { hover } : {}
				},
				web: {
					selector: selector + backing,
					pane,
					material,
					hover
				},
				webCss: glassSurface(surface, pane, material, compact, hover, lift)
			};
		}
		const foregroundInk = `
  paint-order: stroke fill;
  -webkit-text-stroke: var(--dsh-glass-stroke, min(2px, .14em)) color-mix(in srgb, var(--dsh-glass-ink) var(--dsh-glass-ink-strength, 79%), transparent);
  text-shadow: 0 0 2px color-mix(in srgb, var(--dsh-glass-ink) 88%, transparent);`;
		function glassSurface(surface, pane, material, compact = false, hover = false, lift) {
			const blur = compact ? "6px" : "10px";
			const tone = webMaterials[material];
			const opacity = compact ? tone.compactOpacity : tone.opacity;
			const shadow = `${compact ? "0 1px 4px" : "0 4px 16px"} rgb(24 20 32 / 15%)`;
			const base = "var(--dsw-alias-bg-layer-1, Canvas)";
			const light = "var(--dsh-glass-light, white)";
			const rim = "var(--dsh-glass-edge-shadow, inset 0 0 0 1px)";
			const palette = "var(--dsh-glass-fill, var(--dsh-glass-base-fill))";
			const surfaceFill = lift ? `color-mix(in srgb, ${palette}, ${light} var(--dsh-glass-${lift}-lift, 0%))` : palette;
			const fill = "color-mix(in srgb, var(--dsh-glass-surface-fill) var(--dsh-glass-opacity, var(--dsh-glass-base-opacity)), transparent)";
			const backdrop = `blur(${blur}) var(--dsh-glass-backdrop-tone,)`;
			const glint = (corner, size, strength) => `radial-gradient(ellipse 100% 100% at ${corner}, color-mix(in srgb, ${light} ${strength}, transparent), transparent) ${corner} / ${size} no-repeat`;
			const lower = glint("bottom right", "min(60px, 32%) min(18px, 50%)", material === "regular" ? "4%" : "5%");
			const softReflection = material === "regular" ? `${glint("top left", "min(72px, 36%) min(22px, 55%)", "var(--dsh-glass-reflection, 9%)")}, ${lower}` : lower;
			const fallback = `
    background: var(--dsh-glass-fallback, var(--dsw-alias-bg-layer-1, Canvas)) !important;
    border-color: var(--dsh-glass-edge, var(--dsw-alias-border-l2, transparent)) !important;
    box-shadow: none !important;
    -webkit-backdrop-filter: none !important;
    backdrop-filter: none !important;`;
			const regularTone = material === "regular" ? `
${surface} {
  --dsh-glass-backdrop-tone: brightness(1.09) saturate(1.4);
}
:where(body[data-ds-dark-theme]) ${surface} {
  --dsh-glass-base-fill: color-mix(in srgb, ${base}, ${light} 25%);
  --dsh-glass-base-opacity: ${compact ? "44%" : "46%"};
  --dsh-glass-backdrop-tone: saturate(1.45);
}
` : "";
			const lightPalette = `
:where(body:not([data-ds-dark-theme])) ${surface} {
  --dsh-glass-edge-reflection: ${edgeReflection(light, tone.lightEdge)};
  ${material === "clear" ? `
  --dsh-glass-base-fill: color-mix(in srgb, ${base}, ${light} 69%);
  --dsh-glass-base-opacity: ${compact ? tone.compactOpacity : "31.5%"};
  --dsh-glass-soft-reflection: radial-gradient(ellipse 75% 12px at 72% bottom,
    color-mix(in srgb, ${light} 11%, transparent), transparent);
  box-shadow: 0 0 0 0.65px color-mix(in srgb, var(--dsw-alias-label-primary, CanvasText) 11%, transparent),
    ${rim} color-mix(in srgb, ${light} ${tone.sideRim}, transparent) !important;` : ""}
}
`;
			const darkSidebarClear = material === "clear" && pane === "sidebar" ? `
:where(body[data-ds-dark-theme]) ${surface} {
  --dsh-glass-surface-fill: color-mix(in srgb, white var(--dsh-glass-clear-highlight-mix, var(--dsh-glass-sidebar-highlight)), var(--dsh-glass-fill, ${base}));
  --dsh-glass-base-opacity: var(--dsh-glass-sidebar-opacity);
  --dsh-glass-backdrop-tone: var(--dsh-glass-sidebar-filter);
  --dsh-glass-edge-reflection: ${edgeReflection(light, darkSidebarEdge)};
  background-origin: border-box !important;
}
` : "";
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
      --dsh-glass-base-opacity: ${lift ? "6%" : "0%"};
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
		// src/sidebar-glass-selectors.ts
		const updateButton = "[class$=\"_settingsArea\"] [class*=\"_triggerRow\"] > button[class$=\"_indicator\"][aria-disabled]";
		const sidebarStart = "button[class$=\"_newSession\"][aria-label]:has([class*=\"_newSessionLabel\"])";
		const sidebarNav = "nav[class$=\"_panelList\"]";
		const sidebarEntry = `${sidebarNav} > [class*="_panelEntry"]`;
		const sidebarTrigger = `${sidebarNav} :is(button[class*="_panelRow"], button[class*="_panelActive"]):not(${sidebarEntry} *)`;
		const sidebarSettings = "[data-slot=\"sidebar.settings\"] button[class*=\"_trigger\"]:not(:disabled, [aria-disabled=\"true\"])";
		const footerSlot = "[data-slot=\"sidebar.footer.action\"]";
		const sidebarFooter = `${footerSlot} :is(button, a[href], [role="button"]):not(:disabled, [aria-disabled="true"], ${footerSlot} :is([role="menu"], [role="dialog"]) *)`;
		const sidebarControls = `:is(${sidebarTrigger}, ${sidebarSettings}, :is([data-sidebar-workspace-header], [class*="_sectionHeader"]:has(> [class*="_searchSlot"])) button, [data-row-key] button[data-context-menu-trigger]):not(:disabled, [aria-disabled="true"])`;
		const sidebarListRow = ":is([data-row-key^=\"workspace:\"], [data-row-key^=\"session:\"][aria-selected=\"false\"])";
		// src/surfaces.ts
		const chat = "[data-conversation-region=\"chat\"]";
		const userBubble = `${chat} :is([data-message-bubble], [data-question-reply] > div > div:has(> :is(dl, p)))`;
		const thinkingHeader = `${chat} [data-variant="think"][data-expanded] > [data-open] > [data-disclosure-header]`;
		const composer = `${chat} [data-composer-seat]`;
		const composerRow = `${composer} [data-composer-card] > ${hostClass("row")}`;
		const composerButton = `${composerRow} button:not(:disabled, [aria-disabled="true"], [aria-busy="true"], [hidden] *, [role="menu"] *, [role="listbox"] *, [role="dialog"] *, [data-state="recording"], [data-state="starting"], [data-state="transcribing"], [data-state$="error"])`;
		const composerTool = `${composerButton}:not(${hostClass("primary")})`;
		const addTrigger = `${hostClass("add")}[aria-haspopup="listbox"]`;
		const composerAdd = `${composerTool}${addTrigger}`;
		const otherComposerTool = `${composerTool}:not(:where(${addTrigger}))`;
		const composerPrimary = `${composerButton}${hostClass("primary")}`;
		const permissionOpen = `:has(> ${hostClass("chevronOpen")})`;
		const commandOpen = ":where([data-composer-card]:has([data-trigger-menu] [id^=\"dsh-slash-option-command-\"]) button[aria-haspopup=\"listbox\"])";
		const composerOpen = `${composerTool}:is([aria-expanded="true"], [aria-pressed="true"], ${permissionOpen}, ${commandOpen})`;
		const todo = "section[data-testid=\"todo-panel\"]";
		const goal = "[data-goal-bar] > div";
		const queue = "[data-queue-dock] > div";
		const dockCards = `${composer} :is(${todo}, ${goal}, ${queue})`;
		const sessionPanel = `${chat} aside[data-session-panel="docked"]:not([data-session-panel-motion])`;
		const turnActions = `${chat} [data-turn-tail] [data-clock="end"]`;
		const turnAction = `${turnActions} > button:not(:disabled, [data-unavailable])`;
		const feedbackAction = `${turnActions} > [data-slot="conversation.chat.assistant-actions"] button[aria-pressed]:not(:disabled, [aria-disabled="true"])`;
		const ratedTurn = `${feedbackAction}[data-active][aria-pressed="true"]`;
		const turnUsage = `${turnActions} > ${hostClass("endInfo")} button[aria-haspopup="dialog"]`;
		function hostClass(name) {
			return `:is([class~="${name}"], [class$="_${name}"], [class*="_${name} "], [class^="_${name}_"], [class*=" _${name}_"])`;
		}
		const toBottom = `${chat} ${hostClass("toBottomSlot")} > button${hostClass("toBottom")}[aria-label]`;
		const quoteBar = `${chat} [data-text-interaction-surface][aria-hidden="false"] [data-slot="conversation.chat.text-interaction"] [data-selection-action-bar]`;
		const namedIcon = `:is([aria-label], [aria-labelledby]):has(> svg:only-child, > span${hostClass("icon")}:only-child > svg:only-child)`;
		const compactGhostIcon = `${hostClass("button")}${hostClass("ghost")}${hostClass("sm")}${namedIcon}`;
		const dockTabIcon = `[data-dockkit-strip] button${namedIcon}`;
		const iconButton = `button:is(${hostClass("iconButton")}, ${compactGhostIcon}, ${dockTabIcon}):not(:disabled, [aria-disabled="true"])`;
		const guide = "[data-sidebar-right-guide]";
		const guideMenu = `${guide} [data-sidebar-right-guide-entry] button[aria-haspopup="menu"]:not(:disabled, [aria-disabled="true"])`;
		const guideCard = `${guide} :is([data-sidebar-right-guide-entry], button${hostClass("entry")}[aria-haspopup="menu"]):not(:disabled, [aria-disabled="true"])`;
		const startActions = `:is(${sidebarStart}, ${`${guideCard}:not(:has(button[aria-haspopup="menu"]:hover))`})`;
		const sidebarColumn = "[class$=\"_frame\"] > [class$=\"_sidebarCol\"]";
		const sidebarIconButton = `${sidebarColumn} ${iconButton}`;
		const otherIconButton = `${iconButton}:not(${sidebarColumn} *, ${composerRow} *)`;
		const forgeHeader = "header[data-window-drag]:has([data-conversation-header-corner]) button[data-forge-header]:not(:disabled, [aria-disabled=\"true\"])";
		const headerAction = ":is([data-slot=\"conversation.session.header.actions\"], [data-slot=\"conversation.session.header.utilities\"]) :is(button, [role=\"button\"]):not(:disabled, [aria-disabled=\"true\"])";
		const forkAction = `${chat} [data-dfac-fork-row] :is(button.dfac-action, button[data-dfac-usage]):not(:disabled)`;
		const previewBadge = `${chat} [class$="_titleGroup"] > [class$="_previewBadge"]`;
		const heroRow = `${chat} [class$="_heroWorkspaceRow"]`;
		const heroMenu = "button[aria-haspopup=\"menu\"]:not(:disabled)";
		const chatControls = `:is(${turnAction}, ${feedbackAction}, ${turnUsage}, ${forkAction}, ${`${heroRow} :is(${heroMenu}, button:is([data-forge-current-branch], [data-forge-base-branch]), [data-forge-worktree] label:not([data-disabled]))`}, ${forgeHeader}, ${headerAction}, ${otherIconButton})`;
		const selectedSession = "[data-slot=\"sidebar\"] [data-row-key^=\"session:\"][aria-selected=\"true\"]";
		const sidebarRows = `body [data-slot="sidebar"] ${sidebarListRow}`;
		const currentSidebarEntry = `${sidebarEntry}:has(> button[aria-current="page"], :focus-visible)`;
		const activeSidebarControl = `${sidebarControls}:is([aria-current="page"], [aria-expanded="true"])`;
		const activeSidebarFooter = `${sidebarFooter}:is([aria-current="page"], [aria-expanded="true"])`;
		const pluginToolbar = "[data-plugin-bar]:not([data-measuring]) [data-plugin-toolbar]:not([hidden])";
		const refreshPlugins = `${pluginToolbar} > button[aria-busy="false"]:not(:disabled)`;
		const morePlugins = "[data-plugin-group=\"extensions\"] button[class$=\"_groupMore\"]:not(:disabled, [aria-disabled=\"true\"])";
		const addPlugin = `${`${pluginToolbar} > [role="group"][class$="_addGroup"]`}:not(:has(button:disabled))`;
		const addPluginFace = `${addPlugin} button:is([class*="_addPrimary"], [class*="_addMore"])`;
		const pluginCards = "[data-plugin-panel] :is([data-plugin-package], [data-plugin-item])[class*=\"_cardLink\"]";
		const pluginSwitch = `${pluginCards} button[role="switch"]:not(:disabled, [aria-disabled="true"])`;
		const menuSurface = `:is(:is(body, body > [data-document-portal]) > [data-menu-material]:is([role="menu"]:is([data-anchor-side], [data-submenu-layout="side"]), [data-model-menu]:is([role="menu"], [role="group"])):not([aria-hidden="true"], [data-menu-phase="dismiss"], [data-menu-phase="replace"]), [data-trigger-menu][data-menu-material])`;
		const readingCards = `:is(${quoteBar}, ${dockCards}, ${toBottom})`;
		const sharedTargets = [
			glassTarget({
				selector: sidebarStart,
				pane: "sidebar",
				compact: true,
				anchor: true
			}),
			glassTarget({
				selector: `${selectedSession}, ${currentSidebarEntry}, ${activeSidebarControl}, ${activeSidebarFooter}`,
				pane: "sidebar",
				compact: true
			}),
			glassTarget({
				selector: updateButton,
				pane: "sidebar",
				compact: true
			}),
			glassTarget({
				selector: `${sidebarRows}, ${sidebarEntry}, ${sidebarControls}, ${sidebarFooter}, ${sidebarIconButton}`,
				pane: "sidebar",
				compact: true,
				hover: true
			}),
			glassTarget({
				selector: quoteBar,
				material: "regular",
				transient: true
			}),
			glassTarget({
				selector: `${dockCards}, ${sessionPanel}`,
				material: "regular"
			}),
			glassTarget({
				selector: `${thinkingHeader}, ${toBottom}, ${composerOpen}:not(:where(${addTrigger}))`,
				material: "regular",
				lift: "tool",
				compact: true
			}),
			glassTarget({
				selector: `${previewBadge}, :where(${composerAdd}), ${ratedTurn}, ${turnUsage}[aria-expanded="true"], ${heroRow} ${heroMenu}[aria-expanded="true"]`,
				compact: true,
				lift: "badge"
			}),
			glassTarget({
				selector: guideCard,
				compact: true
			}),
			glassTarget({
				selector: guideMenu,
				compact: true,
				hover: true
			}),
			glassTarget({
				selector: otherComposerTool,
				lift: "tool",
				compact: true,
				material: "regular",
				hover: true
			}),
			glassTarget({
				selector: composerPrimary,
				compact: true,
				material: "regular",
				hover: true,
				tint: "--dsw-alias-button-info-fill"
			}),
			glassTarget({
				selector: chatControls,
				lift: "control",
				compact: true,
				hover: true
			}),
			glassTarget({
				selector: addPlugin,
				scope: "plugins",
				material: "regular",
				tint: "--dsw-alias-button-primary-fill"
			}),
			glassTarget({
				selector: `${refreshPlugins}, ${morePlugins}`,
				scope: "plugins",
				lift: "card",
				material: "regular",
				hover: true
			}),
			glassTarget({
				selector: menuSurface,
				scope: "plugins",
				material: "regular",
				portal: "menu",
				tint: "--dsw-menu-surface-fill"
			}),
			glassTarget({
				selector: `${pluginCards}:not([data-plugin-highlight])`,
				scope: "plugins",
				lift: "card",
				material: "regular",
				hover: true
			}),
			glassTarget({
				selector: `${pluginSwitch}[aria-checked="true"]`,
				scope: "plugins",
				material: "regular",
				tint: "--dsw-alias-brand-primary"
			}),
			glassTarget({
				selector: `${pluginSwitch}[aria-checked="false"]`,
				scope: "plugins",
				material: "regular",
				lift: "tool"
			})
		];
		function glassSurfaces(bubbleMaterial) {
			const targets = [...sharedTargets, glassTarget({
				selector: userBubble,
				material: bubbleMaterial
			})];
			return {
				nativeTargets: targets.map(({ native }) => native),
				webTargets: [...targets.map(({ web }) => web), ...companionTargets],
				css: `@layer dsh-liquid-glass {\n${nativeGlassCss}${webPaletteCss}${targets.map(({ webCss }) => webCss).join("\n")}\n${surfaceStyles}\n}`
			};
		}
		const readingGlass = `:is(${readingCards}, ${thinkingHeader}, ${sessionPanel})`;
		const webTab = "[data-plugin-panel] [data-plugin-bar]:not([data-measuring]) [data-plugin-header-part=\"tabs\"] > [role=\"tablist\"]:not([data-dsh-native-segments]) > span[aria-hidden=\"true\"]";
		const menuButton = `${menuSurface} button:not([data-dsh-native-glass], :disabled, [aria-disabled="true"])`;
		const hoverMenuItem = `${menuButton}:is([role="menuitem"], [data-model-menu][role="menu"] [role="menuitemradio"])`;
		const selectedMenuItem = `${menuButton}:is(
  [role="menuitem"]:is(:focus-visible, ${hostClass("selectedFill")}),
  [data-trigger-menu] [role="option"][aria-selected="true"],
  [data-model-menu][role="group"] [role="menuitemradio"][data-highlighted],
  [data-model-menu][role="menu"] [role="menuitemradio"]:focus-visible
)`;
		const webMenuRow = `:is(${hoverMenuItem}:hover, ${selectedMenuItem})`;
		const companionTargets = [
			{
				selector: webTab,
				pane: "chat",
				material: "clear",
				hover: false
			},
			{
				selector: hoverMenuItem,
				pane: "chat",
				material: "clear",
				hover: true
			},
			{
				selector: selectedMenuItem,
				pane: "chat",
				material: "clear",
				hover: false
			}
		];
		const highlightedControls = `:is(${chatControls}, ${otherComposerTool})`;
		const surfaceStyles = `
${glassSurface(webTab, "chat", "clear", true)}
${glassSurface(webMenuRow, "chat", "clear", true)}
${webMenuRow} {
  --dsh-glass-fill: var(--dsw-alias-interactive-bg-hover);
  --dsh-glass-opacity: 80%;
}
${webMenuRow}${hostClass("danger")} {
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
  --dsh-glass-opacity: 22%;
}
@media (prefers-reduced-transparency: no-preference) and (prefers-contrast: no-preference) {
  /* Menu labels are siblings of the filtered backing. */
  ${menuSurface}:not([data-dsh-native-glass]):has(> :first-child[data-dsh-bubble-lens]) {
    ${foregroundInk}
  }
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
${guideCard} > button${hostClass("main")}:not(:active, :disabled) {
  background: transparent !important;
}
${guideCard} :is(${hostClass("entryDescription")}, ${hostClass("description")}) {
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
/* These buttons supply their own contrasting label color and opaque tint. */
${addPlugin}[data-dsh-bubble-lens], ${composerPrimary}[data-dsh-bubble-lens] {
  -webkit-text-stroke-width: 0;
  text-shadow: none;
}
@media (hover: hover) {
  ${addPluginFace}:hover {
    background: color-mix(in srgb, currentColor 9%, transparent) !important;
  }
}
${addPluginFace}:active {
  background: color-mix(in srgb, currentColor 15%, transparent) !important;
}
/* The floating controls sample the transcript directly. Keep the compositor
   seat transparent and let the individual reading surfaces own the blur. */
${composer} :is(${goal}, ${queue})::before {
  content: none !important;
}
${thinkingHeader} {
  border-radius: var(--dsw-radius-sm, 8px) !important;
  padding-inline: 6px !important;
  box-sizing: border-box;
}
${thinkingHeader} > [data-disclosure-row],
${composer} ${todo} button[aria-expanded] > ${hostClass("progress")} {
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
    /* AppKit cannot see DOM text. Keep a local Web blur for native controls
       and for the first paint before the size-specific Web lens is ready. */
    ${readingGlass}:is([data-dsh-native-glass], :not([data-dsh-bubble-lens])) {
      backdrop-filter: blur(8px) !important;
    }
    ${readingGlass}[data-dsh-native-glass] {
      background-color: color-mix(in srgb, var(--dsw-alias-bg-layer-1, Canvas) 72%, transparent) !important;
      backdrop-filter: var(--dsh-reading-filter, blur(8px)) !important;
    }
    ${readingCards}[data-dsh-native-glass] {
      background-color: color-mix(in srgb, var(--dsw-alias-bg-layer-1, Canvas) 57%, var(--dsw-alias-label-primary, CanvasText) 7%) !important;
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
  backdrop-filter: none !important;
}
/* Let the sidebar root own both gutters. The host adds a second inset
   to New Session and the usage badge extends beyond its footer slot. */
[data-slot="sidebar"] ${hostClass("newSessionRow")} {
  margin-inline: 0 !important;
}
/* A rail divider can leave the flex wrapper one pixel narrower than its button. */
[data-slot="sidebar"] ${hostClass("collapsed")} ${sidebarEntry} {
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
		// src/preferences.ts
		const materialKey = "dsh-liquid-glass-material-v1";
		const preferNativeKey = "dsh-liquid-glass-native-v1";
		const enabledKey = "dsh-liquid-glass-enabled-v1";
		function readMaterial(storage) {
			const stored = storage.getItem(materialKey);
			if (stored === "clear" || stored === "regular") return stored;
			try {
				const legacy = JSON.parse(storage.getItem("cyrene-background-v1") ?? "null");
				if (legacy && typeof legacy === "object" && "nativeBubbleGlass" in legacy && legacy.nativeBubbleGlass === "regular") return "regular";
			} catch {}
			return "clear";
		}
		// src/repack-contract.ts
		const repackPath = "/api/liquid-glass.repack";
		const repackHeader = "x-dsh-liquid-glass-repack";
		// src/repack-client.tsx
		async function request(method, action = "1") {
			const response = await fetch(repackPath, {
				method,
				headers: { [repackHeader]: action }
			});
			if (!response.ok) throw Error("无法连接桌面重打包服务。");
			const state = await response.json();
			if (state && typeof state === "object" && "phase" in state) {
				if (state.phase === "building") return { phase: "building" };
				if (state.phase === "prepared" && "app" in state && typeof state.app === "string") {
					const detail = "message" in state && typeof state.message === "string" ? { message: state.message } : {};
					return {
						phase: "prepared",
						app: state.app,
						...detail
					};
				}
				if (state.phase === "idle" && "app" in state && typeof state.app === "string") return {
					phase: state.phase,
					app: state.app
				};
				if ((state.phase === "failed" || state.phase === "unavailable") && "message" in state && typeof state.message === "string") return {
					phase: state.phase,
					message: state.message
				};
			}
			throw Error("桌面重打包服务返回了无法识别的状态。");
		}
		function RepackControls() {
			const [state, setState] = (0, react.useState)();
			const phase = state?.phase;
			(0, react.useEffect)(() => {
				if (phase !== void 0 && phase !== "building") return;
				let mounted = true;
				const timer = window.setTimeout(() => {
					request("GET").then((next) => {
						if (mounted) setState(next);
					}, () => {
						if (mounted) setState({
							phase: "unavailable",
							message: "当前桌面 App 无法提供重打包。"
						});
					});
				}, phase === "building" ? 1500 : 0);
				return () => {
					mounted = false;
					window.clearTimeout(timer);
				};
			}, [state]);
			if (!state) return null;
			if (state.phase === "prepared") return /* @__PURE__ */ react.default.createElement(react.default.Fragment, null, /* @__PURE__ */ react.default.createElement("span", {
				role: "status",
				title: state.app
			}, "打包完成。请按 ⌘Q 退出，再用临时目录中的 App 替换原版。"), /* @__PURE__ */ react.default.createElement("button", {
				type: "button",
				onClick: () => {
					request("POST", "open").then(setState, () => {
						setState({
							...state,
							message: "未能打开临时目录，请重试。"
						});
					});
				}
			}, "重新打开临时目录"), state.message && /* @__PURE__ */ react.default.createElement("span", { role: "alert" }, state.message));
			if (state.phase === "building") return /* @__PURE__ */ react.default.createElement("span", { role: "status" }, "正在准备 Liquid Glass…");
			if (state.phase === "unavailable") return /* @__PURE__ */ react.default.createElement("span", { role: "status" }, state.message);
			return /* @__PURE__ */ react.default.createElement(react.default.Fragment, null, /* @__PURE__ */ react.default.createElement("button", {
				type: "button",
				onClick: () => {
					setState({ phase: "building" });
					request("POST").then(setState, (error) => {
						setState({
							phase: "failed",
							message: error instanceof Error ? error.message : String(error)
						});
					});
				}
			}, "重打包"), state.phase === "failed" && /* @__PURE__ */ react.default.createElement("span", { role: "alert" }, state.message));
		}
		function RepackAction({ subject }) {
			if (subject.kind !== "bundle" || subject.pkg.name !== "@local/dsh-liquid-glass" || window.location.protocol !== "dsh-app:" || window.location.hostname !== "app" || "dshGlassPilot" in window) return null;
			return /* @__PURE__ */ react.default.createElement(RepackControls, null);
		}
		// src/client.tsx
		const inject = ["slots"];
		function apply(ctx) {
			const hasBridge = typeof window.dshGlassPilot?.available === "function";
			const keys = {
				enabled: enabledKey,
				bubbleMaterial: materialKey,
				preferNative: preferNativeKey
			};
			let settings = {
				enabled: true,
				bubbleMaterial: "clear",
				preferNative: false
			};
			try {
				settings = {
					enabled: localStorage.getItem(enabledKey) !== "false",
					bubbleMaterial: readMaterial(localStorage),
					preferNative: hasBridge && localStorage.getItem("dsh-liquid-glass-native-v1") === "true"
				};
				localStorage.setItem(materialKey, settings.bubbleMaterial);
			} catch {}
			const listeners = /* @__PURE__ */ new Set();
			const subscribe = (listener) => {
				listeners.add(listener);
				return () => {
					listeners.delete(listener);
				};
			};
			const snapshot = () => settings;
			function update(key, value) {
				settings = {
					...settings,
					[key]: value
				};
				try {
					localStorage.setItem(keys[key], String(value));
				} catch {}
				for (const listener of listeners) listener();
			}
			function GlassSurfaces() {
				const { enabled, bubbleMaterial, preferNative } = (0, react.useSyncExternalStore)(subscribe, snapshot);
				const { nativeTargets, webTargets, css } = (0, react.useMemo)(() => glassSurfaces(bubbleMaterial), [bubbleMaterial]);
				if (!enabled) return null;
				return /* @__PURE__ */ react.default.createElement(react.default.Fragment, null, /* @__PURE__ */ react.default.createElement("style", {
					"data-dsh-liquid-glass": "",
					"data-dsh-plugin-tabs": preferNative ? "" : void 0,
					"data-dsh-native-targets": preferNative ? JSON.stringify(nativeTargets) : void 0
				}, css), /* @__PURE__ */ react.default.createElement(WebRefraction, {
					key: bubbleMaterial,
					targets: webTargets
				}));
			}
			function GlassSettings() {
				const { enabled, bubbleMaterial, preferNative } = (0, react.useSyncExternalStore)(subscribe, snapshot);
				const [open, setOpen] = (0, react.useState)(false);
				const materials = [{
					id: "clear",
					label: "Clear（通透）"
				}, {
					id: "regular",
					label: "Regular（标准）"
				}];
				return /* @__PURE__ */ react.default.createElement("section", { style: {
					display: "grid",
					gap: 24,
					maxWidth: 720,
					color: "var(--dsw-alias-label-primary)"
				} }, /* @__PURE__ */ react.default.createElement("h2", { style: {
					margin: 0,
					fontSize: 16,
					lineHeight: "24px",
					fontWeight: 500
				} }, "Liquid Glass"), /* @__PURE__ */ react.default.createElement("div", { style: {
					display: "flex",
					alignItems: "center",
					justifyContent: "space-between"
				} }, "启用 Liquid Glass", /* @__PURE__ */ react.default.createElement(_deepseek_ai_dsh_client_ui_primitives.Switch, {
					checked: enabled,
					label: "启用 Liquid Glass",
					onChange: (value) => update("enabled", value)
				})), enabled && /* @__PURE__ */ react.default.createElement("div", { style: {
					display: "flex",
					alignItems: "center",
					justifyContent: "space-between"
				} }, "用户气泡玻璃", /* @__PURE__ */ react.default.createElement(_deepseek_ai_dsh_client_ui_primitives.Menu, {
					open,
					onClose: () => setOpen(false),
					portal: true,
					align: "end",
					items: materials,
					selectedId: bubbleMaterial,
					onSelect: (id) => {
						setOpen(false);
						update("bubbleMaterial", id === "regular" ? "regular" : "clear");
					},
					anchor: /* @__PURE__ */ react.default.createElement(_deepseek_ai_dsh_client_ui_primitives.Button, {
						variant: "outline",
						"aria-label": "用户气泡玻璃",
						"aria-haspopup": "menu",
						"aria-expanded": open,
						onClick: () => setOpen(!open)
					}, materials.find((item) => item.id === bubbleMaterial)?.label, /* @__PURE__ */ react.default.createElement(_deepseek_ai_dsh_client_ui_primitives.IconChevronDownOutlineRegular, null))
				})), enabled && hasBridge && /* @__PURE__ */ react.default.createElement("div", { style: {
					display: "flex",
					alignItems: "center",
					justifyContent: "space-between"
				} }, "优先使用原生玻璃", /* @__PURE__ */ react.default.createElement(_deepseek_ai_dsh_client_ui_primitives.Switch, {
					checked: preferNative,
					label: "优先使用原生玻璃",
					onChange: (value) => update("preferNative", value)
				})), enabled && !preferNative && /* @__PURE__ */ react.default.createElement("p", null, "当前使用 Web 玻璃。"));
			}
			const register = (name, id, order, component, label) => ctx.slots.inject(name, () => ctx.slots.register({
				name,
				id,
				order,
				label
			}, component));
			register("shell.overlay", "dsh-liquid-glass-surfaces", 10, GlassSurfaces);
			register("settings.section", "dsh-liquid-glass-settings", 1060, GlassSettings, "Liquid Glass");
			ctx.slots.inject("plugins.detail.actions", () => ctx.slots.register({
				name: "plugins.detail.actions",
				id: "dsh-liquid-glass-repack",
				order: 0
			}, RepackAction));
		}
		exports.apply = apply;
		exports.inject = inject;
		return module.exports;
	}
});

//# sourceMappingURL=client.js.map