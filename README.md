# Selection Assistant Desktop

## 目录说明

- `electron/`：Electron 主进程与 preload 入口
- `src/main/`：桌面端主进程服务
- `src/renderer/toolbar/`：划词工具条窗口
- `src/renderer/action/`：动作结果窗口
- `src/renderer/settings/`：设置窗口
- `src/shared/`：前后端共用类型与纯函数

## 开发命令

```bash
npm install
```

```bash
npm run dev
```

```bash
npm run dev:renderer
```

```bash
npm run dev:electron
```

`npm run dev` 会先拉起 Vite，再自动拉起 Electron。
桌面端启动后会先探测 backend 健康状态；如果本地后端未启动，会优先尝试运行可执行 jar，找不到 jar 时再回退到 `mvnw.cmd spring-boot:run`。

## 当前设置页能力

- 可配置 `backend` 地址
- 可配置默认目标语言
- 可配置 `DeepSeek API Key / model / temperature`
- 可配置工具条动作开关
- 可配置 `translate / explain / summary` 的提示词模板
- `custom` 动作默认显示在工具条中，可直接输入自定义提示词后发起
- 设置页采用分区式布局：`API` / `划词` / `动作`
- 结果窗口支持 `置顶 / 重试 / 复制结果`
- 结果窗口支持 `追问`，内部复用现有 `custom` 动作协议
- 设置保存后会立即广播给 `toolbar` 和 `action` 窗口

## 验证命令

```bash
npm test
```

```bash
npm run build
```

```bash
npm run bundle:local
```

`npm run bundle:local` 会先构建 `backend jar` 和 `desktop`，再生成一个本地运行包到 `../release/selection-assistant-local`。

## 当前约束

- 桌面端通过主进程统一管理 backend 地址，默认使用 `http://127.0.0.1:8080`
- 如需覆盖本地后端地址，可在启动 Electron 前设置 `SELECTION_ASSISTANT_BACKEND_BASE_URL`
- 当前只会自动托管默认本地 backend 地址；如果改成其它地址，桌面端不会自动拉起远端或自定义端口服务
- 当使用默认本地 backend 时，保存 `DeepSeek` 配置后会重建托管进程并应用新的环境变量
- 打包态 backend 目录默认解析为 `process.resourcesPath/backend`
- 运行时会把 Electron 的 `userData` 和 `sessionData` 放到独立目录 `AppData/Roaming/cherry-selection-assistant`
- 本地设置文件保存于 Electron `userData/selection-assistant/settings.json`
- `copy`、`search` 由主进程直接处理
- `translate`、`explain`、`summary`、`custom` 走 Spring Boot SSE 接口
- 内置提示词模板支持 `{{text}}`、`{{language}}` 两个变量
- 应用菜单提供 `打开设置` 入口，关闭设置页后仍可重新打开
- Windows / Linux 默认不显示顶层菜单栏，避免出现默认 `Electron / 窗口` 菜单
- 本地运行包不是安装器，当前仍要求本机具备 `Java 17+` 和 `Node.js 22+`
