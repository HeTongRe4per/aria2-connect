# Aria2 Connect

[English](README.md) · **简体中文**

将浏览器下载和媒体直链交给 aria2。Aria2 Connect 是一款面向 Chrome、Edge 和 Firefox 的 Manifest V3 扩展，通过 `http://主机:端口/jsonrpc` 连接你选择的 aria2 服务器。

> 使用前，请启动已启用 RPC 的 aria2。扩展默认连接 `127.0.0.1:6800`。如使用自定义 RPC 端口，请在扩展的「连接」设置中填写。

## 功能与特性

- **下载接管**。将符合条件的浏览器下载发送给 aria2，支持按站点、文件扩展名和最小文件大小筛选。按住 Alt 点击链接，可临时使用浏览器下载。
- **站点规则**。支持 `*.example.com` 等主机名通配模式，可为站点设置始终接管、始终跳过或沿用全局设置。
- **右键下载、磁力和种子**。右键点击链接、图片、音频或视频，可发送给 aria2。扩展也支持磁力链接和种子 URL，种子的处理方式由 aria2 设置决定。
- **多服务器与逐次代理选择**。可保存多个 aria2 服务器，并为每台服务器单独配置 HTTP 代理。提交下载前，在弹窗中选择服务器和是否使用代理。
- **下载面板**。查看全部主机或单台主机的实时速度和任务进度，按状态筛选任务，并在列表中管理下载。
- **工具栏角标与完成通知**。角标汇总所有已配置服务器正在下载的任务数。新完成的任务会触发带任务名称的系统通知。首次连接每台服务器时，已有的完成任务会作为基线。
- **网页媒体嗅探**。通过「嗅探」标签、侧栏或独立页面查看发现的音视频地址，预览浏览器可播放的资源，并下载媒体直链。也可识别 HLS、DASH 播放列表供查看和预览。
- **重复下载提醒与下载栏控制**。跳过重复请求时可发出通知。Chromium 浏览器可在设置中隐藏原生下载栏。
- **外观与语言**。支持跟随系统、浅色和深色模式，以及 10 套 Material You 配色。「跟随系统」会随浏览器报告的深浅偏好实时更新已打开的扩展页面，工具栏下载图标也能切换颜色。界面覆盖 27 种语言。
- **诊断与设置备份**。本地诊断日志会记录下载处理结果，支持脱敏、按级别筛选、限制记录数量和导出。扩展设置支持导入与导出。

## 安装

### 从 Firefox 附加组件商店安装

使用 Firefox 打开 [Aria2 Connect 商店页面](https://addons.mozilla.org/zh-CN/firefox/addon/aria2-connect/)，点击「添加到 Firefox」，按提示完成安装。

### 从构建压缩包安装

如果已取得构建包，解压对应浏览器的 ZIP，再按下方步骤加载。版本 `0.1.0` 的文件名为 `rayburst-connect-0.1.0-chromium-mv3.zip` 和 `rayburst-connect-0.1.0-firefox-mv3.zip`，压缩包沿用项目现有的构建包名。

### 从源码构建

在项目目录中安装锁定的依赖，然后按浏览器选择构建命令：

```bash
pnpm install --frozen-lockfile

# Chrome / Edge
pnpm build

# Firefox
pnpm build:firefox
```

如果 Windows PowerShell 找不到 `pnpm`，可用 Node.js 自带的 `npx.cmd` 运行指定版本：

```powershell
npx.cmd --yes pnpm@10.34.1 install --frozen-lockfile
npx.cmd --yes pnpm@10.34.1 run build:firefox
```

**Chrome / Edge（Chromium 132 或更新版本）**

1. 打开 `chrome://extensions` 或 `edge://extensions`。
2. 开启「开发者模式」。
3. 点击「加载已解压的扩展程序」，选择 `.output/chromium-mv3` 或解压后的 Chromium 构建目录。

**Firefox 140 或更新版本**

1. 打开 `about:debugging#/runtime/this-firefox`。
2. 点击「临时载入附加组件」。
3. 选择 `.output/firefox-mv3/manifest.json` 或解压后的 Firefox 构建目录中的 `manifest.json`。

重新构建后，可在扩展管理页面重新载入。Firefox 重启后需重新临时载入扩展。

## 配置

1. 在 aria2 配置中启用 `enable-rpc=true`，确认 `rpc-listen-port` 和 `rpc-secret` 的值。
2. 打开扩展的「连接」设置，输入默认服务器的主机、端口和 RPC 密钥，测试连接并保存。
3. 点击「添加服务器」可增加其他端点，并为每台服务器填写可选的 HTTP 代理。对于远程 aria2，`http://127.0.0.1:7890` 指的是那台服务器自己的代理。
4. 发起下载，在确认窗口选择服务器。如果服务器配置了代理，并且当前下载类型支持代理，可勾选「使用 HTTP 代理」。

## 使用方式

1. 在「连接」设置中可为主机填写别名，例如「本机」或「NAS」。提交下载时，在确认窗口选择目标主机。
2. 点击工具栏中的 Aria2 Connect 图标，打开「下载」页。配置多台主机后，左上角默认显示「全部主机」。选择某台主机的别名或地址，即可查看它的速度和任务进度。
3. 在「活跃」页点击「全部暂停下载」，或在「等待」页点击「全部继续下载」恢复已暂停的任务。批量操作作用于当前选中的主机范围。
4. 在「完成」页点击已完成任务右侧的「×」，即可删除该条下载记录，已下载的文件会保留。

在 Firefox 中，如需在独立标签页查看下载列表，可复制扩展设置页的地址，在新标签页粘贴，将末尾的 `options.html` 改为 `popup.html` 后打开。

## 常见问题

### 关闭确认窗口后会怎样？

对于被接管的浏览器下载，关闭窗口或 25 秒内未确认，浏览器会继续原下载。如果 aria2 在确认接收前拒绝提交，浏览器也可以恢复下载。aria2 接收并排入任务后，后续下载失败会显示在 aria2 任务列表中。

### 代理适用于哪些下载？

代理按任务应用于所选 aria2 服务器上的 HTTP、HTTPS 或 FTP 下载。浏览器代理和扩展的 JSON-RPC 连接各自使用原有设置。此选项不适用于 BitTorrent 对等连接和 SFTP。

### 可以下载 HLS、DASH 流吗？

扩展可以发现播放列表地址并预览兼容的资源，也可以将直链文件交给 aria2。HLS、DASH 流处理、音轨合并和浏览器录制需要独立的媒体引擎。

### 为什么需要网站访问权限？

扩展通过识别网页请求和媒体来源来接管符合条件的下载，并发现可下载的资源。提交任务时，扩展把选中的 URL 和支持的请求信息发送到指定的 aria2 端点，其中省略 Cookie 和认证请求头。媒体预览会直接请求资源来源。远程 RPC 使用 HTTP。

## 开发

### 环境要求

- [Node.js](https://nodejs.org/) `>=24.16.0 <27`
- [pnpm](https://pnpm.io/) `10.34.1`（项目锁定版本）
- 已启用 JSON-RPC 的 aria2

### 本地开发

```bash
pnpm install --frozen-lockfile
pnpm dev          # 启动 Chromium 开发环境，支持热更新
pnpm dev:firefox  # 启动 Firefox 开发环境，支持热更新
pnpm build        # 生成 Chromium 构建
pnpm zip          # 将 Chromium 构建打包成 ZIP
```

### 项目结构

```text
aria2-connect/
├── entrypoints/
│   ├── background.ts    # 下载接管与后台事件处理
│   ├── content.ts       # 协议链接、媒体发现和播放器控制
│   ├── download-route/  # 服务器与代理确认窗口
│   ├── toolbar-theme/   # Chromium 工具栏主题监听
│   ├── media/App.vue    # 侧栏和独立媒体页面
│   ├── popup/App.vue    # 下载面板与嗅探标签
│   └── options/App.vue  # 扩展设置页
├── lib/
│   ├── api.ts           # aria2 JSON-RPC 客户端与错误处理
│   ├── schema.ts        # 类型、数据校验和默认值
│   ├── storage.ts       # 扩展本地存储
│   ├── diagnostics.ts   # 脱敏诊断日志
│   ├── download/        # 下载接管、任务路由、角标和完成通知
│   └── media/           # 媒体发现、目录、预览和直链下载
├── shared/              # 主题、国际化和共享界面组件
├── __tests__/           # 单元测试和集成测试
├── public/_locales/     # 扩展语言包
└── .github/workflows/   # CI 和发布工作流
```

### 常用命令

| 命令                 | 用途                                       |
| -------------------- | ------------------------------------------ |
| `pnpm dev`           | 启动 Chromium 开发环境                     |
| `pnpm dev:firefox`   | 启动 Firefox 开发环境                      |
| `pnpm build`         | 构建到 `.output/chromium-mv3/`             |
| `pnpm build:firefox` | 构建到 `.output/firefox-mv3/`              |
| `pnpm zip`           | 打包 Chromium 版本                         |
| `pnpm zip:firefox`   | 打包 Firefox 版本                          |
| `pnpm zip:all`       | 同时打包 Chromium 和 Firefox 版本          |
| `pnpm test`          | 运行单元测试和集成测试                     |
| `pnpm test:watch`    | 以监听模式运行测试                         |
| `pnpm compile`       | 对扩展和端到端测试执行 TypeScript 类型检查 |
| `pnpm lint`          | 运行 ESLint                                |
| `pnpm lint:i18n`     | 检查各语言包的翻译键是否一致               |
| `pnpm format`        | 使用 Prettier 格式化文件                   |
| `pnpm format:check`  | 检查格式                                   |

### 测试

项目使用 Vitest，并通过 WXT 的 `fakeBrowser` 模拟扩展 API。提交前可运行：

```bash
pnpm format:check && pnpm lint && pnpm compile && pnpm test && pnpm build
```

### 测试站点

在项目目录启动静态测试站点：

```bash
npx serve test-site -p 3001
```

可用测试页验证直链、种子 URL、磁力链接以及 `blob:`、`data:` 等浏览器内部链接的处理方式。

## 参与贡献

欢迎提交 Issue 和 Pull Request。请先 Fork 仓库，在独立分支中完成修改，运行格式检查、类型检查和测试，然后将分支推送到你的 Fork 并发起 Pull Request。

## 赞助

[支持上游项目作者](https://github.com/AnInsomniacy/AnInsomniacy/blob/main/SPONSOR.md)。

## 致谢

Aria2 Connect 基于 [Rayburst Connect](https://github.com/AnInsomniacy/rayburst-connect)。OpenAI Codex 协助了 aria2 集成和后续扩展改动。

## 许可协议

[MIT](LICENSE)
