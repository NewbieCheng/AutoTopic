# Autopic Agent 使用指南

Autopic Agent 面向内容创作者和运营团队，用于把平台趋势、评论信号和业务信息转成可编号选择的选题，再生成短视频脚本或图文草稿。

## 当前阶段能力

当前实现是第一阶段框架，核心行为仍为 mock 和占位实现：

- 支持从配置的数据源收集合规占位数据。
- 每次运行都会保存到本地运行目录。
- 根据输入主题生成 3 个编号选题。
- 支持用户选择选题编号，例如 `1`、`2`、`3`。
- 支持生成短视频脚本或图文草稿。
- 支持导出 JSON 或 Markdown。
- 小红书、抖音等社交平台目前只保留合规接入扩展点，不绕过登录、授权或平台风控。

## Agent 工作流

1. 选题研究 `research`
   - 输入：主题 prompt、可选业务信息、可选数据源。
   - 输出：`runId`、采集内容、编号选题、本地运行记录。

2. 内容生成 `create`
   - 输入：选题编号、业务上下文、可选运行 ID、内容格式。
   - 输出：带选中选题和草稿内容的更新运行结果。

3. 结果导出 `export`
   - 输入：可选运行 ID、导出格式、导出目标。
   - 输出：本地导出产物路径或后续扩展目标结果。

## CLI 使用

运行选题研究：

```bash
autopic research -p "最近适合做 AI 办公效率的内容方向" -s 小红书 抖音
```

兼容别名：

```bash
autopic run -p "最近适合做 AI 办公效率的内容方向"
```

根据编号生成短视频脚本：

```bash
autopic create --topic 1 --business "面向职场人的效率工具" --format short-video
```

生成图文内容：

```bash
autopic create --topic 2 --business "个人 IP 咨询服务" --format image-post
```

导出最近一次运行：

```bash
autopic export --format markdown
```

启动 MCP：

```bash
autopic mcp
```

启动本地 HTTP API：

```bash
autopic serve --host 127.0.0.1 --port 4766
```

## MCP 工具

- `autopic.research`：收集占位数据并生成编号选题。
- `autopic.create`：根据选题编号和业务信息生成内容草稿。
- `autopic.export`：导出指定运行或最近一次运行。

## 前端协作方式

桌面前端位于 `src/renderer`，已经按功能拆分：

- `components/ui`：通用 UI 组件。
- `features/agent`：Agent 对话和 Composer 输入框。
- `features/dashboard`：内容工作台。
- `features/settings`：系统设置、多平台授权、大模型、语音和主题语言设置。
- `features/profile`：个人中心。
- `lib/constants.ts`：主题、语言、用户等级、模型和平台选项。

新增前端功能时优先放到对应 `features/*`，只有跨功能复用的组件才进入 `components/ui`。

## 平台扩展约定

新增平台时遵循同一条链路：

1. 在 `src/shared/contracts.ts` 的 `DataSourceSchema` 中增加平台类型。
2. 在 `src/core/collectors` 中实现新的 `Collector`。
3. 在 `CollectorRegistry` 中注册采集器。
4. 在前端平台配置和采集源选项中增加入口。
5. 若平台需要授权，在设置页的社交媒体设置中增加授权状态和配置项。

第一阶段默认只接官方授权、手动导入、公开链接解析等合规方式。
