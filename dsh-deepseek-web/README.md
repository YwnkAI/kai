# dsh-deepseek-web

A local DSH profile bundle that adds a **DeepSeek网页版** entry to the left
navigation (between *自动化任务* and *更多*) and opens a dedicated browser view
on <https://chat.deepseek.com/> — no Session is opened or switched to.

## What it does

- Registers `sidebar.panellist` (order 20, label `DeepSeek网页版`, official whale
  mark in `#4d6bfe`) and the matching `main` keyed slot.
- The panel is a real Chromium guest, not an iframe: `chat.deepseek.com` answers
  `content-security-policy: frame-ancestors 'none'`, so a frame can never show it.
  The Desktop Main process issues a guest lease through
  `globalThis.dshDesktop.browser`, and the `<webview>` is approved against it.
- The guest lives in a fixed stage owned by the plugin module rather than by
  React, so switching to a Session and back keeps the page, its scroll position
  and its login state. Only quitting the app tears it down.
- Toolbar: back, forward, reload, address field (`Enter` navigates, bare hosts
  get HTTPS, free text becomes a search), open in the system browser.
- Falls back to an explanatory panel when the browser API is unavailable (plain
  Web build) instead of rendering a blocked iframe.

## Layout notes

- The top strip uses `--dsh-frame-top-clearance` on macOS and is marked
  `data-window-drag`, so it doubles as the window drag band above the toolbar.
- The stage is `position: fixed` and mirrors the panel placeholder every frame;
  the sidebar width animation and window resizes therefore drag the guest along
  without reloading it.

## Known limits

- The guest partition is created by the Desktop Main process per process
  lifetime (`dsh-sidebar-browser-<uuid>`, in memory). Cookies and storage do not
  survive an app restart, so DeepSeek asks for a login again after quitting;
  while the app runs, the login is kept in memory and across panel switches.
- Guest permissions, downloads and native popups are denied by the Main process
  policy. `window.open` links from the page are routed back into the panel.
- Web (non-Desktop) builds cannot embed the site; the panel offers the system
  browser instead.

## Install / update

Installed into the `desktop` profile as a linked bundle:

```
plugin_manager install_bundle  link:/path/to/dsh-deepseek-web
```

The Client half is a hand-written bundle in the `__ModuleLoader__` format
(`lib/client.js`), because the packaged app ships prebuilt client bundles. After
editing `lib/client.js`, toggle the row off/on (插件页, or
`plugin_manager set_plugin include:deepseek-web`) so the page re-fetches it, or
reload the app window.
