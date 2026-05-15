# No996 Autopic 架构说明

No996 Autopic 是一个本地优先的内容选题 Agent。当前阶段重点是搭建前后端架构、核心契约和可扩展入口，而不是实现真实社交平台爬取或生产级大模型调用。

## 总体目标

- 使用同一套核心能力支撑桌面 UI、CLI、MCP 和可选 HTTP API。
- 支持完整流程：采集信号 -> 本地存储 -> 分析选题 -> 编号选择 -> 生成短视频或图文内容 -> 导出。
- 社交平台接入保持合规，抖音、小红书等先保留官方授权、手动导入或链接解析扩展点。
- 保持前端模块清晰，方便后续新增平台、页面和功能。
- 支持 Windows 与 macOS 桌面打包。

## 前后端架构

```mermaid
flowchart LR
  UI["React/Vite 前端"] --> IPC["Electron preload + IPC"]
  CLI["autopic CLI"] --> Core["AutopicAgent Core"]
  MCP["MCP stdio server"] --> Core
  HTTP["本地 HTTP API"] --> Core
  IPC --> Core
  Core --> Collectors["CollectorRegistry"]
  Core --> Storage["LocalFileStorageAdapter"]
  Core --> AI["文本/图像模型 Provider"]
  Core --> Exporters["导出 Adapter"]
  Storage --> Disk["AUTOPIC_HOME 或 Electron userData"]
```

## 前端结构

前端代码位于 `src/renderer`：

- `App.tsx`：应用顶层状态，负责 Agent、工作台、设置、个人中心之间的切换。
- `components/ui`：通用 UI，如图标、选择框、流水线进度。
- `features/agent`：Agent 消息流和一体化 Composer，包含上传图片/文件、采集源、模型切换。
- `features/dashboard`：采集感知、分析选题、内容生成、监控互动、复盘报告。
- `features/settings`：基本设置、社交媒体设置、大模型设置、语音设置。
- `features/profile`：用户资料与资源消耗展示。
- `lib/constants.ts`：主题、语言、用户等级、模型、平台选项等跨模块常量。
- `types.ts`：前端 UI 类型。

根目录 `demo.tsx` 只保留兼容导出：

```ts
export { default } from './src/renderer/App';
```

## 后端核心模块

- `src/shared/contracts.ts`：Zod schema 和共享类型，是 CLI、MCP、HTTP、Electron 与核心流水线的契约边界。
- `src/core/pipeline.ts`：`AutopicAgent` 编排选题研究、内容生成和导出。
- `src/core/collectors`：平台采集器接口和注册表。
- `src/core/storage`：本地 JSON 文件存储适配器。
- `src/core/ai`：文本模型和图像模型 Provider 接口。
- `src/core/exporters`：JSON、Markdown、本地导出和后续第三方导出适配器。
- `src/cli`：命令行入口。
- `src/core/mcpServer.ts`：MCP 工具入口。
- `src/core/httpServer.ts`：可选本地 HTTP API。
- `src/electron`：桌面应用 main/preload 框架。

## 数据流

1. 用户从前端、CLI、MCP 或 HTTP 发起 `research`。
2. 请求通过共享契约校验为 `AgentRunRequest`。
3. `CollectorRegistry` 根据数据源选择对应采集器。
4. 采集结果进入 `TextModelProvider.generateTopics`，生成编号选题。
5. `LocalFileStorageAdapter` 保存运行结果并记录最近一次运行。
6. 用户调用 `create` 并传入选题编号。
7. 文本模型生成短视频脚本或图文草稿。
8. 用户调用 `export` 导出 JSON 或 Markdown。

## 本地存储

存储根目录按以下顺序解析：

1. `AUTOPIC_HOME`
2. Electron `app.getPath('userData')/autopic-data`
3. CLI fallback `~/.autopic`

运行数据结构：

```text
runs/
  run_.../
    run.json
    export_....json
    export_....md
latest-run.txt
```

## 平台扩展架构

新增平台时不要把逻辑写死在页面里，按以下层次扩展：

1. 契约层：在 `DataSourceSchema` 增加平台枚举。
2. 采集层：实现 `Collector`，通过 `canCollect` 声明支持的平台。
3. 注册层：把采集器加入 `CollectorRegistry`。
4. 前端层：在 `lib/constants.ts` 增加平台选项，并在社交媒体设置页补授权或配置入口。
5. 导出/发布层：如果平台支持发布或数据回写，新增对应 Adapter，不影响已有采集器。

默认策略：第一阶段只允许官方 API、用户授权、手动导入、公开链接解析等合规方式。

## 前端扩展规范

- 新增业务页面放在 `features/<domain>`。
- 多个功能共用的 UI 放在 `components/ui`。
- 跨模块常量放在 `lib/constants.ts`。
- 前端 UI 类型放在 `types.ts`。
- `App.tsx` 只保留全局状态和顶层路由，不放具体业务实现。
- 设置页新增能力时优先以 tab 或 tab 内 section 扩展。

## 当前限制

- 社交平台采集、大模型调用、飞书写入均为占位或 mock。
- Electron IPC 已预留结构，但前端当前仍以原型交互为主。
- 真实平台授权、队列调度、任务重试和监控需要在后续阶段补齐。
