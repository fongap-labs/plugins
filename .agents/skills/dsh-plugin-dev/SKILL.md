---
name: dsh-plugin-dev
description: 在 fongap-labs/plugins monorepo 中开发、验证、打包和维护 DeepSeek Harness 原生插件。
---

# DSH 插件开发

## 必读资料

1. AGENTS.md
2. README.md
3. docs/ARCHITECTURE.md
4. docs/DEVELOPMENT.md
5. 修改发布元数据前阅读 docs/OPERATIONS.md
6. 阅读 AGENTS.md 所引用的 Action Worker 共享治理与集成文档

## 工作区结构

- packages/<package>/：插件或共享包源码、资源、包元数据、README 和 LICENSE。
- projects/<product>/release.manifest.json：Action Worker 独立产品发布输入。
- scripts/：可复用的构建、打包、发布及本地 profile 工具。
- tests/：Node.js 回归与合同测试。
- docs/：人工维护的架构、开发和运维文档。
- .agents/skills/<skill-name>/SKILL.md：Agent 工作流说明；每个目录只放一份自包含的 Skill。

## 包身份

- 使用 @fongap-labs/<package-name> 作用域；不得引入已废弃的 @dsh-plugin/* 作用域。
- 保持 package.json.name、cordis.patch.yml.name、包 README 和发布元数据一致。
- 每个插件独立版本化并可独立发布。
- 未制定明确迁移方案前，不得重命名已发布包。

## 运行时与构建合同

- Host 插件使用 TypeScript ESM。导出 apply(ctx, config) 及所需的 inject 列表。
- Host 源码由固定版本的 TypeScript 编译器生成 lib/*.js 和 lib/*.d.ts。
- Delta Suite 浏览器代码目前由单个 client 入口编译为 lib/client.js。保持 Harness 闭包工厂合同：window.__ModuleLoader__.load({ id, factory(require) { ... } })。
- 浏览器工厂中的 require 由 Harness Loader 注入，不是 Node 的 require。
- 除非构建能输出经验证的单一客户端产物，且已在安装后的 Harness 中成功加载，否则不得把浏览器代码拆分为本地导入。
- Host 模块可按职责拆分。除非有经过评审的变更需要，否则保持公开插件导出、路由、配置结构和生命周期行为稳定。
- 不得仅为缩短源码而引入 bundler 或运行时依赖。采用 bundler 必须使用固定锁文件，并添加真实 Harness 安装回归测试。

## 命令

从仓库根目录运行：

~~~bash
pnpm install --frozen-lockfile
pnpm typecheck
pnpm build
pnpm test
pnpm validate
~~~

测试使用编译后的包产物；全新检出后，运行测试前先完成构建。

## 新插件清单

1. 只有存在真实产品需求时才创建 packages/<name> 插件；仓库不提供脚手架模板。
2. 设置唯一的 @fongap-labs/<name> 包名和 Cordis patch ID。
3. 明确声明 license，附上对应包 LICENSE；除非经过评审确认其他方案有必要，否则使用默认 MIT。
4. 插件作为独立产品发布时，添加 projects/<name>/release.manifest.json。
5. 为行为、生命周期清理、包内容和发布元数据添加聚焦测试。
6. 更新相关中文维护文档；机器合同和代码标识符按各自规范保留。
7. 创建 PR 前运行完整验证命令。

## 许可证规则

- 根 LICENSE 和根 package.json.license 定义仓库默认许可（MIT）。
- 包只有在声明自己的 SPDX 表达式、附带对应 LICENSE，并与 projects/<name>/release.manifest.json.license_expression 一致时，才可覆盖默认许可。
- 不得根据使用某个第三方依赖的包自行推断该依赖的许可证。

## 发布与治理

- 重型 CI、PR 治理、AI 评审、发布和部署由 Action Worker 统一执行。
- 不得在仓库内复制中央工作流或配置密钥。
- .github/workflows/notify-action-worker.yml 必须与 Action Worker 桥接模板保持字节级一致。
- 当前产品清单使用 linux-standard 可移植 runner 和 build-release.mjs 入口。保持发布合同与 Action Worker 一致。
- 不得使用开发者个人绝对路径，也不得在 scripts/ 中保留一次性源码重写脚本。
