# 仓库专属约定

## 分支
- `main` 为稳定生产分支，`dev` 仅用于 Beta；启用 `dev` 时按中央合同在开发分支工作并通过 PR 提交。

## 插件边界
- 保持插件职责独立：Suite 负责通用交互，Code 负责编码编排，Shared 负责中性工具，Host 负责执行、会话、模型、凭据和授权。插件间不得导入内部模块或实现第二套 Agent 运行时。
- 只使用 Host 公开合同；不得修改私有 DOM/Store、读取凭据、创建网络代理或恢复 Vision Bridge。缺少公开能力时只关闭受影响功能并保留原生行为。
- 内核仅负责注册、生命周期、故障隔离和回滚；在组合边界注入依赖。

## 工程与安全
- 修改产品前阅读 `docs/ARCHITECTURE_GOVERNANCE.md`、`docs/SECURITY.md`、`docs/COMPATIBILITY.md`、`projects/architecture.json` 及受影响合同。同步更新合同和行为证据；静态或 Windows 源码 CI 不证明真实 Host 验收。
- 重型 CI、构建、发布、部署和任务执行由 Action Worker 统一负责。可外置测试放入 `tests/packs/plugins/`；两个获批工作流桥接必须与中央模板字节级一致，不得新增其他桥接或独立工作流。
- 在 `.github/execution-manifest.json` 声明 runner profile，不声明 runner 名称或标签。仅获批桥接可用 `AW_DISPATCH_TOKEN`；不得配置其他仓库密钥或跨仓库写入凭据。
