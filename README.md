<div align="center">

# Delta / DeepSeek Harness 共用插件

为 Delta 与 DeepSeek Harness（DSH）提供独立、可组合的 Cordis 插件。

<!-- README badges: generated centrally at fongap-labs/action-worker/governance/readme-badges. Do not edit colors locally. -->
[![CI](https://img.shields.io/endpoint?url=https%3A%2F%2Fraw.githubusercontent.com%2Ffongap-labs%2Faction-worker%2Faw-state%2Fbadges%2Fv1%2Fplugins%2Fmain%2Fci.yml.json)](https://github.com/fongap-labs/plugins/actions/workflows/ci.yml) [![License](https://img.shields.io/badge/License-MIT-376D9C?style=flat-square&labelColor=19283E)](LICENSE)

[快速开始](#快速开始) · [系统架构](#系统架构) · [文档导航](#文档导航) · [安全策略](docs/SECURITY.md)

</div>

## 项目定位

本仓库是 Delta 与 DeepSeek Harness（DSH）共用插件的 monorepo，包含多个相互独立的插件产品。宿主 Agent 是底座，负责执行、会话、模型、凭据与最终授权；插件是运行其上的应用能力增强，各自拥有独立包名、插件入口、运行时生命周期、功能范围和发布边界；不是整合式客户端，也不提供第二套 Agent 运行时。当前插件清单以[架构合同](projects/architecture.json)为准，本文不逐一维护。

| 职责 | 原则 |
|---|---|
| 能力定位 | 插件是 Agent 底座上的应用能力增强，不替代宿主 Agent，也不复制执行权威 |
| 插件产品 | 各插件分别安装、构建、启停与验收，互不依赖；清单见 `packages/` 与架构合同 |
| 宿主边界 | 宿主是执行、会话、模型、凭据与最终授权的权威；插件以 Host 公开合同为准，能力缺失时保留原生行为 |
| 共享基础 | `shared` 只提供无产品状态的通用工具与安全封装，不持有业务授权决策 |
| 功能扩展 | 每个模块独立声明宿主依赖、配置与本地化、生命周期和失败回退；能力未接通时不注册设置页 |
| 就绪状态 | 以 `projects/<product>/feature-readiness.json` 为准，不把目标设计视为实际交付 |
| 集中治理 | CI、发布和任务执行由 Action Worker 统一负责；本仓库不新增独立 CI Runner |

产品更名不改写旧版 Git Tag、Release、npm 包与历史记录；新旧插件不应同时加载。安装新插件前应停用旧插件，并先在隔离 Profile 中验收（见[宿主兼容性与验收](docs/COMPATIBILITY.md)）。

## 系统架构

```mermaid
flowchart LR
    Host["DSH / Delta<br/>Agent 底座"] -->|"公开 Host 合同"| Core
    subgraph Core["插件信任边界：不越权访问宿主"]
        direction TB
        Products["插件产品<br/>应用能力增强"]
        Shared["Shared<br/>内部基础库"]
    end
    Core -->|"注册、设置、适配"| Host
```

详细说明见[系统架构文档](docs/ARCHITECTURE.md)。

## 快速开始

### 开始使用

1. 从 [GitHub Releases](https://github.com/fongap-labs/plugins/releases) 获取所需插件的发布产物（ZIP 或 npm tarball）。
2. 通过宿主插件管理器或安装命令安装并启用，安装前停用并卸载旧版插件。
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
| `packages/` | 各独立插件、`shared` 基础库与内部测试工具；产品说明见各包 README |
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
- 各插件源码版本保持 `0.0.0`；发布由 Action Worker 按 `projects/<plugin>/release.manifest.json` 手动执行（填写产品标识与 `requested_version`）。
- 安全问题勿公开披露，按[产品安全边界](docs/SECURITY.md)处理；许可证为 [MIT](LICENSE)。
