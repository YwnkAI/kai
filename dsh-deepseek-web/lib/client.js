/**
 * Browser half of the DeepSeek网页版 panel.
 *
 * Registers two slots:
 * - `sidebar.panellist`: the entry in the left navigation, right below
 *   "自动化任务", with order 20 so it sorts after the shipped panels.
 * - `main` (keyed by the same id): the panel body that hosts the browser.
 *
 * The body is a real Chromium guest, not an iframe: chat.deepseek.com sends
 * `frame-ancestors 'none'`, so a frame can never render it. On Desktop the
 * Main process issues a guest lease (`globalThis.dshDesktop.browser`) and the
 * `<webview>` here is approved against that lease. The guest lives in a fixed
 * stage owned by this module rather than by React, so switching to a Session
 * and back keeps the page (and its scroll/session state) alive.
 */
window.__ModuleLoader__.load({
	id: "dsh-deepseek-web",
	factory: (require) => {
		var module = { exports: {} };
		var exports = module.exports;
		Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });

		const react = require("react");
		const jsxRuntime = require("react/jsx-runtime");
		/** Shared UI kit: supplies the official whale mark (`FishLogo`). */
		const primitives = require("@deepseek-ai/dsh-client-ui-primitives");

		/** Rendering helper: one node, children in props, no JSX build step. */
		function h(type, props, ...children) {
			const rest = props === null || props === void 0 ? {} : props;
			if (children.length === 1) return jsxRuntime.jsx(type, { ...rest, children: children[0] });
			if (children.length > 1) return jsxRuntime.jsxs(type, { ...rest, children });
			return jsxRuntime.jsx(type, rest);
		}

		const PANEL_ID = "deepseek-web";
		const PANEL_LABEL = "DeepSeek网页版";
		const DEFAULT_ADDRESS = "https://chat.deepseek.com/";
		const SEARCH_PREFIX = "https://www.bing.com/search?q=";
		/** Stable storage identity: one Chromium partition shared by this panel. */
		const STORAGE_IDENTITY = "dsh-deepseek-web";
		const ENGINE_KEY = "__DSH_DEEPSEEK_WEB_ENGINE__";

		const STYLE_ID = "dsh-deepseek-web/styles.css";
		const CSS = `
.dswweb-root{display:flex;flex-direction:column;height:100%;min-height:0;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary)}
.dswweb-inset{flex:none;height:0}
html[data-platform=darwin] .dswweb-inset{height:var(--dsh-frame-top-clearance,0px)}
.dswweb-bar{position:relative;flex:none;display:flex;align-items:center;gap:2px;height:44px;padding:0 10px;border-bottom:.5px solid var(--dsw-alias-border-l2);overflow:hidden}
.dswweb-bar[data-loading=true]:after{content:"";position:absolute;left:0;right:0;bottom:0;height:1.5px;background:linear-gradient(90deg,transparent,var(--dsw-alias-label-tertiary),transparent);animation:dswweb-sweep 1.1s linear infinite}
@keyframes dswweb-sweep{from{transform:translateX(-100%)}to{transform:translateX(100%)}}
.dswweb-icon{display:inline-flex;align-items:center;justify-content:center;flex:none;width:28px;height:28px;padding:0;border:0;border-radius:8px;background:0 0;color:var(--dsw-alias-label-secondary);cursor:pointer}
@media (hover:hover){.dswweb-icon:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}}
.dswweb-icon:disabled{opacity:.35;cursor:default}
.dswweb-field{flex:1;min-width:0;display:flex;align-items:center;gap:6px;height:30px;margin:0 6px;padding:0 9px;border:.5px solid var(--dsw-alias-border-l2);border-radius:8px;background:var(--dsw-alias-bg-layer-1)}
.dswweb-field:focus-within{border-color:var(--dsw-alias-border-l4)}
.dswweb-fieldmark{display:inline-flex;flex:none;color:var(--dsw-alias-label-tertiary)}
.dswweb-whale{display:inline-flex;align-items:center;justify-content:center;flex:none;color:#4d6bfe}
.dswweb-input{flex:1;min-width:0;border:0;outline:0;background:0 0;font:inherit;font-size:13px;line-height:18px;color:var(--dsw-alias-label-primary);padding:0}
.dswweb-input::placeholder{color:var(--dsw-alias-label-tertiary)}
.dswweb-notice{flex:none;display:flex;align-items:center;gap:8px;padding:6px 12px;font-size:12px;line-height:16px;color:#92400e;background:#fef3c7;border-bottom:.5px solid #fde68a}
body[data-ds-dark-theme] .dswweb-notice{color:#fde68a;background:rgba(245,158,11,.14);border-bottom-color:rgba(245,158,11,.25)}
.dswweb-noticeText{flex:1;min-width:0}
.dswweb-noticeClose{flex:none;border:0;background:0 0;color:inherit;opacity:.7;cursor:pointer;font:inherit;padding:0 2px}
.dswweb-body{position:relative;flex:1;min-height:0;display:flex}
.dswweb-stage{flex:1;min-height:0;min-width:0}
.dswweb-hint{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:24px;text-align:center;font-size:13px;line-height:20px;color:var(--dsw-alias-label-secondary);pointer-events:none}
.dswweb-hint>button{pointer-events:auto}
.dswweb-hintTitle{color:var(--dsw-alias-label-primary);font-size:14px}
.dswweb-spinner{width:18px;height:18px;border-radius:50%;border:1.5px solid var(--dsw-alias-border-l3);border-top-color:var(--dsw-alias-label-secondary);animation:dswweb-spin .8s linear infinite}
@keyframes dswweb-spin{to{transform:rotate(360deg)}}
.dswweb-action{display:inline-flex;align-items:center;gap:6px;height:30px;padding:0 12px;border:.5px solid var(--dsw-alias-border-l3);border-radius:8px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;cursor:pointer}
.dswweb-action:hover{background:var(--dsw-alias-interactive-bg-hover)}
`;

		/** Inject the stylesheet once per document, tagged like the shipped bundles. */
		function installStyles() {
			if (typeof document === "undefined") return;
			if (document.querySelector(`style[data-plugin-css=${JSON.stringify(STYLE_ID)}]`) !== null) return;
			const tag = document.createElement("style");
			tag.dataset.plugin = "dsh-deepseek-web";
			tag.dataset.pluginCss = STYLE_ID;
			tag.textContent = CSS;
			document.head.append(tag);
		}

		/** Minimal immutable snapshot store; `set` must receive a new object. */
		function createStore(initial) {
			let snapshot = initial;
			const listeners = new Set();
			return {
				getSnapshot: () => snapshot,
				subscribe(listener) {
					listeners.add(listener);
					return () => {
						listeners.delete(listener);
					};
				},
				set(next) {
					if (next === snapshot) return;
					snapshot = next;
					for (const listener of [...listeners]) listener();
				}
			};
		}

		/** Call a member that Electron may have already torn down. */
		function read(member, receiver) {
			try {
				return typeof receiver[member] === "function" ? receiver[member]() : void 0;
			} catch {
				return void 0;
			}
		}

		/**
		 * Resolve address-bar text into a navigable URL.
		 * Bare hosts get HTTPS; free text becomes a search; non-HTTP schemes and
		 * embedded credentials are rejected rather than handed to the guest.
		 * @param {string} input - raw address-bar text
		 * @returns {{ok: true, url: string} | {ok: false, message: string}}
		 */
		function resolveAddress(input) {
			const raw = String(input === null || input === void 0 ? "" : input).trim();
			if (raw === "") return { ok: true, url: DEFAULT_ADDRESS };
			if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(raw)) {
				let url;
				try {
					url = new URL(raw);
				} catch {
					return { ok: false, message: "地址无效" };
				}
				if (url.protocol !== "http:" && url.protocol !== "https:") return { ok: false, message: "只支持 http(s) 地址" };
				if (url.username !== "" || url.password !== "") return { ok: false, message: "地址不能包含账号密码" };
				return { ok: true, url: url.href };
			}
			if (!/\s/.test(raw)) {
				if (/^[^\s/?#]+\.[^\s/?#]+/.test(raw)) return { ok: true, url: `https://${raw.replace(/^\/+/, "")}` };
				if (raw.includes(".") && !raw.includes(" ")) return { ok: true, url: `https://${raw}` };
			}
			return { ok: true, url: `${SEARCH_PREFIX}${encodeURIComponent(raw)}` };
		}

		const INITIAL_STATE = {
			/** idle | connecting | ready | unsupported | failed */
			phase: "idle",
			address: DEFAULT_ADDRESS,
			title: "",
			loading: false,
			canGoBack: false,
			canGoForward: false,
			notice: void 0
		};

		/**
		 * Owns the browser stage, the guest lease, and the observable state the
		 * panel toolbar renders. One instance per app window, independent of the
		 * React lifecycle so a Session round-trip does not reload the page.
		 */
		function createEngine() {
			const store = createStore(INITIAL_STATE);
			let stage;
			let placeholder;
			let frame;
			let bridge;
			let lease;
			let ready = false;
			let pending = DEFAULT_ADDRESS;
			let attaching;
			let attached = false;
			let disposed = false;
			let loop = 0;

			const snapshot = () => store.getSnapshot();
			const update = (patch) => store.set({ ...snapshot(), ...patch });

			function desktopBridge() {
				const carrier = globalThis.dshDesktop;
				if (carrier === void 0 || carrier === null || carrier.protocolVersion !== 1) return void 0;
				return carrier.browser === void 0 ? void 0 : carrier.browser;
			}

			function ensureStage() {
				if (stage !== void 0) return stage;
				stage = document.createElement("div");
				stage.style.cssText = "position:fixed;z-index:20;display:none;overflow:hidden;background:transparent;";
				document.body.append(stage);
				return stage;
			}

			/** Cover exactly the placeholder, but only while a guest exists. */
			function place() {
				if (!attached || stage === void 0 || placeholder === void 0 || !placeholder.isConnected || frame === void 0) {
					if (stage !== void 0) stage.style.display = "none";
					return;
				}
				const box = placeholder.getBoundingClientRect();
				if (box.width < 2 || box.height < 2) {
					stage.style.display = "none";
					return;
				}
				stage.style.display = "flex";
				stage.style.left = `${box.left}px`;
				stage.style.top = `${box.top}px`;
				stage.style.width = `${box.width}px`;
				stage.style.height = `${box.height}px`;
			}

			function pump() {
				loop = 0;
				if (!attached || disposed) return;
				place();
				loop = requestAnimationFrame(pump);
			}

			/** Mirror the guest's own navigation state into the store. */
			function sync() {
				if (frame === void 0 || !ready || disposed) return;
				const current = snapshot();
				let address;
				try {
					const value = frame.getURL();
					const url = new URL(value);
					if (url.protocol === "http:" || url.protocol === "https:") address = value;
				} catch {
					address = void 0;
				}
				const next = {
					phase: "ready",
					address: address === void 0 ? current.address : address,
					title: read("getTitle", frame) || current.title,
					loading: read("isLoading", frame) === true,
					canGoBack: read("canGoBack", frame) === true,
					canGoForward: read("canGoForward", frame) === true,
					notice: address === void 0 ? current.notice : void 0
				};
				const changed = Object.keys(next).some((key) => next[key] !== current[key]);
				if (changed) store.set(next);
			}

			function load(target) {
				if (disposed) return;
				if (frame === void 0 || !ready) {
					pending = target;
					void ensureFrame();
					return;
				}
				update({ loading: true, notice: void 0 });
				let task;
				try {
					task = frame.loadURL(target);
				} catch (error) {
					update({ loading: false, notice: `无法打开该地址（${errorText(error)}）` });
					return;
				}
				if (task !== void 0 && task !== null && typeof task.catch === "function") {
					task.catch((error) => {
						if (error !== null && typeof error === "object" && "code" in error && error.code === "ERR_ABORTED") return;
						update({ loading: false, notice: `无法打开该地址（${errorText(error)}）` });
					});
				}
			}

			function errorText(error) {
				if (error !== null && typeof error === "object" && "message" in error && typeof error.message === "string") return error.message;
				return String(error);
			}

			/** Create the guest once; later calls reuse the live one. */
			function ensureFrame() {
				if (disposed) return Promise.resolve();
				if (frame !== void 0) return Promise.resolve();
				if (attaching !== void 0) return attaching;
				bridge = bridge === void 0 ? desktopBridge() : bridge;
				const host = ensureStage();
				if (bridge === void 0) {
					update({ phase: "unsupported", loading: false });
					return Promise.resolve();
				}
				update({ phase: "connecting", loading: true, notice: void 0 });
				attaching = bridge.acquire(STORAGE_IDENTITY).then(
					(reservation) => {
						if (disposed) {
							void bridge.release(reservation.lease).catch(() => {});
							return;
						}
						lease = reservation.lease;
						const element = document.createElement("webview");
						element.setAttribute("name", reservation.lease);
						element.setAttribute("partition", reservation.partition);
						element.setAttribute("allowpopups", "");
						element.setAttribute("src", `about:blank#${reservation.lease}`);
						element.style.cssText = "display:flex;width:100%;height:100%;min-width:0;border:0;pointer-events:auto;background:#fff;";
						frame = element;

						const offOpen = bridge.onOpenRequested(reservation.lease, (url) => {
							if (frame === element) navigate(url);
						});

						element.addEventListener("dom-ready", () => {
							if (frame !== element) return;
							ready = true;
							const target = pending;
							pending = void 0;
							if (target !== void 0) load(target);
							else sync();
						});
						for (const name of ["did-navigate", "did-navigate-in-page", "did-start-loading", "did-stop-loading", "page-title-updated"]) {
							element.addEventListener(name, () => sync());
						}
						element.addEventListener("did-fail-load", (event) => {
							if (event.isMainFrame !== true || event.errorCode === -3) return;
							update({
								phase: "ready",
								loading: false,
								canGoBack: read("canGoBack", element) === true,
								canGoForward: read("canGoForward", element) === true,
								notice: `页面加载失败（${event.errorDescription === void 0 ? event.errorCode : event.errorDescription}）`
							});
						});
						element.addEventListener("destroyed", () => {
							offOpen();
							if (frame !== element) return;
							frame = void 0;
							ready = false;
							lease = void 0;
							update({ phase: "failed", loading: false, canGoBack: false, canGoForward: false });
						});
						host.append(element);
					},
					(error) => {
						console.error("DeepSeek网页版: 无法申请浏览器租约", error);
						update({ phase: "failed", loading: false, notice: "无法启动内置浏览器" });
					}
				).finally(() => {
					attaching = void 0;
				});
				return attaching;
			}

			function navigate(input) {
				const target = resolveAddress(input);
				if (!target.ok) {
					update({ notice: target.message });
					return false;
				}
				update({ address: target.url, notice: void 0 });
				pending = target.url;
				load(target.url);
				return true;
			}

			function goBack() {
				if (frame === void 0 || !ready || read("canGoBack", frame) !== true) return;
				update({ loading: true });
				try {
					frame.goBack();
				} catch (error) {
					update({ loading: false, notice: `后退失败（${errorText(error)}）` });
				}
			}

			function goForward() {
				if (frame === void 0 || !ready || read("canGoForward", frame) !== true) return;
				update({ loading: true });
				try {
					frame.goForward();
				} catch (error) {
					update({ loading: false, notice: `前进失败（${errorText(error)}）` });
				}
			}

			function reload() {
				if (disposed) return;
				if (frame === void 0 || !ready) {
					pending = snapshot().address === "" ? DEFAULT_ADDRESS : snapshot().address;
					update({ loading: true, notice: void 0 });
					void ensureFrame();
					return;
				}
				update({ loading: true, notice: void 0 });
				try {
					frame.reload();
				} catch (error) {
					update({ loading: false, notice: `刷新失败（${errorText(error)}）` });
				}
			}

			function openExternal() {
				const address = snapshot().address === "" ? DEFAULT_ADDRESS : snapshot().address;
				// The Desktop window handler sends http(s) to the system browser.
				window.open(address, "_blank", "noopener,noreferrer");
			}

			function dismissNotice() {
				update({ notice: void 0 });
			}

			function mount(element) {
				if (disposed) return;
				placeholder = element;
				attached = true;
				ensureStage();
				place();
				void ensureFrame();
				if (loop === 0) loop = requestAnimationFrame(pump);
			}

			function unmount() {
				attached = false;
				placeholder = void 0;
				if (loop !== 0) cancelAnimationFrame(loop);
				loop = 0;
				// The guest outlives the panel; only hide it and hand keyboard
				// focus back to the document so Session typing is unaffected.
				if (frame !== void 0 && document.activeElement === frame) frame.blur();
				if (stage !== void 0) stage.style.display = "none";
			}

			function dispose() {
				if (disposed) return;
				disposed = true;
				unmount();
				const current = frame;
				frame = void 0;
				ready = false;
				if (current !== void 0) current.remove();
				const released = lease;
				lease = void 0;
				if (released !== void 0 && bridge !== void 0) void bridge.release(released).catch(() => {});
				if (stage !== void 0) stage.remove();
				stage = void 0;
				if (globalThis[ENGINE_KEY] === api) delete globalThis[ENGINE_KEY];
			}

			const api = {
				getSnapshot: store.getSnapshot,
				subscribe: store.subscribe,
				mount,
				unmount,
				navigate,
				goBack,
				goForward,
				reload,
				openExternal,
				dismissNotice,
				dispose
			};
			return api;
		}

		/** Reuse one engine across Client-plugin reloads so the guest survives. */
		function getEngine() {
			const existing = globalThis[ENGINE_KEY];
			if (existing !== void 0) return existing;
			const created = createEngine();
			globalThis[ENGINE_KEY] = created;
			return created;
		}

		/* ── icons (16px line glyphs, stroke = currentColor) ───────────────── */

		function glyph(size, children) {
			return h(
				"svg",
				{
					width: size,
					height: size,
					viewBox: "0 0 16 16",
					fill: "none",
					stroke: "currentColor",
					strokeWidth: 1.2,
					strokeLinecap: "round",
					strokeLinejoin: "round",
					"aria-hidden": "true",
					focusable: "false"
				},
				children
			);
		}

		function GlobeIcon(props) {
			const size = (props === void 0 || props.size === void 0 ? 16 : props.size);
			return glyph(size, [
				h("circle", { key: "c", cx: 8, cy: 8, r: 5.6 }),
				h("ellipse", { key: "e", cx: 8, cy: 8, rx: 2.4, ry: 5.6 }),
				h("path", { key: "l", d: "M2.6 8h10.8" })
			]);
		}

		/**
		 * Official DeepSeek whale mark in the product blue, sized for a sidebar
		 * glyph. The shared `FishLogo` ships the brand path and aspect ratio.
		 */
		function WhaleMark(props) {
			const size = props === void 0 || props.size === void 0 ? 16 : props.size;
			return h("span", { className: "dswweb-whale" }, h(primitives.FishLogo, { size }));
		}

		const ICON_PATHS = {
			back: "M9.7 3.6 5.3 8l4.4 4.4",
			forward: "M6.3 3.6 10.7 8l-4.4 4.4",
			reload: "M12.4 8a4.4 4.4 0 1 1-1.3-3.1M12.4 3.3v2.5h-2.5",
			external: "M9.6 2.9h3.5v3.5M13.1 2.9 7.6 8.4M11.9 9.5v2.3a1.2 1.2 0 0 1-1.2 1.2H3.9a1.2 1.2 0 0 1-1.2-1.2V5a1.2 1.2 0 0 1 1.2-1.2h2.3"
		};

		function LineIcon(props) {
			return glyph(props.size === void 0 ? 15 : props.size, h("path", { d: ICON_PATHS[props.name] }));
		}

		function ToolButton(props) {
			return h(
				"button",
				{
					type: "button",
					className: "dswweb-icon",
					"aria-label": props.label,
					title: props.label,
					disabled: props.disabled === true,
					onClick: props.onClick
				},
				h(LineIcon, { name: props.icon })
			);
		}

		/* ── the panel body ───────────────────────────────────────────────── */

		function AddressField(props) {
			const [draft, setDraft] = react.useState(props.address);
			const input = react.useRef(null);
			const editing = react.useRef(false);

			react.useEffect(() => {
				if (!editing.current) setDraft(props.address);
			}, [props.address]);

			const commit = () => {
				editing.current = false;
				props.onSubmit(draft);
				if (input.current !== null) input.current.blur();
			};

			return h(
				"div",
				{ className: "dswweb-field" },
				h("span", { className: "dswweb-fieldmark" }, h(GlobeIcon, { size: 13 })),
				h("input", {
					ref: input,
					className: "dswweb-input",
					type: "text",
					inputMode: "url",
					spellCheck: false,
					autoComplete: "off",
					autoCorrect: "off",
					placeholder: DEFAULT_ADDRESS,
					"aria-label": "地址",
					value: draft,
					onFocus: (event) => {
						editing.current = true;
						event.currentTarget.select();
					},
					onBlur: () => {
						editing.current = false;
						setDraft(props.address);
					},
					onChange: (event) => setDraft(event.target.value),
					onKeyDown: (event) => {
						if (event.key === "Enter") {
							event.preventDefault();
							commit();
						} else if (event.key === "Escape") {
							event.preventDefault();
							setDraft(props.address);
							event.currentTarget.blur();
						}
					}
				})
			);
		}

		function Panel(props) {
			const engine = props.engine;
			const state = react.useSyncExternalStore(engine.subscribe, engine.getSnapshot);
			const host = react.useRef(null);

			react.useEffect(() => {
				const element = host.current;
				if (element === null) return void 0;
				engine.mount(element);
				return () => engine.unmount();
			}, [engine]);

			const hints = [];
			if (state.phase === "idle" || state.phase === "connecting") {
				hints.push(
					h(
						"div",
						{ className: "dswweb-hint", key: "loading" },
						h("span", { className: "dswweb-spinner" }),
						h("span", null, "正在打开 DeepSeek网页版…")
					)
				);
			} else if (state.phase === "unsupported") {
				hints.push(
					h(
						"div",
						{ className: "dswweb-hint", key: "unsupported" },
						h("span", { className: "dswweb-hintTitle" }, "内置浏览器需要 DSH 桌面版"),
						h("span", null, "当前页面无法嵌入该站点，请改在系统浏览器中打开。"),
						h("button", { type: "button", className: "dswweb-action", onClick: engine.openExternal }, "在系统浏览器中打开")
					)
				);
			} else if (state.phase === "failed") {
				hints.push(
					h(
						"div",
						{ className: "dswweb-hint", key: "failed" },
						h("span", { className: "dswweb-hintTitle" }, "内置浏览器启动失败"),
						h("span", null, "浏览器视图已被关闭，重新打开即可继续。"),
						h("button", { type: "button", className: "dswweb-action", onClick: engine.reload }, "重新打开")
					)
				);
			}

			return h(
				"div",
				{ className: "dswweb-root" },
				h("div", { className: "dswweb-inset", "data-window-drag": "true" }),
				h(
					"div",
					{ className: "dswweb-bar", "data-loading": state.loading ? "true" : "false" },
					h(ToolButton, { icon: "back", label: "后退", disabled: !state.canGoBack, onClick: engine.goBack }),
					h(ToolButton, { icon: "forward", label: "前进", disabled: !state.canGoForward, onClick: engine.goForward }),
					h(ToolButton, { icon: "reload", label: "刷新", onClick: engine.reload }),
					h(AddressField, { address: state.address, onSubmit: engine.navigate }),
					h(ToolButton, { icon: "external", label: "在系统浏览器中打开", onClick: engine.openExternal })
				),
				state.notice === void 0
					? null
					: h(
							"div",
							{ className: "dswweb-notice", role: "status" },
							h("span", { className: "dswweb-noticeText" }, state.notice),
							h("button", { type: "button", className: "dswweb-noticeClose", "aria-label": "关闭提示", onClick: engine.dismissNotice }, "✕")
						),
				h("div", { className: "dswweb-body" }, h("div", { className: "dswweb-stage", ref: host }), hints)
			);
		}

		/* ── plugin wiring ────────────────────────────────────────────────── */

		/** Services the sidebar registration and the panel need. */
		exports.inject = ["slots"];

		/**
		 * Contribute the navigation entry and the panel it opens.
		 * Order 20 keeps the row under 自动化任务 and above the More launcher.
		 * @param {object} ctx - Client root context.
		 */
		function apply(ctx) {
			installStyles();
			const engine = getEngine();
			ctx.effect(() => () => engine.dispose(), "dsh-deepseek-web: browser stage");

			ctx.slots.inject("sidebar.panellist", () =>
				ctx.slots.register({ name: "sidebar.panellist", id: PANEL_ID, order: 20, label: PANEL_LABEL }, WhaleMark)
			);
			ctx.slots.inject("main", () => ctx.slots.register({ name: "main", key: PANEL_ID }, () => h(Panel, { engine })));
		}

		exports.apply = apply;
		return module.exports;
	}
});
