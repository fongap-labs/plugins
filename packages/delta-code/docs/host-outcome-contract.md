# DSH Host 能力与进程结果证据

范围：Delta Code C01–C02。本文说明适配器可观察的内容，不新增 Host 权限或全局 shell 拦截器。

## DSH 公开接口

- 公开的 ctx.subprocess 合同提供 resolveExecutable 和 spawn。spawn 返回的句柄暴露 done（解析 exitCode 和 signal）及 collected 读取器；读取器可能报告输出有损。
- ctx.subprocess 通过传入的 AbortSignal 处理取消；仅有期限或信号不证明所有进程均已退出。
- 原生 bash / pwsh 工具属于 DSH。Delta Code 不改写其结果信封，也不声称可以观察所有原生 shell 工具调用。
- 只通过现有公开 Cordis / Host 适配边界使用 ctx.get('fs')、ctx.get('workingDirectory') 和 ctx.tools.register。

来源：https://github.com/deepseek-ai/deepseek-harness/blob/master/packages/subprocess/subprocess/src/types.ts 和 https://github.com/deepseek-ai/deepseek-harness/blob/master/packages/subprocess/subprocess/README.md

## 适配器语义

1. code_host_probe 只观察方法接口是否存在；不写文件、不执行命令，也不授予授权。不可访问的 getter 标记为 inaccessible；能力在实际使用前保持未验证。
2. Delta Code 仅在退出码有效且为零、signal 明确为 null、timedOut 明确为 false 时认定成功。缺失、格式错误、超时或收到信号的结果均未确认。
3. 即使进程成功退出，输出完整性有损或缺失也不构成完整证据。code_git_diff 可显式返回截断内容，但验证和交付门禁要求完整证据。
4. 写入或验证结果未确认时不得自动重试；再次操作前先刷新 Host 状态。
5. 若 Host 没有为原生工具公开文档化事件，本插件不能声称已修正该工具的 isError 标记。这类修改应由上游或受支持的 Host 扩展点实现。
6. execution.allowCommands=false 会关闭 Delta 验证工具，但不会拦截或撤销独立的原生 bash / pwsh 权限。被拒绝后不得改用另一个工具；Host 只能独立授权原生 shell 执行。
7. 对 code_resume，若 Host 确认符号分支引用、No commits yet 状态、后续状态稳定、分支引用未变且原生 Todo 状态一致，则未提交的新分支可进入只读 reconcile。它绝不伪造 HEAD 或交付成功；固定 expected HEAD 仍会阻止继续。
