# dsh-deepseek-web

用于 DeepSeek Harness（DSH）桌面端的本地插件包：在左侧导航栏（「自动化任务」与「更多」之间）新增 **DeepSeek网页版** 入口，直接打开独立浏览器视图访问 <https://chat.deepseek.com/>，不会新建或切换当前会话（Session）。

## 功能特性

- 在左侧栏注册 `sidebar.panellist`（`order: 20`，标签为 `DeepSeek网页版`，使用官方 `#4d6bfe` 鲸鱼图标）以及对应的 `main` 主面板插槽。
- 采用真正的 Chromium `<webview>` 访客视图而非 `iframe`：`chat.deepseek.com` 返回了 `content-security-policy: frame-ancestors 'none'`，普通 `iframe` 无法嵌入；桌面端主进程通过 `globalThis.dshDesktop.browser` 签发访客租约并放行 `<webview>`。
- 浏览器实例挂载在插件模块持有的固定舞台（`position: fixed`）中，不随 React 组件销毁而重建，因此切去别的会话再切回来时，页面、滚动位置和登录状态都会保留，仅在退出应用时销毁。
- 内置工具栏：后退、前进、刷新、地址栏（回车导航，纯域名自动补全 HTTPS，自由文本走 Bing 搜索）、在系统浏览器中打开。
- 在纯 Web 构建（桌面端浏览器 API 不可用）下自动降级为提示面板，引导用户改在系统浏览器中打开，而不是显示被拦截的空白 iframe。

## 布局说明

- 顶部留白条在 macOS 上使用 `--dsh-frame-top-clearance` 并带有 `data-window-drag`，可直接作为工具栏上方的窗口拖拽区域。
- 舞台容器每帧同步占位节点坐标，侧边栏展开/收起动画与窗口缩放时浏览器视图会平滑跟随，不会重新加载页面。

## 已知限制

- 访客分区由桌面端主进程按进程生命周期在内存中创建（`dsh-sidebar-browser-<uuid>`），Cookie 和本地存储不会持久化到重启之后；退出应用后需要重新登录，运行期间切换面板则保持登录。
- 主进程默认拒绝访客页面的权限请求、文件下载和原生弹窗；页面内的 `window.open` 会被重定向回当前面板内打开。
- 非桌面端（纯 Web）版本无法嵌入网页，仅支持跳转到系统浏览器打开。

## 安装与更新

以链接包（linked bundle）形式安装到 `desktop` 配置：

```text
plugin_manager install_bundle  link:/path/to/dsh-deepseek-web
```

也可在 DSH 桌面端通过「插件 → 添加插件」选择 `dsh-deepseek-web` 目录；安装后刷新窗口（macOS `Cmd+R` / Windows `Ctrl+R`）即可看到左侧栏入口。

客户端代码（`lib/client.js`）采用 `__ModuleLoader__` 格式编写。修改 `lib/client.js` 后，可在插件页开关一次该插件（或执行 `plugin_manager set_plugin include:deepseek-web`），或者直接刷新应用窗口使其重新拉取。
