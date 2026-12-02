# Delta Code 架构 2.0

Delta Code 是一个可安装的 Harness 插件，由轻量组合内核和同级功能模块组成。本文说明模块职责，不实现第二套 Agent Runtime。

| 目录 | 职责 |
|---|---|
| delta-code-kernel/ | 声明功能、检查重复合同、组合生命周期并回滚 |
| delta-code-adapter/contracts/ | 定义跨外部 Provider 稳定的 Delta 自有类型 |
| delta-code-adapter/providers/dsh/ | 注册 Cordis 工具，并接入 Host FS、原生重试与服务 |
| delta-code-adapter/providers/github/ | 处理 GitHub HTTP、令牌引用解析和传输错误 |
| delta-code-strategy/ | 保存与 Host 无关的编码路由策略和 Skills 数据；由组合层注入 Host 集成 |
| delta-code-coding/ | 负责与 Host 无关的文本编辑计划、模式/补偿策略、项目发现和兼容门面 |
| delta-code-quality/ | 负责验证、任务恢复、交付证据和失败策略 |
| delta-code-repository/ | 负责工作区、Git、worktree、仓库选择、PR 和 CI 业务规则 |
| delta-code-collaboration/ | 定义安全的原生子 Agent 委派策略，不实现第二套 Agent Runner |
| delta-code-support/ | 保存临时 Delta 工具计数和可选原生结果事件观察；不建立持久会话数据库 |

## 边界

- 语义能力目录 delta-code-strategy/capability-catalog.ts 是经过评审的只读元数据，通过 code_capabilities（list/get/compose）公开。注册前先验证所有 Skill 目标、唯一 ID、链接和循环。原生 Agent 意图决定场景；正则自动路由仅作兼容提示。uses 只是引用，不会执行、不加载依赖、不创建工具，也不授予权限。

- Quality 强度、诊断就绪度和已验证体验流程是可选的临时原生 Skills。变更必须使用现有获准项目脚本，并取得真实测试证据；体验候选不能自动晋升为可信 GitHub Skills，也不能绕过中央 CI。不创建第二套运行时、跟踪数据库、隐式 SDK 安装或付费工具。

- 项目规则发现仅通过 DSH Host FS 检查授权工作区内有界的祖先目录；它报告现有 AGENTS.md/CLAUDE.md 路径，但不解释或注入文件内容。原生 Host 指令优先级始终有效。

- 只有每个候选至少观察三次后，才可使用会话内、经验证的原生工具结果共现对获准 Skill 选择排序。tools/result 仅观察获准 Skill 加载成功及确定的 code_verify 结果。永不保存工具参数、对话记录或来源；此反馈不是因果证据，也不授权外部命令。

- code_workflow_route 还可接受简短的模型建议里程碑计划，其中逐步列出验收条件和对前序步骤的依赖。纯函数验证器会检查长度、重复目标、安全相对写入集和无环顺序，然后计算并行阶段。建议里程碑不会标记任何原生 Todo 已完成、不会派发 Agent，也不会覆盖 Host 权限。只有证据矛盾或任务要求变化时才重新规划，不进行例行重复调查。
- 里程碑计划可生成精确的原生 Todo 草稿（仅 pending）和逐任务验收提示，但不写 Host 状态。原生 code_resume 工具可在检查 Git 前，将传入的 expectedTasks 内容清单与 Host 当前投影核对；不匹配时阻止继续。仍须执行新的验证并使用 Host todo_write。

- 不依赖 SDK 的 delta-code-strategy/builtin-task-signals.ts 保存经过评审的双语关键词模式。declarative-rules.ts 是纯匹配引擎；有序的 task-routing.ts 和 task-resource-policy.ts 目录以声明式数据保存路由/资源决定和指导。可选的 Host 注入 DeltaCodeRoutingPolicy 能选择已评审规则目录，但不改变匹配器。工作模式、有序条件 Skill 步骤和验证文字分别定义在 delta-code-strategy/workflow-policy.ts；workflow-route.ts 只匹配 Profile 并计算依赖阶段。Strategy 功能仅在可信组合边界接受经过评审的 workflowRules。不可变的 Host 权限、不可逆操作审批、红色/待处理 CI 证据以及不重叠写入/原生子 Agent 检查始终由引擎强制，Profile 无法覆盖。用户退出、外部 Skill 同意、当前用户消息归属和 Host 能力继续受到检查；模型或工具输出不得引入可执行匹配策略。不建立第二个 Web/MCP 客户端或项目级索引 Agent。

- 获准的远程 Skill 响应采用硬字节上限流式读取，即使缺少或伪造 Content-Length 也适用；最终 Git blob 哈希仍须与已评审提交一致。不会自动加载外部脚本或次级资源。

- 原生编码 Skills 和获准的外部 GitHub Skills 仅通过可释放的 DSH skills.registerProvider() 注册。发现阶段只发布元数据，只有 get() 会提供完整正文；不会通过 skills.register() 或动态系统提示预加载。每个 Host registry 仅注册一次 Provider，并在 Host 子上下文或插件卸载时释放。缺少 registerProvider 或其未返回 disposer 时，关闭对应 Skill 功能；若已注册但不可释放，则使其失效，不返回候选或正文。核心编辑、Git 和验证工具仍可用。Host 无法追溯删除已进入先前对话轮次的内容。

- 经过批准的公开 GitHub Skills 由无 SDK 依赖的 delta-code-strategy/trusted-github-skills.ts 选择，由只读固定内容适配器 delta-code-adapter/providers/github/approved-skills.ts 加载，并通过可选的 DSH 原生 skills.registerProvider() 接口注册。目录记录 SPDX 许可、来源元数据名称、不可变 Commit 和 Git blob SHA。读取时校验远程内容哈希，Delta 不会安装或执行它。未经评审的仓库和不完整的单文件包不会升级为模型可调用 Skill。
- 可信 GitHub Skill 更新必须递增目录版本，每个候选定位符同时绑定 Commit SHA 和 Blob SHA。已撤销的精确版本保留在经评审的 tombstone 目录，并排除于发现和加载。DSH Provider 的注册 AbortSignal 会传递到 list、fetch 和流式正文读取；释放时使后续发现失效并取消进行中的加载。撤销不能清除已进入现有模型上下文的文本；插件更新后若需强隔离，必须新建会话。详见 docs/trusted-github-skills-governance.md。

- code-find-skills 使用既有 Host GitHub/Web 能力。配置了授权 GitHub 仓库后，code_github_skill_candidates 会在限定的 SKILL.md 路径内搜索，code_github_skill_review 会通过现有 GitHub 传输读取固定内容及许可文件证据。搜索结果和候选元数据均不可信。默认分支 HEAD 提示不证明索引候选在该版本上存在。
- 候选评审不会安装、批准或注册 Skill。只有单独评审过的目录 PR 才能在许可、维护、安全和完整包检查完成后授权新 Skill。缺少凭据、Host 能力或必要证据时，报告评审未完成并继续不使用候选。

- 配置热重载先验证新设置，再释放旧设置；若 Host 工具注册拒绝替换，Delta 会尝试重新挂载旧设置；两次挂载都失败时明确报告故障。

- DSH 拒绝注册工具属于挂载失败，不能当作仅有警告但成功。Delta 功能内核会撤销此前已注册的工具和功能清理器；为兼容性，Host 成功注册但未返回 disposer 的情况仍受支持。

- GitHub 多账号路由、PR/CI 检查、受保护的分支/提交/PR 操作及写入冲突处理由 delta-code-repository/github-operations.ts 和 github-policy.ts 负责，并遵循 Delta 传输合同。DSH 工具 Schema/注册及可选的 Host Git Origin 解析位于 delta-code-adapter/providers/dsh/github.ts。

- code_workspace_map 的 Host Git 枚举、有界目录发现、FS 授权与取消由 delta-code-adapter/providers/dsh/workspace.ts 负责；排序后的追踪文件查询、发现限制、批处理验证和展示选择由不依赖 SDK 的 delta-code-repository/workspace-policy.ts 负责。

- 与 Host 无关的 worktree 任务和分支验证由 delta-code-repository/worktree-policy.ts 负责；DSH worktree 命令、Host FS 目标/符号链接隔离、安全清理和取消由 delta-code-adapter/providers/dsh/worktree.ts 负责。现有 Repository 和 tools/ 路径仍兼容。

- DSH 支持的 Git 状态/差异执行、checkout 授权、字面量 diff 路径约束、Host 子进程和取消由 delta-code-adapter/providers/dsh/git.ts 负责；delta-code-repository/git-status-policy.ts 与 git-execution.ts 保持与 Host 无关。保留旧 Repository 和 tools/ 导出。

- code_multi_edit 的 DSH Host FS 防护写入、批次预检、读回、取消和补偿执行由 delta-code-adapter/providers/dsh/multi-edit.ts 负责。纯编辑变换及模式/补偿选择继续归 Coding 所有；旧 Coding 工具路径是兼容门面。

- Quality 会把配额耗尽与短暂网络故障区分，并通过既有请求错误处理链抑制 DSH 盲目自动重放。这只是停止决策，不是第二个重试调度器；明确的 Host 策略和获准的新凭据不受 Delta 控制。

- 原生 compaction/summary 事件由 delta-code-adapter/providers/dsh/compaction-marker.ts 转换为仅含元数据、带版本的 Host Session Projection；Delta 从不复制或发送摘要正文。code_execution_next 会报告压缩水位及原生 Todo 是否随后更新，并建议结合 Host 历史和 Git 查看用户约束、决定和未解决错误。它不是替代压缩器、任务数据库，也不能证明语义内容已成功保留。Host 投影不可用或不受支持时，报告 unavailable，不编造连续性。

- delta-code-quality/execution-convergence.ts 是纯只读的下一步策略。可选的轻量 code_execution_next Host 工具即使没有 subprocess 也可用；它读取真实原生 Todo 和 ExecutionStats 观察到的已清理会话结果，任何修改都会使之前的验证失效。该工具不会执行命令或证明交付。缺少/无效 Host 投影时阻止操作，不伪造进度。

- 原生 todo/write 折叠、检查点验证和恢复决定由 delta-code-quality/resume-policy.ts 负责；DSH 会话投影注册和只读 Git 检查位于 delta-code-adapter/providers/dsh/resume.ts。旧导入继续兼容。
- 原生 code_resume 适配器在返回结果前会检查传入 Todo 序号/HEAD 格式及取消信号，即使 Todo 缺失或为空也适用。固定检查点过期时 fail closed，不调用 Host Git。

- code_delivery_gate 的 DSH Git/验证执行和原生 Todo 检查点强制逻辑位于 delta-code-adapter/providers/dsh/delivery-gate.ts；任务验收和门禁结果策略保持无 SDK 依赖，位于 delta-code-quality/delivery-policy.ts。旧 Quality 入口是兼容门面。

- DSH 支持的 code_verify 与 code_verify_suite 工具定义、工作区授权、子进程执行、令牌脱敏和取消位于 delta-code-adapter/providers/dsh/verify*.ts；Quality 继续负责与 Host 无关的选择、失败和交付策略。旧 Quality 和 tools/ 路径只是兼容门面。

- 与 Host 无关的项目技术栈/脚本/指导分类位于 delta-code-coding/project-profile-policy.ts；delta-code-adapter/providers/dsh/profile.ts 负责获准的本机/Host 文件发现、取消和权限边界；Coding Profile 入口仍是兼容门面。
- Manifest 分类、包管理器选择和允许的 Node 脚本声明位于与 Host 无关的 delta-code-quality/verification-project-policy.ts；delta-code-adapter/providers/dsh/verify.ts 负责 Host 元数据读取、cwd 授权和有界子进程执行。
- 交付任务验收、最终门禁 Todo 处理和结果构建位于 delta-code-quality/delivery-policy.ts；delivery-gate.ts 仍只通过获准 Host 执行读取原生 Todo，并取得 Git/验证证据。
- 只读 code_host_probe 服务检查和 DSH Context 类型位于 delta-code-adapter/providers/dsh/host-probe.ts；delta-code-coding/host-probe.ts 是兼容重导出。它不会调用特权 FS、工作区或子进程方法。
- DSH 支持的 code_lsp_probe 执行位于 delta-code-adapter/providers/dsh/lsp.ts；语言服务器状态分类是无 SDK 依赖的 Coding 策略。现有工具导入路径保持为兼容门面。
- Coding、Quality 和 Repository 功能装配仅接受 Delta 自有的具名工具合同。DSH 专用工具构建由 delta-code-adapter/providers/dsh/feature-tools.ts 负责；功能入口不引入 Host SDK 类型。
- DSH 工具实现、Host FS 和子进程访问统一由 delta-code-adapter/providers/dsh/负责；Coding、Quality 和 Repository 保留与 Host 无关的策略/操作合同及旧版兼容门面。
- 可选原生路由提示只读取 ExecutionStats.readRepeatedFailedCalls 这一会话级标量。刚观察到相同 Delta 工具请求再次失败时，提示先诊断实际故障一次；每项任务独立基线和一次性提示避免持续污染提示词。不会阻止获准工具、缓存 Host 结果或为原生 Host 工具参数创建指纹。

- 原生 tools/result 观察是 delta-code-adapter/providers/dsh/native-tool-stats.ts 中可选、可释放且只记录名称的 Host 适配器。它只计数结果事件，不读取参数或原始输出，并排除已注册 Delta 工具以避免重复计数。这些不是权威的原生调用数、重试数或重复调用统计；只有 Delta 工具包装器会对参数做指纹处理。

- 意图到规格验证位于 delta-code-strategy/intent-contract.ts。可选 code_task_spec 工具会检查模型选择的用户引文是否来自最新的原生用户消息；拟议的验收条件不会被表示为已验证。UserTaskContext 是有界的每 Agent 内存锚点，不是持久任务存储，也不是第二个规划器。Host 原生 Todo/会话仍是任务进度权威。较大任务可在规划前生成一份合同；快速变更不要求额外工具或模型调用。
- 原生用户跟进消息可为每个 Agent 附加有界意图证据（最多四条继承消息加当前消息）。quoteEvidence 会区分当前和继承引文。sourceHistoryComplete=false 表示超过保留上限的旧来源消息已丢失；应读取原生历史或澄清约束，不可假设回忆完整。历史引文仅为证据，后续用户修改仍优先；此适配器不做语义冲突解决、不保存任务，也不调用另一个模型。
- findDirectConstraintConflicts 只在当前用户消息与最近一条继承消息针对相同字面主题表达相反的明确允许/禁止措辞时标记冲突。code_task_spec.readyForPlanning=false 也涵盖保留历史不完整；Agent 必须先协调，再开始规划。这是保守信号，不做一般语义推断，也不能覆盖 Host 权限。

- 编码任务选择和 Skills 数据位于不依赖 Host 的 delta-code-strategy。DSH Inbox 事件、Skills 服务注册和静态/动态提示安装位于 delta-code-adapter/providers/dsh；组合层向 Strategy 提供注册回调。

- 公开 src/types.ts 只包含与 Host 无关的配置/结果类型。Cordis Context 扩展及 DSH prompt 类型导入隔离在 delta-code-adapter/providers/dsh/host-types.ts。
- 外部 API 不按运行时版本固定；兼容性取决于实际存在且经语义验证的能力。
- 仓库和编码业务规则不得管理 GitHub 身份认证或原始 HTTP 传输。
- 纯 GitHub 账号选择、远程 origin 解析、分支、路径和 SHA 检查位于 delta-code-repository/github-policy.ts；DSH 工具包装器只调用此策略，不拥有它。
- 每个 GitHub Token 引用只绑定一个已配置账号/组织所有者；路由绝不跨所有者。没有仓库数量上限。未配置账号时，仅当 Host 的 GITHUB_TOKEN 经 /user 核实为当前登录名才可接受；组织请求必须绑定专用所有者。GitHub 会在每次仓库请求中验证权限。
- Host 拒绝授权时，绝不降级为 Node 文件系统访问或 shell 执行。
- Kernel 不调度 Agent 工作、不保存会话、不维护模型目录，也不负责上下文压缩。
- 旧 lib/tools/* 和根导入路径会作为兼容重导出保留，直至消费者迁移且现有测试通过。内部配置、组合和 DSH 适配器须导入实际所有者实现或稳定适配边界，不得再通过旧门面导入。兼容文件只为现有消费者保留，不得新增业务逻辑。
- 根依赖只有 DSH tools。仅 LSP 探测、Quality 命令及本地 Git/worktree/workspace 操作会注入 subprocess；缺少它时，Strategy、Skills 和轻量指标仍可用。
- Provider 缺失不等于 Provider 明确拒绝；无法保留权限语义时按 fail closed 处理。

## 迁移与验收

1. 保留公开 code_* 工具、插件 ID 和配置合同。
2. 验证模块加载/卸载以及延迟的提示/Skill 注册。
3. 验证 TypeScript、现有回归测试和 GitHub/AW 门禁。
4. 发布前在真实 Harness 中测试 FS 写入、受限命令执行、工作流取消、账号路由和热重载。
5. 全部通过后，才移除过时兼容门面和重复实现路径。

即使没有 subprocess，远程 GitHub API 调用、多编辑工具、项目 Profile 和 Host 能力探测仍可使用。未显式指定仓库时可能需要检测本地 Git origin；若 subprocess 不可用，会明确失败。

## 文件访问边界

DSH Host FS 写入签名位于 delta-code-adapter/providers/dsh/fs-write.ts。
guarded-intent 提供版本或创建保护；native-unguarded 使用省略的 expected 参数并检查 Host containment；legacy-overwrite 仅在显式选择时保留历史 Host 调用签名。不得通过探测写入、推断函数参数数量、Harness 版本白名单或降低权限的回退来自动判断或切换协议。

文件系统 Host 能力查询、保护写入和安全检查后的本地回退位于 delta-code-adapter/workspace-files.ts。旧 src/runtime.ts 路径仅为兼容重导出。业务模块应使用适配器稳定的公开文件访问边界，而非直接调用 Host Provider；当 Host 挂载的 FS 不可访问或信息不完整时，本地回退仍被禁止。
