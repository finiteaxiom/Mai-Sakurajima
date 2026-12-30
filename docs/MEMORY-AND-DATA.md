# Memory 与数据

本文说明 Mai 当前的数据模型、持久化边界和 state ownership（状态所有权）。系统整体结构见 [ARCHITECTURE.md](ARCHITECTURE.md)，聊天中这些数据何时被读取和更新见 [CHAT.md](CHAT.md)，跨版本历史见 [MIGRATION-v6.md](MIGRATION-v6.md)。

## 使用范围、修订与暂停联系

记忆条目可以带有可选的 excludeReply、excludeReel 和 quietUntil 字段。旧数据缺省时沿用原行为，无需重建数据库。回答停用会从记忆检索中移除条目，暂停只影响主动联系。可以快捷暂停 24 小时，或按本机时间指定将来的截止时刻，保存的时间戳跨重启有效。短片隐藏作用于关联的置顶经历、项目、纪念物和后续手记选材。关联依赖来源消息标识或原文匹配，不会清除当前对话里用户发过的话，也不能保证辨认所有同义改写。已经生成的文件、原始独立记录与备份保留。

展开记忆详情可以查看和恢复已有的修订文本。单条删除保留规范化文本的 SHA-256 摘要用于阻止相同内容被自动写回，沿用已有修正规则数量上限。新删除的明确喜好还保留一份归一化偏好摘要，可识别「我喜欢薄荷茶」「用户偏爱薄荷茶」等有限改写。此规则不回溯旧摘要，也不做通用语义判断。手动添加相同事实可解除拦截。「这是误会」另保留原有纠错证据。

主进程仅在内存中保留最近一次单条纠正操作的撤销信息，30 秒后失效。支持修正、确认、标记误会、删除、恢复旧版本和调整使用范围。记忆或纠错规则发生后续变化、数据重载或程序重启后，旧撤销请求不会覆盖新数据。清空全部记忆不支持撤销。

全局暂停写入本机设置，到下一个本地日历日早上 8 点截止，跨重启继续有效。到期时错过的追问至少再等一个追问间隔。主动预览、用户设置的闹钟和专注计时独立处理。

消息收藏、表情回应和引用关系保存在窗口的 `localStorage`（`mai.letters.v1`），记录来源会话 ID、消息 ID、消息时间和标记，不复制消息正文。阅读书签和场景收藏也只留在本机窗口。这些偏好不随应用备份导出。原消息删除后，书签或引用无法还原原话。

## 三类概念

- **Persistent Data（持久化数据）**：退出后仍保留的 JSON 数据、知识索引、备份与安全存储的 Secret。
- **Runtime State（运行时状态）**：窗口引用、timer、进行中的网络请求、导入进度、缓存和服务实例；它们不等同于用户记忆，重启后不会从 `memoryState` 恢复。
- **State Owner（状态所有者）**：定义一个共享可变子域正常 mutation 的模块。调用者仍可负责 save、broadcast 和 scheduling（调度）；Owner 不因而接管所有副作用。

Reader（读取方）可以消费公开状态或上下文。Writer（写入方）必须经过 Owner 的公开边界，或在尚未形成边界的旧编排路径中由 Main 明确负责；读取不等于拥有写入权。

`ActionSession` 是独立的运行时状态：它保存行动请求、状态、结果、错误，以及未来可能出现的工具日志。它不属于 `memoryState`，不得写入 Chat sessions、长期 facts、Shared Life、Mind 或 Persona Prompt。若某次行动将来值得记住，必须另行经过明确的用户确认或记忆提炼决策。

## 存储位置与 Schema

应用 appId 为 `com.mai.sakurajima.desktop`，数据目录为 `%APPDATA%\\Mai Sakurajima`。主要文件为：

| 数据 | 存储与保护 |
|---|---|
| `memoryState` | `mai-pet-memory.json`，当前 Schema v18 |
| `settings` | `mai-pet-deepseek-settings.json`；DeepSeek API Key 优先使用 Electron `safeStorage` 加密 |
| `knowledgeState` | `mai-knowledge-index.json` |
| Work Project / WorkSession | `mai-work.json`；由 `src/archive/work-store.js` 独立原子写入，不与 Chat sessions 混存 |
| 自定义资源 | userData 中的自定义壁纸与麻衣/用户头像 JPEG |
| 自动备份 | `backups/mai-backup-*.json`，由 `src/persistence/automatic-backup-service.js` 原子写入；不会自动删除已有备份 |

`src/persistence/json-persistence.js` 在目标同目录创建独占临时文件，写入并同步后直接替换目标；替换失败时保留旧目标、清理临时文件并向调用者抛错，不先删除目标。Memory、Settings、Knowledge 和 Work 保存失败时，Main/WorkStore 回滚内存快照并将错误返回调用方。缺失文件、JSON 解析错误和访问错误分别处理；访问或写入错误会停止安全加载，不会被当作空数据。

Memory、Settings、Knowledge 与 Work 文件 JSON 损坏时，Mai 先用原始字节创建 `.unreadable-*.backup.json`，成功保护后才可写入规范空状态；保护或恢复写入失败会中止启动并保留源文件。Memory Schema 升级前的 `.before-v18-from-v<旧版本>.backup.json` 也必须先成功创建；同名备份内容冲突或创建失败时不提交升级。WorkStore 的损坏恢复遵循相同规则。

`WorkStore` 保存项目名称、每个项目显式选择的 Workspace、WorkSession 的用户消息、最终回复、终态与最小操作结果；不保存文件正文、完整内部 Event trace、reasoning content、Secret 或完整模型 Context。加载时要求根节点为对象；`projects`、`sessions` 可以在旧数据中缺失，但只要存在就必须是对象数组；旧会话也可省略 `messages`，消息可省略 `operationResults`。存在的消息和操作结果必须满足对应的对象、数组及必需字段结构，避免归一化静默过滤坏记录。解析错误与已识别结构错误会先保护原始字节，再恢复默认状态；若原文保护或恢复写入失败，该实例会拒绝后续 mutation。归一化异常会先尝试保护原文件，随后锁住该实例；访问错误单独传播。任一加载失败后，后续保存保持阻断，直到一次显式 `load()` 成功，避免调用方捕获错误后覆盖源文件。

## `memoryState` 主要结构

```text
memoryState (Schema v18)
  ├─ sessions / activeSessionId
  ├─ facts / memoryCorrections / behaviorPatterns
  ├─ mind / relationship / world
  ├─ episodes / topicThreads / timeline / people / memoryDigests
  ├─ projects / habits / continuityMeta
  ├─ lifeItems / assistant
  ├─ moments / momentsMeta
  ├─ livingSpace (letters / hearts / birthday?)
  ├─ sharedLifeMeta / hubMeta / memoryMeta
  ├─ reality.weather
  └─ legacyAgentArchive
```

### 生活空间

`living:change` 只接受聊天主窗口的信件操作和朋友圈喜欢状态，沿用 Memory 写保护、备份和恢复。信件按本机日期送达，日期限制属于界面行为。正文随本地 Memory 和备份明文保存，不加密，不进 Prompt，不自动发送。共同时光按现存聊天记录中用户发言的本地自然日去重。

v18 为 livingSpace 增加可选生日月日（MM-DD），保存空值即可清除。日期以本机日历为准。首次聊天日、连续天数和纪念信从保留的用户发言日期推算，删除记录会影响计算。生日、相遇周年、跨年与圣诞信件在相应日期展示，连续 3、7、30、100 天各解锁一封纪念信。它们不会写进模型记忆或自动发送。

「日记与偏好」中展示的信笺、书签、花、印章、相片和年册从保留的聊天日期、已完成专注、已完成计划更新日期和星标事件推算。生日与冬季节庆当天的聊天也可留下纪念物。列表只含类型和日期，展开时由主进程核对记录，按需提供摘要或最多 160 个字符的原话和定位标识。隐藏偏好只在本地 localStorage 中保存类型，不删除源记录，也不进入数据备份。

日记单独保存在 userData 下的 `mai-room-journal.json`，明文存储，日记正文不进入聊天上下文或长期记忆。手动生成草稿只向内置模型提供当天的足迹摘要，另行确认才会保存。自动整理默认关闭，开启后从当天起，应用启动及每 15 分钟检查一次，21 点后整理当天，可补最近七个已到时间的日期。只整理有记录的日期，包含聊天发生与否、专注时长、已完成计划或星标回忆标题，不摘抄消息和信件。自动生成的条目可以随晚间记录更新。旧版没有自动标记的正文、手动保存的正文都不会被覆盖。删除会保留日期标记，禁止自动重建。日记独立于来源，删除聊天不删除已有日记。文件损坏时保留原件并拒绝写入。

已有的 `mai-residence.json` 只用于兼容旧备份。应用不再推进旧场景状态，不向聊天提供这些数据。新安装不会主动创建该文件。

两份文件作为可选字段随完整备份和自动备份以明文保存。分享备份前请注意隐私。恢复时先检查内容和目标路径，再和其他应用数据一起提交或回滚。旧备份未包含的部分保留本机原样。损坏的文件会被保护，不会被恢复操作覆盖。

回忆短片按用户选定月份或年份汇总非附件聊天的天数、已完成专注、最多两条星标事件和该时段更新的已完成计划。照片须通过单独的系统选择器指定，沿用聊天图片安全校验，预览不写入历史。导出时由用户选择新的本地 WebM 文件，最多 64 MiB，短片可能包含隐私信息。输出文件由用户管理，不属于应用备份。只有主动点击「请麻衣写片尾」才向内置模型发送所选时段的主题摘要，排除统计数字、信件和照片，不经过普通会话上下文。可编辑寄语只在制作窗口内保留。

### 聊天记录

聊天窗口把各段历史按时间排在一起，存储仍沿用 Schema v18。`sessions` 保留每段的 ID、标题、创建和更新时间及原消息，`activeSessionId` 指向当前写入段。旧记录无需合并或重新编号。只读的 `legacyAgentArchive` 和旧 Work 项目都不参与聊天查询或模型上下文。

每段最多写入 2000 条消息，单条新消息最多 12000 个字符。连续聊天为完整一轮预留位置，空间不足时在提交阶段自动续段。即使已有 200 段也能续写，无需删除旧记录。旧接口手动新建会话仍受 200 段上限约束，未指定 `timeline: true` 的旧发送请求在段满时仍会收到 `CHAT_HISTORY_LIMIT_REACHED`。已有超限记录在加载、保存和恢复时保持完整。

`chat:get-timeline` 按时间正序返回一页消息，默认读取最近 100 条，单次最多 200 条。可按关键词、当地日期和消息 ID 筛选。收藏筛选的 `ids` 可混用旧消息 ID 和 `{sessionId, messageId}`，后者能区分不同段中同名的消息。用 `around` 定位原话后，继续翻页以 `before` 或 `after` 指向的消息为界，不重复该条。游标只用于分页，长期引用使用会话 ID 和消息 ID。`chat:locate-source` 的 `readOnly: true` 路径只返回定位信息。浏览和检索都不会改动当前写入段。

`chat:delete-messages` 接受一对会话与消息 ID，或完整的起止日期。单条必须唯一匹配。按日期删除覆盖本地首尾两天及其间的所有聊天消息，关键词和收藏筛选不缩小删除范围。删除前由用户确认，主进程检查发送窗口、写保护和进行中的请求。删除只改动相应的聊天记录，保留原段 ID、长期记忆及修订证据、已有备份和日记。若删掉等待回复所依据的末条消息，会同时停止相应追问。保存失败会回滚。

### Long-term memory 与共同生活

- `facts` 是带 category、canonical key、置信度、来源、时间状态和有限 evidence trail 的长期事实；同一 key 的当前事实冲突会被规范化为一条 current，其余保留为 historical。
- `memoryCorrections` 记录用户对记忆的更正、驳回或保护规则。
- `episodes`、`topicThreads`、`timeline`、`people` 与 `memoryDigests` 保存共同事件、待续话题、时间线、人物和摘要。它们不是原始聊天记录的替代品。
- `projects`、`habits` 与 `continuityMeta` 保存跨会话的计划/习惯连续性；`lifeItems` 保存用户明确添加或对话中提取的生活事项与承诺。
- `moments`、`momentsMeta` 保存私人朋友圈内容、评论与发帖时间。

开启记忆后，普通聊天和私人动态的用户评论都可留下待续话题。`src/life/topic-follow-up.js` 用本地日期和有限的短句规则识别近期面试、考试、答辩、比赛、复诊等个人近况。明确要求提醒的内容走单独的待办校验。带日期的近况用 `care/日期/事项` 在 `topicThreads` 中去重，保留原话证据和来源会话。`nextFollowUpAt` 表示最早可以问候的时间，不代表活动的实际起止时间。问过后更新 `followUpCount`，用户明确表示不想再聊或事情已结束时，匹配到的话题会暂停或结束。

### Persona continuity

- `mind` 保存麻衣的持续情绪和关系语境，例如 mood、energy、intimacy、trust、activeTopic 与 pendingQuestion。普通聊天次数、夜晚或暧昧用语不会自动推高关系；关系变化必须来自受限的明确事件。
- `relationship` 保存主动消息与女友跟进所需的等待/计数信息，例如 waiting session、最近用户/陪伴消息时间和 follow-up count。它与 `mind` 相关，但不是同一个字段。
- `behaviorPatterns` 是受限、可追溯的行为线索摘要，而不是心理画像或另一套关系系统。当前仅允许 `late_sleep`、`procrastination`、`overthinking`、`regular_study`、`exercise`；每条线索需要来自独立、可定位的用户消息，最多保留 8 条来源。只有本轮话题直接相关时才进入 Persona Prompt，且不会向用户展示内部标签、分数或计数。

### Assistant 与现实状态

`assistant` 包含 Promise、专注记录、当前专注、获授权的前台应用聚合使用、晨间/晚间简报、Mai plan 与主动提醒台账。前台应用感知默认关闭，只保存进程名称和聚合时长，不保存窗口标题、键盘输入、截图、网页或文档正文。

`world` 维护可用于陪伴语境的本地世界状态；`reality.weather` 是按设置启用的天气缓存。它们都属于持久化数据，不是 Provider 返回的模型状态。

## State ownership 与合法 writer

| 子域 | Owner / 正常 mutation boundary | Reader | 保存、广播与调度 |
|---|---|---|---|
| `sessions`、`activeSessionId` | `src/chat/conversation-state.js` 维护会话、自动续段、追加及删除消息 | Chat、`chat-timeline.js`、主动消息、迁移规范化 | ChatService 提交回复，session-service 协调记录管理与保存 |
| `mind`、`relationship` | `src/life/companion-state.js`：正常化、turn 更新、关系等待与主动消息记录 | Prompt、关系 UI、主动消息 | Chat、主动消息与设置编排决定副作用 |
| `assistant` | `src/life/life-assistant.js`：默认值、normalization、focus、briefing、app usage、cue ledger、Promise 回应 | 生活助手 UI、Prompt、主动消息 | assistant-service 与 reminder-service 协调事项、保存、广播及计时 |
| `settings` | settings-store 加载和保存，旧凭据经 `safeStorage` 路径处理 | Renderer 的公开设置、Provider、窗口 | Main 保存并通知窗口 |
| `knowledgeState` | Main 知识资料流程，使用 `src/knowledge/knowledge-engine.js` / `src/knowledge/knowledge-importer.js` | 知识 UI、Chat context | knowledge-store 保存索引，knowledge-refresh 通知窗口 |
| Work Project / WorkSession | `src/archive/work-store.js`：项目、Workspace、Work 会话、用户/最终消息与操作结果 | 设置中的历史记录 | 启动迁移与备份恢复 |

下表列出各子域的计算模块和写入路径。

| 子域 | 当前计算/规范化模块 | 当前 Writer 场景 |
|---|---|---|
| `facts`、corrections、历史召回 | `src/memory/memory-engine.js`、`src/memory/memory-extractor.js`、`src/memory/context-engine.js` | memory-service 处理提取、合并与重建，memory-ipc 接收手动操作 |
| `episodes`、`topicThreads`、`timeline`、`people`、digests | `src/life/shared-life.js`、`src/life/topic-follow-up.js`、`src/life/life-hub.js` | chat-turn-state 合并近况和话题，contact-service 记录主动询问，shared-life-service 维护记录，life-hub-rebuild 重建索引 |
| `projects`、`habits`、`continuityMeta` | `src/life/continuity-engine.js` | chat-turn-state 合并候选，planning-service 维护项目与习惯 |
| `lifeItems` | `src/life/intelligence.js` 的事项规范化与 planning-service | 手动 CRUD、Chat commitments、提醒与 assistant Promise 联动 |
| `moments`、`momentsMeta` | `src/life/moments.js` | moments-service 处理发帖、评论与排程 |
| `behaviorPatterns`、`world`、`reality.weather` | `src/life/intelligence.js`、`src/life/world-engine.js`、`src/chat/chat-prompt-context.js`、`src/chat/chat-reality-context.js` | Chat 后处理；Prompt 与现实上下文先只读准备，再由仍有效的最终请求提交；设置或显式天气刷新 |

这张表描述的是当前事实，不是重构待办。若未来要收束某个子域，必须先盘点 writer、建立契约测试，并避免把 save/broadcast/scheduling 混入纯状态模块。

## 检索、Prompt 与写入约束

事实召回按 Core / Relevant / Recent 分层动态选择，默认总数受限；相关性高于新近性。历史事实和 uncertain 内容默认降权，只有明确询问过去时才提高权重。facts、共同事件、人物/摘要与历史聊天片段会相互排除重复证据，避免同一件事多次灌入 Prompt。

`retrievalCount` 与 `lastRetrievedAt` 记录实际进入上下文的事实；`useCount` 不参与召回排序，避免“越被召回越容易继续被召回”的反馈循环。assistant 或模型文本不能单独成为用户事实来源；没有可定位用户原话的记忆应保持不确定或拒绝写入。

## 备份、恢复与迁移

完整备份格式 v2 包含 Memory、Settings（移除 API Key 及加密凭据字段）、Knowledge 索引/文档 chunks、Work 项目与工作记录、自定义壁纸和头像 JPEG；Knowledge 文档的外部 `sourcePath` 只作为引用，不会复制外部源文件。自动备份、手动完整备份和数据导出共用该数据快照和凭据排除规则。旧格式 v1 仍可读取；因旧备份没有 Work 和资源字段，恢复时保留当前 Work 与自定义资源。恢复任何格式都忽略备份中的凭据并保留本机当前 API Key。

`src/persistence/backup-restore.js` 在候选快照上完成校验、归一化、生活索引重建和资源检查，并创建一份不含凭据的恢复前自动备份。Memory、Settings、Knowledge、Work、壁纸与两张头像通过 `src/persistence/file-set-transaction.js` 的恢复日志和原字节副本共同提交；中途失败会回滚，若进程中断则下次启动先恢复事务，再加载产品数据。缺失自定义资源会明确报告并回退相应外观选择；外部 Knowledge 源文件不属于备份内容，恢复后不可访问的引用会在结果中列出。恢复不会清理既有历史备份。

如果恢复在当前进程内无法完成回滚，Main 会进入 `restore-rollback-failed` 数据保护状态：Memory、Settings、Knowledge、WorkStore、自动/手动备份、数据导出、自定义资源导入/删除及退出保存都拒绝写入；后台定时器停止，已在等待中的异步资源导入在提交文件前重新检查保护状态。Chat UI 会持续显示恢复失败、写入已停止和重启重试步骤，不会报告恢复成功。普通提交失败但事务已成功回滚时，保护状态仍保持可写。下次启动必须先成功处理事务日志及原始副本，Main 才开放产品数据加载和写入；启动恢复失败则停止启动，不执行退出自动保存。

新 API Key 只允许写入通过验证的 Electron `safeStorage` 加密字段；安全存储不可用时保存请求失败。已有旧明文 Key 在安全存储可用且加密回读验证成功前保留在本机设置中，并在 UI 显示处理提示；它不会进入备份或导出。

启动时会检查每日自动备份；用户也可通过 UI 创建、列出、恢复和导出备份。备份与恢复必须保留 Schema 兼容性，且不导出 API Key。

当旧 `memoryState.version` 低于 v18 时，Main 会在同一数据目录创建一次 `mai-pet-memory.before-v18-from-v<旧版本>.backup.json`，再规范化到 v18。早期版本需要的历史重建只在相应旧版本路径运行；重复启动不会反复创建相同升级备份。完整历史与回滚注意事项见 [MIGRATION-v6.md](MIGRATION-v6.md)。

## 大型聊天库的 SQLite 事务

启动时先完成多文件恢复，再合并未完成的聊天事务。已加载的记忆 JSON 达到 2 MiB 时，在首次保存前保留一份 `mai-pet-memory.json.before-sqlite.backup.json`，后续按会话与其余状态分别写入 `mai-pet-memory.json.sessions.sqlite`。首次迁移在临时库中逐行回读校验，提交使用同步事务。小型数据继续直接原子替换 JSON。

运行中 JSON 可能落后于最后一轮，导出和自动备份读取完整内存状态。正常退出、重新加载、还原备份之前先合并为兼容的 JSON，再移除事务库。异常退出后下次启动会校验源快照和事务校验值。发生冲突或损坏时停止写入并保留原件。请使用应用内备份，手工拷贝前请完全退出应用，异常退出后请保留整个数据目录。
