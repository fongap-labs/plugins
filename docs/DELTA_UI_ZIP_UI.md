# 以 ZIP 为基准的 UI 集成合同

> 历史 UI 参考不授权接管宿主私有 DOM、原生布局或凭据；与现行边界冲突时不实施。见 [架构治理](ARCHITECTURE_GOVERNANCE.md)。

UI 基准：用户提供的 delta-ui(3).zip，日期为 2026-11-12。
ZIP3 是历史视觉参考，不代表可以重设未文档化的 Host 控件。2026-11-19 起，已退役 Host 私有全局表单、搜索、hero 和 guide 选择器，以及 --dsw-* 样式声明。Delta 自有的 .dtd-* 规则继续保留；Host 主题令牌仅通过公开的 theme.overrideTokens 服务提供。合同测试和发布门禁固定的是已评审的最终 CSS SHA，而不是未修改的历史 ZIP blob。
ZIP 规定侧栏、搜索框、Ctrl/Cmd+K、7 个 SearchPalette 标签、模态框外观、TOTP/会话对话框和现有个性化外观。

仓库只通过公开 Slot 注册增量功能：
- 右侧讨论窗格中的上下文助手，支持讨论、优化和压缩活动。
- 官方 Plugins 添加操作下的 MCP 管理器。
- 通过设置分区扩展功能偏好和 Vision 凭据。
- 用于脱敏、感知、隐私、会话搜索和代理的现有 Host 模块。
- 公开的 sidebar.session.row.trailing Slot 可显示非交互锁定状态图标，但仅限 Delta 模式且 Host 确认锁定仍有效时。此贡献使用 Slot，不修改原生会话行，并须与其他 Slot 所有者共存。

不得恢复旧的 installHostSearch 或 .dtd-search-dialog UI。
现有 ZIP 搜索绑定不得在焦点或点击时打开搜索面板。
src/feature-extras.css 只包含 ZIP CSS 中没有的新功能选择器。功能 CSS 与 UI 权威主题分离。

验收包括 ZIP 签名测试、完整 TypeScript 构建、上下文/MCP 合同测试、Linux/Windows/安全 CI，以及实际 DSH Desktop 验证。

## 发布门禁与迁移边界

剩余 ZIP3 侧栏/搜索兼容实现是冻结且经评审的过渡适配器，不代表可以新建 Host 私有 DOM 依赖。基于 DOM 的保护仍由 Issue #333 单独评审，不得当作 Host 授权边界。verify-delta-ui-release.mjs 会验证精确 ZIP 主题，以及两个发布包中固定的兼容区域源码摘要。门禁仍拒绝重复适配器、已退役搜索对话框和未授权的 Host registry 耦合。兼容区域实现发生变化时，必须经过明确评审并更新摘要与测试；不得仅重命名标识符来绕过门禁。

按照 MECE 迁移，Discovery 负责搜索面板和查询，Sessions 负责持久会话及工作区状态，Security 负责权限/TOTP/隐私，Shell 负责功能注册和 UI 生命周期。公开 Host 能力可用时，由版本化 Host Adapter 替代旧 DOM 查找。宣布兼容适配器退役前，必须在 Windows 上测试 ZIP 视觉效果和用户操作。
