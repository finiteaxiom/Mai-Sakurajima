# Mai 当前架构

本文是 Mai 当前实现的系统结构说明。数据字段、持久化与 state ownership（状态所有权）的详细规则见 [MEMORY-AND-DATA.md](MEMORY-AND-DATA.md)；单轮聊天顺序见 [CHAT.md](CHAT.md)。

## 产品与进程边界

桌宠与聊天窗口通过 preload 窄 IPC 访问 Main。聊天由 ChatService、ChatRequestService、ModelGateway 和 EmbeddedModelProvider 完成。主进程从已保存的各段聊天重建近期上下文，独立处理原话引用和单轮文本或图片附件。选定文件不会授予目录访问权。旧 Work 数据在设置中只读展示，并随既有备份恢复。

## 从哪里开始改

| 需求 | 源码位置 |
|---|---|
| 启动、窗口、托盘、受限 IPC 桥接 | `src/app/`，Electron 入口在 `src/app/main.js` |
| 聊天、文件选择、离线推理 | `src/chat/`、`src/chat/attachments/`、`src/model/` |
| 记忆、生活陪伴、知识库 | `src/memory/`、`src/life/`、`src/knowledge/` |
| 设置校验、备份导出与事务恢复、旧工作记录 | `src/settings/`、`src/persistence/`、`src/archive/` |
| 桌宠设置、诊断与打包版窗口自检 | `src/pet/`、`src/diagnostics/` |
| 窗口界面 | `src/renderer/` 下的 HTML 是窗口入口，各页面脚本和样式在 chat、assistant、pet、timer、startup、wardrobe 子目录，共用样式与窗口资源放在同级 |

从源码启动时，应用根据 Electron 的应用根目录定位 `.mai-embedded/`。打包运行时，从安装目录的 resources 读取推理程序和模型。测试数据与发布产物不放入 src。

## Main Process 的当前角色

主进程入口组合内置模型、聊天服务、窗口和 IPC，并协调启动、恢复和退出。入口按启动顺序组合服务，注册各领域的 IPC，并在备份恢复成功后替换运行中的状态、通知窗口。

| 修改内容 | 负责的模块 |
|---|---|
| 番茄钟与专注记录 | `src/life/reminder-service.js` 持有计时器，处理开始、取消、到期和重启后的排程 |
| 设置、记忆与知识索引的落盘 | `src/settings/settings-store.js`、`src/persistence/memory-store.js`、`src/knowledge/knowledge-store.js` 管理各自的有效快照及保存失败后的恢复 |
| 本地头像与壁纸 | `src/pet/custom-resources.js` 负责选择、编码、写盘校验与备份读取，界面操作由 `src/settings/appearance-ipc.js` 接收 |
| 主进程自检 | `src/diagnostics/` 下的 restore-smoke、chat-flow-smoke、storage-performance-smoke 分别检验恢复保护、聊天链路和存储性能 |
| 聊天记录与原话定位 | `src/chat/chat-timeline.js` 按时间跨段查询、核对引用并准备近期上下文，`src/chat/session-service.js` 协调删除、保存及旧会话接口 |
| 完整备份恢复 | `src/persistence/backup-restore.js` 准备候选快照，协调跨文件提交和失败处理。提交成功后由入口接管新状态并刷新窗口 |
| 主动问候、等待回复、再次联系 | `src/life/topic-follow-up.js` 识别有明确日期的近况，`src/life/contact-service.js` 按联系偏好安排问候与再次联系 |
| 朋友圈动态与评论 | `src/life/moments-service.js` 管理发帖时间、正在生成的动态以及同一动态的并发回复 |
| 计划、步骤、习惯与待办 | `src/life/planning-service.js` 处理编辑、打卡和从聊天提取承诺 |
| 长期记忆写入、纠正与重建 | `src/memory/memory-service.js` 根据原话证据和用户修订更新事实 |
| 读取旧数据 | `src/persistence/memory-schema.js` 规范化持久化快照及只读任务归档。聊天记录格式在 `src/chat/session-record.js`，每段容量由 `src/app/main.js` 传给会话模块 |

恢复备份或撤销失败的聊天提交时，主进程会替换内存中的状态对象。领域服务通过回调读取当前状态。进入恢复写保护或退出时，主进程通知主动联系和朋友圈服务取消各自的定时器。

## 已实现的模块边界

| 范围 | 当前模块与职责 | 不负责 |
|---|---|---|
| 窗口与托盘 | `src/app/window-manager.js` 创建并管理 pet、chat、timer、assistant 窗口、托盘与关闭行为 | Chat、Memory、Persona、Provider 规则 |
| 桌宠显隐 | `src/pet/pet-visibility.js` 管理悬停/显隐定时器 | 业务状态与 Prompt |
| 桌宠衣橱 | `src/pet/pet-wardrobe.js` 校验固定服装 ID 并调用 Main 保存设置；`src/renderer/pet/pet-catalog.js` 与 `src/renderer/pet/pet-sprites.js` 提供静态动作目录和共同播放器；详见 [PET-WARDROBE.md](PET-WARDROBE.md) | Chat、Memory、Voice 生命周期、动态脚本或外部资源加载 |
| 领域 IPC | `src/life/assistant-ipc.js`、`src/life/timer-ipc.js`、`src/chat/attachments/workspace-capability-ipc.js` 只注册各自 channel，并通过窄回调调用 Main 编排 | Prompt、持久化策略、跨域状态规则 |
| Chat 文件附件 | Main 按会话保存一次性附件，限制类型、内容和大小 | 目录授权、长期记忆、任务执行 |
| Renderer Chat turn 投影 | `src/renderer/chat/chat-turn-coordinator.js` 管理当前视图 turn token、session/view generation、乐观消息与 pending 清理、取消确认和订阅释放；同 session 完整 hydration 也会废弃旧投影 | Main 请求 AbortController、Provider、持久化与结构化状态候选 |
| Chat 请求生命周期 | Main 通过 `src/chat/chat-request-lifecycle.js` 为 Chat 与主动请求绑定 requestId、session、sender 和取消信号；取消在会话切换、删除、窗口关闭、恢复和退出时生效 | Renderer 请求不能直接拥有 AbortController 或放宽持久化策略 |
| Chat 编排 | `src/chat/chat-service.js` 协调一轮消息与副作用；`src/chat/chat-turn-state.js` 分开追加会话记录和消费普通 Chat 的结构化状态候选 | Prompt 组装、供应商协议 |
| Chat 请求与上下文 | `src/chat/chat-request-service.js` 控制上下文预算、执行普通/流式请求并解析结果；`src/chat/chat-prompt-context.js` 只读生成 Prompt 与状态变更计划，`src/chat/chat-reality-context.js` 准备可验证提交的现实上下文 | 会话持久化、生活数据更新；只有 Main 确认请求仍有效后才提交最终上下文计划 |
| 模型访问 | ModelGateway 与 EmbeddedModelProvider 调用本机固定推理程序 | 文件访问、界面状态 |
| 会话状态 | `src/chat/conversation-state.js` 维护 `sessions` 和 `activeSessionId`，处理会话管理、整轮追加、自动续段及按范围删除消息 | 保存、广播、Prompt、模型请求 |
| Mind / Relationship | `src/life/companion-state.js` 写入 `mind` 与 `relationship`，复用 `src/life/intelligence.js` 的纯计算 | 保存、广播、主动消息调度 |
| Assistant 状态 | `src/life/life-assistant.js` 负责 `assistant` 的默认值、规范化、专注、简报、应用使用、提醒台账和 Promise 状态变换 | 跨域 life item 写入、保存、广播、调度 |
| 记忆与生活算法 | `src/memory/memory-engine.js`、`src/memory/memory-extractor.js`、`src/life/shared-life.js`、`src/life/life-hub.js`、`src/life/continuity-engine.js`、`src/life/moments.js` 提供提取、选择、合并和规范化逻辑 | Provider、窗口、IPC 注册 |
| 知识资料 | `src/knowledge/knowledge-engine.js` 与 `src/knowledge/knowledge-importer.js` 处理资料解析和索引算法；`src/knowledge/knowledge-service.js` 管理资料状态、导入、分库和索引刷新 | 后台任意扫描 |
| 持久化与备份 | `src/persistence/storage.js` 固定数据目录；`src/persistence/json-persistence.js` 提供可传播错误的同目录临时文件替换；`src/persistence/file-set-transaction.js` 管理多文件恢复和启动回滚；Main 在启动事务恢复成功前不加载产品数据，事务回滚失败后冻结 Memory、Settings、Knowledge、Work、自定义资源和后台保存入口；`src/persistence/automatic-backup-service.js` 写每日备份且保留既有备份；`src/persistence/backup-engine.js` 提供版本化备份、恢复与导出校验 | 业务决策 |

聊天、记忆、设置、桌宠、知识库、日程与陪伴操作按领域注册 IPC。备份恢复、只读归档等跨模块入口由主进程接线。

## IPC 与副作用

语音功能已全部移除：没有语音输入、朗读、声音分析、通话、语音设置或 `voice:*` IPC，也不加载本地语音引擎。Chat 维持原有文字调用链；窗口拒绝媒体权限。旧 settings 中的 voice 字段仅作不启用、不下发、不改写的兼容数据保留，聊天历史和用户数据路径不变。

Preload 只暴露预定义 channel；Renderer 不得构造任意文件路径、读取 Secret 或绕过 Main。专门的附件、assistant、timer IPC 注册器只接收它们需要的回调。主进程在 `registerIpc()` 中组合各领域注册器。

状态模块和纯算法模块不默认保存、广播或调度。通常由 Main 的业务编排在 mutation 后决定是否调用 `saveMemory()`、`saveSettings()`、窗口广播、提醒调度或主动消息调度。这个分离避免把持久化和 UI 副作用隐藏在纯状态操作中。

## State ownership（状态所有权）

共享可变状态的 Owner、合法 writer 与读取方不能混为一谈：Owner 定义正常 mutation 边界；编排层可调用该边界，再负责保存与广播。当前已经明确的边界如下。

| 状态 | Owner / 正常写入边界 | 主要 Reader | 编排者 |
|---|---|---|---|
| `memoryState.sessions`、`activeSessionId` | `src/chat/conversation-state.js` | Chat、历史 UI、主动消息 | Main / ChatService 调用后保存与广播 |
| `memoryState.mind`、`relationship` | `src/life/companion-state.js` | Prompt、主动消息、关系 UI | Chat、主动消息、设置流程 |
| `memoryState.assistant` | `src/life/life-assistant.js` | 生活助手 UI、Prompt、主动消息 | assistant-service 与 reminder-service 协调事项、保存、广播及计时 |
| `settings` | settings-store 与本机安全存储 | Renderer 的公开设置视图、Provider、窗口 | Main 保存与通知 |
| `knowledgeState` | Main 的知识资料流程，使用 `src/knowledge/knowledge-engine.js` 规范化 | 知识 UI、Chat context | Main 保存与广播 |
| 历史工作记录 | WorkStore | 设置中的只读归档 | 备份恢复保留项目和会话 |

各服务共用当前记忆快照；写入路径与保存边界见 [MEMORY-AND-DATA.md](MEMORY-AND-DATA.md)。

## 主要调用关系

```text
用户操作
  -> Renderer
  -> Preload / IPC
  -> Main handler 或领域 IPC 注册器
  -> 领域编排 / 状态边界
  -> persistence、Renderer broadcast、timer 或窗口副作用
```

Chat 的模型调用链固定为：

```text
ChatService
  -> ChatRequestService
  -> ModelGateway
  -> EmbeddedModelProvider
```

Provider 只能完成普通或流式文本生成，不接受 `tools`、`tool_choice` 或 `tool_calls`。更具体的 Prompt、消息与记忆更新顺序见 [CHAT.md](CHAT.md)。

## 架构方向

主入口保留服务组合、IPC 注册、恢复后状态切换和应用生命周期。改变某项业务规则时，先从上表的领域模块及其测试入手。
