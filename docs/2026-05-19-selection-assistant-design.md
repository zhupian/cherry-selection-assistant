# 独立划词助手设计稿

## 目标

从 Cherry Studio 中抽离“划词助手”相关能力，重构为一个独立桌面软件。新软件采用：

- `Electron`：桌面壳、系统级选词监听、悬浮窗管理
- `Vue 3`：工具条窗口、结果窗口、基础设置页
- `Spring Boot`：动作编排、Prompt 生成、配置收敛、流式接口
- `LangChain4j`：模型调用与流式输出

本阶段优先实现可运行的 MVP，不追求一次性复刻 Cherry Studio 全量功能。
在进入功能实现前，先把当前仓库中的 `backed` 与 `my-vue-electron-app` 两套默认脚手架归位为 `backend` 与 `desktop`，避免错误目录继续扩散。
设置页交互优先复用现成产品思路，采用类似 AIA 的分区式布局，不重复设计一套新的配置形态。

## 范围

### 本阶段纳入

- 系统级选中文本监听
- 悬浮工具条
- 结果动作窗口
- 内置动作：
  - 翻译
  - 解释
  - 总结
  - 复制
  - 搜索
- 自定义 Prompt 动作的后端协议
- 内置 Prompt 动作的模板配置
- Spring Boot 提供统一动作执行入口
- LangChain4j 流式输出

### 本阶段暂不纳入

- Cherry Studio 完整助手体系
- 多会话历史与复杂消息块体系
- 知识库、MCP、联网搜索编排
- 多 Provider 图形化管理
- 完整主题系统与自定义 CSS

## 设计原则

### 后端优先

凡是既能在前端实现、也能在后端实现的能力，优先落到后端：

- 动作类型判定
- Prompt 拼装
- 语言目标选择
- 动作执行协议
- 模型调用与流式输出
- 基础错误归一化

这样前端只做：

- 展示
- 交互
- IPC
- 本地系统能力

### 抽离边界

直接复用 Cherry Studio 的只有“系统监听与悬浮窗思路”，不直接复用其消息、Redux、助手、话题、翻译历史等耦合层。

### 目录先归位

当前仓库实际目录与设计目标不一致：

- 当前后端目录是 `backed`
- 当前桌面端目录是 `my-vue-electron-app`

这两者都属于初始化脚手架命名，不适合继续承载正式实现。
因此首个工程动作不是加功能，而是完成目录、构建脚本、包名与启动入口归位：

- `backed` -> `backend`
- `my-vue-electron-app` -> `desktop`

后续所有实现、测试、文档与命令都统一以 `backend` 和 `desktop` 为准。

## 总体架构

```text
desktop/electron(main)
  ├─ SelectionService
  ├─ ToolbarWindow
  ├─ ActionWindow
  ├─ BackendProcessManager
  ├─ preload IPC
  └─ backend address resolver

desktop/vue(renderer)
  ├─ toolbar-app
  ├─ action-app
  ├─ settings-app
  └─ api/ipc client

backend/spring-boot
  ├─ SelectionActionController
  ├─ SelectionActionService
  ├─ ActionPromptFactory
  ├─ LangChain4jModelFactory
  ├─ StreamingActionExecutor
  └─ 配置与健康检查
```

## 数据流

1. 用户在任意应用中选中文本。
2. `selection-hook` 在 Electron 主进程捕获选区信息。
3. 主进程计算工具条位置并展示 `toolbar` 窗口。
4. 用户点击动作。
5. 主进程打开 `action` 窗口，并把选中文本与动作类型传给 Vue。
6. 主进程先探测本地 Spring Boot 健康状态；未启动时自动拉起 backend。
7. Vue 通过 preload IPC 获取 backend 地址，再调用本地 Spring Boot：
   - 非流式：普通 JSON
   - 流式：`text/event-stream`
8. Spring Boot 根据动作类型生成 Prompt，调用 LangChain4j。
9. LangChain4j 按 token 流式返回。
10. Vue 实时渲染结果。

## 后端接口设计

### `POST /api/v1/actions/execute`

用于非流式动作执行，主要给简单联调和未来批处理使用。

请求体：

```json
{
  "actionType": "translate",
  "selectedText": "Hello world",
  "targetLanguage": "zh-CN",
  "customPrompt": null,
  "promptTemplate": "请将下面的文本翻译为 {{language}}，保持原意准确、表达自然。\n\n原文：\n{{text}}"
}
```

### `POST /api/v1/actions/stream`

用于流式动作执行，返回 `text/event-stream`。

事件流：

- `start`
- `delta`
- `complete`
- `error`

### `GET /api/v1/health`

用于 Electron 启动后探活。

## 动作策略

### 内置动作

- `translate`：翻译到目标语言
- `explain`：解释选中文本含义与上下文
- `summary`：摘要整理
- `copy`：纯前端动作，不走后端
- `search`：纯前端动作，不走后端

对于 `translate / explain / summary`，前端会把当前配置的 `promptTemplate` 一并传给后端。
后端优先使用显式传入的模板；未传时再回退到服务端默认模板。

### 自定义动作

前端传 `customPrompt` 给后端。

后端统一使用模板：

```text
用户选中文本：
{{selectedText}}

执行指令：
{{customPrompt}}
```

## 配置模型

首版只支持 DeepSeek 兼容接口配置，降低复杂度：

- `baseUrl`
- `apiKey`
- `modelName`
- `temperature`

底层仍通过 LangChain4j 的 OpenAI 兼容方式接入，但产品层只暴露 DeepSeek 配置，不在本阶段扩展多 Provider。

## 本地存储

桌面端本地保存：

- 触发模式
- 工具条动作列表
- 目标语言
- 后端地址
- `DeepSeek API Key / model / temperature`
- `translate / explain / summary` 的 Prompt 模板

首版使用 JSON 配置文件，不引入数据库。
配置文件由 Electron 主进程统一读写，保存到 `userData/selection-assistant/settings.json`，并通过 IPC 广播给各 renderer 窗口。

## 本地发布包

当前交付形态补了一层“本地运行包”，用于快速联调和本机试用，不额外引入安装器链路。

- 生成命令：`desktop/npm run bundle:local`
- 输出目录：`release/selection-assistant-local`
- 目录结构：
  - `backend/`：Spring Boot 打包后的可执行 jar
  - `desktop/`：`dist`、`dist-electron`、运行时 `node_modules`
  - `start-selection-assistant.cmd`
  - `start-selection-assistant.sh`
- 运行前置：
  - `Java 17+`
  - `Node.js 22+`

桌面端在这个运行包里仍按“开发态相对路径”解析 backend。
也就是从 `desktop/dist-electron/electron/main.js` 回退到同级运行包根目录下的 `backend`，这样不需要额外改 Electron 主进程的路径逻辑。

## UI 草图

### 工具条

```text
+------------------------------------------------------------------+
| logo | 翻译 | 解释 | 总结 | 自定义 | 搜索 | 复制                |
|------------------------------------------------------------------|
| 自定义提示词：[___________________________] [取消] [发送]        |
+------------------------------------------------------------------+
```

### 结果窗

```text
+------------------------------------------------------+
| 翻译                                      [置顶][X]  |
+------------------------------------------------------+
| 原文：                                               |
| Hello world                                          |
|------------------------------------------------------|
| 结果：                                               |
| 你好，世界                                           |
|                                                      |
| [流式输出中...]                                      |
+------------------------------------------------------+
```

## 风险

### 技术风险

- `selection-hook` 在 Wayland/macOS 全屏下兼容性复杂
- Spring Boot 子进程的生命周期管理要处理好，尤其是 Windows 下的进程回收
- 流式输出要兼容 Electron + Vue 渲染刷新

### 复杂度风险

如果一开始就试图复刻 Cherry Studio 完整设置页、助手体系、历史记录，项目会立刻失控。

因此本阶段坚持：

- 先做独立可跑
- 再补功能
- 不复制 Cherry 的消息系统

## 实施顺序

1. 文档与计划
2. 目录与脚手架归位
3. Spring Boot 后端骨架
4. 后端动作协议与 Prompt 工厂
5. Electron 主进程与选择监听骨架
6. Vue 工具条与结果窗
7. 本地前后端最小闭环
