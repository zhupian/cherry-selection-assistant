# Selection Assistant Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox syntax for tracking.

**Goal:** 构建一个独立的划词助手 MVP，完成目录归位、系统选词、悬浮工具条、动作结果窗和 Spring Boot + LangChain4j 后端闭环，并补一个本地可运行发布包。

**Architecture:** 现有正式实现统一落在 `backend` 与 `desktop`。桌面端承载系统监听、悬浮窗和交互，后端承载动作协议、Prompt 生成、流式模型调用和错误归一化。前后端通过本地 HTTP/SSE 通信，桌面端主进程负责 backend 探活与本地子进程托管，renderer 不再硬编码 backend 地址。

**Tech Stack:** Electron、Vue 3、Vite、TypeScript、Spring Boot、LangChain4j、Maven、selection-hook、DeepSeek 兼容接口

---

### Task 1: 目录归位与脚手架纠偏

**Files:**
- Modify: `D:\\practise\\cherry-selection-assistant\\docs\\2026-05-19-selection-assistant-design.md`
- Modify: `D:\\practise\\cherry-selection-assistant\\docs\\2026-05-19-selection-assistant-plan.md`
- Create: `D:\\practise\\cherry-selection-assistant\\backend`
- Create: `D:\\practise\\cherry-selection-assistant\\desktop`

- [x] **Step 1: 更新设计与计划文档**

写清楚目录归位方案、DeepSeek-only 约束和后续统一路径。

- [x] **Step 2: 完成正式目录落位**

当前正式实现已经全部落在 `backend` 和 `desktop`；旧脚手架残留目录仍在，尚未做最终清理。

- [x] **Step 3: 校正脚手架元信息**

修正包名、应用名、启动入口与 README 中的旧脚手架命名。

### Task 2: 后端动作协议与 Prompt 工厂

- [x] **Step 1: 先写 failing test**
- [x] **Step 2: 运行测试确认失败**
- [x] **Step 3: 实现最小 Prompt 工厂**
- [x] **Step 4: 再跑测试确认通过**

当前已完成：

- `translate / explain / summary / custom` Prompt 生成
- `promptTemplate` 显式覆盖
- 后端默认中文模板回退

### Task 3: 后端流式接口

- [x] **Step 1: 先写 controller test**
- [x] **Step 2: 运行测试确认失败**
- [x] **Step 3: 实现最小 controller 与 service 接口**
- [x] **Step 4: 再跑测试确认通过**

当前已完成：

- `/api/v1/health`
- `/api/v1/actions/execute`
- `/api/v1/actions/stream`
- `SseEmitter` 事件流协议

### Task 4: LangChain4j 与 DeepSeek 兼容接入

- [x] **Step 1: 先写 failing test**
- [x] **Step 2: 运行测试确认失败**
- [x] **Step 3: 实现 DeepSeek 兼容配置与流式执行**
- [x] **Step 4: 再跑测试确认通过**

当前已完成：

- `DeepSeek API Key / model / temperature`
- LangChain4j OpenAI-compatible 接入
- 流式 token 输出

### Task 5: Electron 主进程骨架

- [x] **Step 1: 先写纯函数 failing test**
- [x] **Step 2: 运行测试确认失败**
- [x] **Step 3: 建主进程最小骨架**
- [x] **Step 4: 再跑测试确认通过**

当前已完成：

- `SelectionService`
- 多窗口 `toolbar / action / settings`
- `preload` IPC
- backend 自动托管
- 应用菜单重新打开设置页

### Task 6: Vue 工具条与结果窗

- [x] **Step 1: 先写 failing test**
- [x] **Step 2: 运行测试确认失败**
- [x] **Step 3: 实现最小工具条和结果窗**
- [x] **Step 4: 再跑测试确认通过**

当前已完成：

- AIA 风格设置页
- 工具条动作开关
- `translate / explain / summary` 提示词模板编辑
- `custom` 内联输入
- 结果窗 `置顶 / 重试 / 复制结果 / 追问`

### Task 7: 本地联调

- [x] **Step 1: 启动后端**

桌面端默认会自动拉起 backend；如需单独排查后端，可手动运行 `mvn spring-boot:run`。

- [x] **Step 2: 启动桌面端**

当前已补成 `npm run dev` 一键拉起，也保留 `npm run dev:renderer` + `npm run dev:electron`。

- [ ] **Step 3: 手动验证最小闭环**

还没补的人工验证：

- 系统划词
- 打开工具条
- 点翻译或自定义
- 结果窗出现并看到流式输出

- [x] **Step 4: 记录已知缺口**

当前已知缺口：

- Wayland 兼容
- macOS 权限
- GUI 全链路人工验证尚未补完
- 旧脚手架残留目录尚未清理

### Task 8: 本地运行包

**Files:**
- Create: `D:\\practise\\cherry-selection-assistant\\desktop\\tools\\release-support.mjs`
- Create: `D:\\practise\\cherry-selection-assistant\\desktop\\tools\\release.mjs`
- Modify: `D:\\practise\\cherry-selection-assistant\\desktop\\package.json`
- Modify: `D:\\practise\\cherry-selection-assistant\\desktop\\README.md`
- Modify: `D:\\practise\\cherry-selection-assistant\\docs\\2026-05-19-selection-assistant-design.md`

- [x] **Step 1: 先写 failing test**

覆盖：发布目录解析、启动脚本内容、`node_modules` 复制过滤、后端 jar 发现逻辑、运行包说明文案。

- [x] **Step 2: 运行测试确认失败**

Run: `npm test -- release-support.test.mjs release.test.mjs`

- [x] **Step 3: 实现本地运行包脚本**

实现 `npm run bundle:local`，自动构建 backend 和 desktop，并生成 `release/selection-assistant-local`。

- [x] **Step 4: 再跑验证确认通过**

已验证：

- `npm test`
- `npm run build`
- `npm run bundle:local`
