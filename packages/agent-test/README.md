# Agent Test (内部工具包)

> 无真实模型、无 UI、无 API 费用的 Agent 底层能力与插件效果自动化测试工具。

## 目录
- `schemas/scenario.schema.json` — JSON Schema（schemaVersion=1）
- `src/scenario/` — 类型、验证器、加载器
- `fixtures/` — 示例场景（`.scenario.json`）
- `src/mock/` — Mock Model Engine（T02）
- `src/local-server/` — 本地 Mock API Server（T03，OpenAI Chat Completions + Anthropic Messages）
- `src/adapters/` — Agent Adapter（DSH dev）
- `src/runner/` — Execution Runner
- `src/verifier/` — Independent Verifier
- `tests/` — 自测（node:test，编译后 lib/ 运行）

## 快速开始
```bash
cd packages/agent-test
pnpm build   # 编译到 lib/
pnpm test    # 运行自测
```

设置 `AGENT_TEST_LOCALE=zh-CN` 可切换为简体中文提示，默认使用英文。

## 场景协议（v1）
字段完整列表见 `schemas/scenario.schema.json`。关键点：
- `requirements` 用语义能力标识（如 `tools.file.read`），由 Adapter 转为具体工具名
- `model.mode: scripted`：按 steps 顺序驱动模拟模型（emit toolCall/text，expect toolResult）
- `assertions` 为独立可观察断言（tool_execution_count、observed_tool_result、external_model_requests、file_exists、task_status）
- `seed` 固定随机种子，`repeats` 重复运行，`cleanup` 控制临时目录保留

## 被测对象（首期）
1. **DSH (delta 仓库 dev / origin/dev)** — `dsh --profile headless` 无 UI 入口，pi-ai 多协议适配器，profile YAML 可重定向 baseURL，Cordis 插件机制，JSONL 会话日志，三档沙箱
2. **Delta dev** — 同一 DSH 本体的 dev 分支行为

## 依赖治理
- 仅 Node 内置模块 + `typescript` dev 依赖（仓库锁文件统一）
- 不引入第三方运行时依赖（YAML 后续仅在治理批准时加入）

## 文档语言
- 代码/接口/机器字段/运行日志：英文
- 人读文档：简体中文