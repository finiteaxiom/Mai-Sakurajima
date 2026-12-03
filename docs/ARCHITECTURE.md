# Mai 当前架构

本文是 Mai 当前实现的系统结构说明。数据字段、持久化与 state ownership（状态所有权）的详细规则见 [MEMORY-AND-DATA.md](MEMORY-AND-DATA.md)；单轮聊天顺序见 [CHAT.md](CHAT.md)。

## 产品与进程边界

桌宠与聊天窗口通过 preload 窄 IPC 访问 Main。聊天由 ChatService、ChatRequestService、ModelGateway 和 EmbeddedModelProvider 完成。系统选择器允许用户附上一份本地文本；Main 持有该轮的附件内容。选定文件不会授予目录访问权。旧 Work 数据在设置中只读展示，并随既有备份恢复。

## Main Process 的当前角色

`main.js` 是应用的 composition root（依赖组合根）：初始化 storage、Provider、Chat service、窗口和 IPC，并在退出时协调保存与清理。它也仍承载不少历史遗留的业务编排、设置、备份、生活数据和 IPC handler；因此它**正在向协调层演进，但目前并不是只有 bootstrap 的薄文件**。

后续只在某项职责自然变更时，以明确边界小步提取。不得为了缩短 `main.js` 或统一文件命名强行拆开高度耦合的 Chat、Prompt、Memory 或 Schema 流程。

## 已实现的模块边界

| 范围 | 当前模块与职责 | 不负责 |
|---|---|---|
| 窗口与托盘 | `window-manager.js` 创建并管理 pet、chat、timer、assistant 窗口、托盘与关闭行为 | Chat、Memory、Persona、Provider 规则 |
| 桌宠显隐 | `pet-visibility.js` 管理悬停/显隐定时器 | 业务状态与 Prompt |
| 桌宠衣橱 | `pet-wardrobe.js` 校验固定服装 ID 并调用 Main 保存设置；`renderer/pet-catalog.js` 与 `pet-sprites.js` 提供静态动作目录和共同播放器；详见 [PET-WARDROBE.md](PET-WARDROBE.md) | Chat、Memory、Voice 生命周期、动态脚本或外部资源加载 |
| 领域 IPC | `assistant-ipc.js`、`timer-ipc.js`、`workspace-capability-ipc.js` 只注册各自 channel，并通过窄回调调用 Main 编排 | Prompt、持久化策略、跨域状态规则 |
| Chat 文件附件 | Main 按会话保存一次性附件，限制类型、内容和大小 | 目录授权、长期记忆、任务执行 |
| Renderer Chat turn 投影 | `renderer/chat-turn-coordinator.js` 管理当前视图 turn token、session/view generation、乐观消息与 pending 清理、取消确认和 Voice 流订阅释放；同 session 完整 hydration 也会废弃旧投影 | Main 请求 AbortController、Provider、持久化与结构化状态候选 |
| Chat 请求生命周期 | Main 通过 `chat-request-lifecycle.js` 为 Chat 与主动请求绑定 requestId、session、sender 和取消信号；取消在会话切换、删除、窗口关闭、恢复和退出时生效 | Renderer 请求不能直接拥有 AbortController 或放宽持久化策略 |
| Chat 编排 | `chat-service.js` 协调一轮消息与副作用；`chat-turn-state.js` 分开追加会话记录和消费普通 Chat 的结构化状态候选 | Prompt 组装、供应商协议 |
| Chat 请求与上下文 | `chat-request-service.js` 控制上下文预算、执行普通/流式请求并解析结果；`chat-prompt-context.js` 只读生成 Prompt 与状态变更计划，`chat-reality-context.js` 准备可验证提交的现实上下文 | 会话持久化、生活数据更新；只有 Main 确认请求仍有效后才提交最终上下文计划 |
| 模型访问 | ModelGateway 与 EmbeddedModelProvider 调用本机固定推理程序 | 文件访问、界面状态 |
| 会话状态 | `conversation-state.js` 负责 sessions、active session、创建/选择/删除/重命名和追加消息的正常 mutation | 保存、广播、Prompt、模型请求 |
| Mind / Relationship | `companion-state.js` 写入 `mind` 与 `relationship`，复用 `intelligence.js` 的纯计算 | 保存、广播、主动消息调度 |
| Assistant 状态 | `life-assistant.js` 负责 `assistant` 的默认值、规范化、专注、简报、应用使用、提醒台账和 Promise 状态变换 | 跨域 life item 写入、保存、广播、调度 |
| 记忆与生活算法 | `memory-engine.js`、`memory-extractor.js`、`shared-life.js`、`life-hub.js`、`continuity-engine.js`、`moments.js` 提供提取、选择、合并和规范化逻辑 | Provider、窗口、IPC 注册 |
| 知识资料 | `knowledge-engine.js` 与 `knowledge-importer.js` 管理用户明确导入的本地资料与检索索引 | 后台任意扫描 |
| 持久化与备份 | `storage.js` 固定数据目录；`json-persistence.js` 提供可传播错误的同目录临时文件替换；`file-set-transaction.js` 管理多文件恢复和启动回滚；Main 在启动事务恢复成功前不加载产品数据，事务回滚失败后冻结 Memory、Settings、Knowledge、Work、自定义资源和后台保存入口；`automatic-backup-service.js` 写每日备份且保留既有备份；`backup-engine.js` 提供版本化备份、恢复与导出校验 | 业务决策 |

`main.js` 仍直接注册其余 chat、settings、knowledge、backup、window 与 proactive IPC。这是当前实现，不应被文档描述成已经完全模块化。

## IPC 与副作用

语音功能已全部移除：没有语音输入、朗读、声音分析、通话、语音设置或 `voice:*` IPC，也不加载本地语音引擎。Chat 维持原有文字调用链；窗口拒绝媒体权限。旧 settings 中的 voice 字段仅作不启用、不下发、不改写的兼容数据保留，聊天历史和用户数据路径不变。

Preload 只暴露预定义 channel；Renderer 不得构造任意文件路径、读取 Secret 或绕过 Main。专门的 voice、assistant、timer IPC 注册器只接收它们需要的回调。其余 channel 暂由 `main.js#registerIpc()` 注册。

状态模块和纯算法模块不默认保存、广播或调度。通常由 Main 的业务编排在 mutation 后决定是否调用 `saveMemory()`、`saveSettings()`、窗口广播、提醒调度或主动消息调度。这个分离避免把持久化和 UI 副作用隐藏在纯状态操作中。

## State ownership（状态所有权）

共享可变状态的 Owner、合法 writer 与读取方不能混为一谈：Owner 定义正常 mutation 边界；编排层可调用该边界，再负责保存与广播。当前已经明确的边界如下。

| 状态 | Owner / 正常写入边界 | 主要 Reader | 编排者 |
|---|---|---|---|
| `memoryState.sessions`、`activeSessionId` | `conversation-state.js` | Chat、历史 UI、主动消息 | Main / ChatService 调用后保存与广播 |
| `memoryState.mind`、`relationship` | `companion-state.js` | Prompt、主动消息、关系 UI | Chat、主动消息、设置流程 |
| `memoryState.assistant` | `life-assistant.js` | 生活助手 UI、Prompt、主动消息 | Main 负责 life item 联动、保存、广播与 timer |
| `settings` | Main 的 settings 流程与安全存储路径 | Renderer 的公开设置视图、Provider、窗口 | Main 保存与通知 |
| `knowledgeState` | Main 的知识资料流程，使用 `knowledge-engine.js` 规范化 | 知识 UI、Chat context | Main 保存与广播 |
| 历史工作记录 | WorkStore | 设置中的只读归档 | 备份恢复保留项目和会话 |

其他 `memoryState` 子域仍主要由 Main 编排，并借助对应纯领域模块规范化。它们不是已经实现的独立 state service；详见数据文档的“仍由 Main 协调的子域”。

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

长期方向是让 `main.js` 更集中于启动、依赖组合、IPC 注册和生命周期协调，并让共享状态经过明确领域边界。但这是方向，不是当前事实，也不授权引入 Event Bus、Service Container、CQRS、Repository、Agent 框架或大型 DI 框架。架构必须服务于陪伴产品的稳定性、数据兼容与可测试性。
