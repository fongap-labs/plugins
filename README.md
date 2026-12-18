<div align="center">

# Delta / DeepSeek Harness 共用插件

为 Delta 与 DeepSeek Harness 提供独立、可组合的 Cordis 插件：Delta UI、Delta Code 与 Delta Suite。

[![CI](https://img.shields.io/github/actions/workflow/status/fongap-labs/plugins/ci.yml?style=flat-square&labelColor=1B2A41&label=CI)](https://github.com/fongap-labs/plugins/actions/workflows/ci.yml) [![License](https://img.shields.io/badge/License-MIT-0969DA?style=flat-square&labelColor=1B2A41)](LICENSE)

[快速开始](#快速开始) · [系统架构](#系统架构) · [文档导航](#文档导航) · [安全策略](docs/SECURITY.md)

</div>

## 项目定位

本仓库是 Delta 与 DeepSeek Harness 共用插件的 monorepo，包含 **Delta UI、Delta Code、Delta Suite 三个相互独立的插件项目**。它们共享仓库和构建入口，但各自拥有独立包名、插件入口、运行时生命周期、功能范围和发布边界；不是整合式客户端，也不提供第二套 Agent 运行时。

| 职责 | 原则 |
|---|---|
| 插件产品 | Delta UI、Delta Code、Delta Suite 可分别安装、构建、启停与验收，互不依赖 |
| 宿主边界 | 只使用 Host 公开合同；不修改 app.asar、宿主源码、原生语言资源或权限实现 |
| 共享基础 | `shared` 只提供无产品状态的通用工具与安全封装，不持有业务授权决策 |
| 功能扩展 | 每个模块独立声明宿主依赖、配置与本地化、生命周期和失败回退；能力未接通时不注册设置页 |
| 就绪状态 | 以 `projects/<product>/feature-readiness.json` 为准，不把目标设计视为实际交付 |
| 集中治理 | CI、发布和任务执行由 Action Worker 统一负责；本仓库不新增独立 CI Runner |

早期实验性自建网页、Host 路由和专属服务已从源码移除，不再提供 `/dsh-ui-delta/app`；旧 `dsh-ui-delta` / `dsh-theme-delta` 开发目录亦已移除。当前产品身份为 `delta-ui`、`delta-code` 和 `delta-suite`；旧版 Git Tag、Release、npm 包与历史记录不改写，新旧插件不应同时加载。安装新插件前应停用旧插件，并先在隔离 Profile 中验收。

## 系统架构

```mermaid
flowchart LR
    Host["DeepSeek Harness / Delta"] -->|"公开 Host 合同"| Core
    subgraph Core["插件信任边界：不越权访问宿主"]
        direction TB
        UI["Delta UI"]
        Code["Delta Code"]
        Suite["Delta Suite"]
        Shared["Shared"]
    end
    Core -->|"注册、设置、适配"| Host
```

详细说明见[系统架构文档](docs/ARCHITECTURE.md)。

## 快速开始

### 开始使用

1. 从 [GitHub Releases](https://github.com/fongap-labs/plugins/releases) 获取目标插件的发布产物（ZIP 或 npm tarball）。
2. 通过 Harness 插件管理器或安装命令安装并启用，安装前停用并卸载旧版插件。
3. 在隔离 Profile 中确认设置页、受影响功能及卸载清理符合预期。

### 本地开发

```sh
pnpm install --frozen-lockfile
pnpm build
pnpm test
pnpm validate
```

Node.js 与 pnpm 版本分别以 `packages/.nvmrc` 和根 `package.json` 的 `packageManager` 为准。本地联调可使用 `pnpm link:dev <plugin>` 或 `pnpm install:bundle`。更多说明见[开发与测试](docs/DEVELOPMENT.md)。

## 目录结构

| 路径 | 用途 |
|---|---|
| `packages/delta-ui` | Delta UI：通用交互体验、任务意图、助手协作及原生设置 |
| `packages/delta-code` | Delta Code：Coding 专项策略、代码编辑、仓库操作、验证与交付 |
| `packages/delta-suite` | Delta Suite：模型与协议适配、动态模型发现、视觉证据和本地 API 服务 |
| `packages/shared` | 无产品状态的通用工具与安全执行封装 |
| `packages/agent-test` | 内部工具：无真实模型的 Agent 能力与插件效果自动化测试 |
| `projects/` | 产品身份、架构合同、就绪状态与发布清单 |
| `tests/` | 产品契约与行为回归测试 |
| `scripts/` | 构建、打包与验证入口 |
| `docs/` | 架构、开发、运维、安全与兼容性文档 |
| `.github/` | 中央 CI 桥接、预检与执行清单配置 |

## 文档导航

| 分类 | 入口 |
|---|---|
| 规则与治理 | [架构治理](docs/ARCHITECTURE_GOVERNANCE.md)、[架构合同](projects/architecture.json) |
| 接入与运维 | [运维与发布](docs/OPERATIONS.md)、[宿主兼容性与验收](docs/COMPATIBILITY.md) |
| 架构与开发 | [总体架构](docs/ARCHITECTURE.md)、[开发与测试](docs/DEVELOPMENT.md) |
| 协作与变更 | [文档索引](docs/README.md)、[更新日志](CHANGELOG.md) |

完整列表见[文档索引](docs/README.md)。

## 贡献与安全

- 变更通过 PR 合入 `main`，由 Action Worker 执行集中 CI；提交前运行适用于本次变更的本地检查，并在 `CHANGELOG.md` 的 `[Unreleased]` 下记录变更。
- 各插件源码版本保持 `0.0.0`；发布由 Action Worker 按 `projects/<plugin>/release.manifest.json` 手动执行（`product=delta-ui`、`delta-code` 或 `delta-suite`，并填写 `requested_version`）。
- 安全问题勿公开披露，按[产品安全边界](docs/SECURITY.md)处理；许可证为 [MIT](LICENSE)。
