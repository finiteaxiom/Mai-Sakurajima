# Chat（聊天）

本文是 Mai 当前单轮 Chat Pipeline（对话链路）的说明。整体模块边界见 [ARCHITECTURE.md](ARCHITECTURE.md)，数据字段与 owner 见 [MEMORY-AND-DATA.md](MEMORY-AND-DATA.md)。

## 职责边界

`ChatService` 负责普通单轮对话的业务编排和可见副作用：会话落盘、记忆/生活更新、状态广播与回复交付。`ChatRequestService` 负责 Prompt、上下文预算、模型请求与结果解析。模型访问只能经过 `ModelGateway -> Provider`。

桌面聊天固定使用随包 Qwen3.5-4B。设置读取、恢复和重试都使用内置模型；模型不可用时提示修复安装。

### 临时聊聊与地点提示

从会话标题进入「临时聊聊」。临时对话只收文字，窗口保留本次对话，下一轮最多带入前 24 条消息，仍受内置模型预算限制。关闭时取消请求并清空。主进程校验发送方，使用独立请求标识和固定人格，跳过天气、历史检索、长期记忆、上下文提交、开发缓存诊断和普通回复的所有写入与广播。运行日志仍可记录请求成功或失败等不含正文的元数据。

普通聊天从「聊一会儿」返回时可以手动带上场景名。主进程只接受已知地点名称，将它作为本轮场景提示，附件名额不变。可见回复仍会作为普通聊天记录保存。新回复下的「本轮提供了几条记忆」反映最终提示词中带入的记录。按标识查看当前可读版本，不证明模型依据哪条记录作答。

流式回复中断时，已经显示的片段在当前页面标为「回复中断」，不进入下次发送的上下文。发送框空白时恢复原文，保留用户后续输入的草稿。主动停止走独立取消流程。

### 本轮附件

输入框「＋」调用原生选择器，一次选择一份 TXT、Markdown、PNG 或 JPEG。Main 对文件做大小、类型和敏感内容校验，向界面返回文件名与会话绑定的一次性标识。发送前可以移除。图片带缩略图，发送时只使用选取时的快照。图片直接交给内置模型视觉分支，普通文本附件仍使用有预算的摘录。视觉轮次跳过时间快捷回复，沿用普通的取消、历史提交和附件记忆隔离。聊天不能浏览或修改文件夹，也不能访问旧 Work 项目目录。

发送前可在图片预览旁选择「选区放大」，拖动框选或输入原图像素坐标。确认后本轮只发送从原始快照裁出的区域，最多放大三倍，最长边不超过 1600 像素。取消保留先前选择，「恢复整图」可撤销选区。

发送图片后，气泡显示「麻衣正在看图」。要求精确抄录时，视觉提示要求模型只返回所问字段，保留大小写、小数和单位；字迹模糊时仍可能误读。普通看图保留聊天口吻。视觉引擎输出正文边界后，回复随生成进度浮现；没有边界的纯文本在生成结束后显示。减少动效时直接呈现文字。

附件轮次沿用聊天的持久化边界，仅保存用户消息和可见回复。文件内容不作为消息或记忆候选交给存储。既有记录中的来源标记继续支持恢复和历史过滤。

## 当前请求生命周期

渲染端由 `chat/composer.js` 协调发送与取消，`attachment-controller.js` 管理待发送附件，`conversation-history.js` 保存会话草稿和阅读位置。长会话由 `message-list.js` 按可视区域挂载 96 条历史消息，以占位元素保留滚动范围。跨消息选择时临时保留已选内容，结束选择后收回窗口。新到消息独立追加，存储容量与模型上下文预算仍由主进程管理。

```text
Renderer chat:send
  -> Main chatSendHandler
  -> ChatService.send
       -> sanitize messages
       -> runChatRuntime
            ├─ directLocalTimeReply（确定性现实时间回答）
            └─ ChatRequestService.request
                 -> realityContext（准备按设置读取/刷新的天气上下文）
                 -> renderSystemPrompt（只读生成 Prompt 与状态变更计划）
                 -> context budget trim
                 -> 检查请求仍有效并提交最终 Prompt / 现实上下文状态
                 -> saveContextState
                 -> ModelGateway.generate / stream
                 -> EmbeddedModelProvider.complete
                 -> parseStructuredReply
       -> 再次检查请求仍有效
       -> captureTurnState
       -> noteUserReply + conversationState.appendConversationTurn
       -> applyReplyState 与普通 Chat 候选合并（Workspace 不消费候选）
       -> 一次 saveTurnState（失败则恢复内存快照并返回错误）
       -> shared-life/life-hub broadcast + girlfriend follow-up schedule + reply delivery
  -> IPC 返回 reply、sessionId 与公开 sessions
```

会话的创建、选择、重命名、删除与清空由 `src/chat/session-service.js` 协调。实际切换时先清掉附件并取消旧会话请求；再次选择当前会话保留附件和请求。

`src/chat/chat-request-lifecycle.js` 由 Main 持有每轮请求的 requestId、sessionId、senderId 与 `AbortController`。同一 session 同时只接受一轮 Chat 请求；用户开始新一轮时，会取消该 session 尚未完成的主动问候或女友跟进。停止按钮、切换或删除会话、清空历史、关闭 Chat 窗口、开始恢复和应用退出都会使对应请求失效。Provider 的取消范围覆盖本地推理进程和输出管道；流式增量只会送给仍然有效的请求。

Renderer 的 `src/renderer/chat/chat-turn-coordinator.js` 只拥有当前视图的 turn token、session/view generation、乐观消息与 pending 清理、取消确认和订阅释放；它不拥有请求 `AbortController`，也不决定 Main 的持久化。任何完整 Chat state hydration（包括同一 session 的重新加载）都会使旧 Renderer turn 失效并请求 Main 取消对应 session，避免旧 `finally`、迟到回复或流式完成覆盖新视图。主动消息后的会话列表刷新走有 generation/turn 序号校验的 metadata-only 路径，不重新加载消息视图；已有 turn 期间的迟到刷新会被丢弃。

设置中的旧 Work 记录由 Main 只读提供。恢复备份后，界面会重新读取当前展开的归档。

请求完成后的会话消息与长期状态候选在同一段 Main 编排中提交。若保存失败，`ChatService` 会恢复本轮前的内存快照，IPC 返回错误，不发送成功回复或状态通知。保存成功后才广播状态和交付回复。取消或过期的请求不会进入该提交路径。

`directLocalTimeReply` 只处理符合条件的简短“当前时间/日期”问题，不请求模型；它也经过 Main 的请求生命周期、会话追加和单次持久化流程。流式请求把增量经现有 callback 送往 Renderer，最终仍只落下一条完整助手消息。

## 会话与状态更新顺序

模型或本地回复产生后，`chat-turn-state.js#appendConversationHistory()` 调用 `src/chat/conversation-state.js` 的 `appendConversationTurn()`，将最新用户消息与助手回复写入正确 session，并保持 `activeSessionId` 合法。Workspace 轮次同时为两条消息标记 context 来源，后续历史重建不会把这类用户消息重新提炼成长期数据。

随后 `chat-turn-state.js#applyReplyState()` 与 `ChatService` 按本轮策略编排：

1. 所有 Chat 回复都可以写入关系等待状态，并保存正常用户消息和最终助手回复；
2. 普通 Chat 可更新 `mind`、受限的 `behaviorPatterns`、episodes、topics、people、projects、habits、`world`、commitments 与长期记忆；
3. 附件轮次 不消费本轮模型结构化候选，也不从本轮用户消息生成长期状态；
4. `ChatService` 保存本轮前的状态快照，统一提交消息、关系状态和允许的长期候选；提交失败会恢复内存快照，并使 IPC 返回错误；
5. 提交成功后才广播状态、安排女友跟进并交付回复。

`ChatService` 不直接实现会话数组 mutation，也不把 Prompt 或供应商协议复制进自己。状态 Owner 只负责状态变换；保存、广播和调度仍由 Main / Chat 编排决定。

Chat 历史列表显示所有有效会话，包括空的命名会话；侧栏只显示最近会话预览。历史记录和已保存消息不会因超过新写入上限而在加载或保存时被截断。Chat 新写入最多 200 段会话、每段最多 2000 条消息，单条新消息最多 12000 个字符；会话或消息超限会在模型调用前拒绝。Prompt 与 Renderer 的在用上下文仍按各自预算裁剪，完整记录继续保存在本地。

## Prompt 组成与顺序

`buildSystemPrompt()` 将稳定或仅随设置变化的系统指令放在前缀，随后才附加每轮检索和现实上下文。该顺序既保留全部 Prompt 内容，也让模型 Provider 可以复用尽可能长的安全前缀；Persona、Memory、Prompt 或 Schema 的重构不得随意改变它。

1. `BASE_SYSTEM_PROMPT` 与不含本轮线索的基础 `buildPersonaGuidance()`；
2. 固定的麻衣性格、由已有关系决定的对话分寸与主动联系偏好；
3. structured 模式下的 JSON 输出契约；
4. 仅与本轮用户文本相关的 `behaviorPatterns`；
5. `world` context 与可选天气等 external reality；
6. `mind` context、分层 facts、相关 episodes 与待续 `topicThreads`；
7. continuity、life-hub、跨会话历史片段与 life context；
8. 每请求重新读取的当前时间；
9. 可选 response instruction。

`current_time` 包含秒和 ISO 毫秒，必然随请求改变，因此放在所有可先复用的系统规则及动态业务上下文之后。它仍在同一条 system message 内，且位于最终 conversation messages 之前；时间、日期和相对日期回答仍以它为准。

`behaviorPatterns` 的基础人格规则与本轮选中的行为线索由不同函数拼接；两者文本和选中条件保持不变。只有选中的线索会进入动态区段，因此不会让每轮不同的检索结果破坏前面的稳定系统指令。

`src/chat/chat-prompt-context.js` 与 `src/chat/chat-reality-context.js` 在准备阶段只生成 Prompt、上下文和待提交计划，不直接改变持久状态。消息超出预算时先裁剪，再以裁剪后的消息重新构造 Prompt；`ChatRequestService` 只提交最终一次 Prompt 对应的 world、事实检索与 episode recall 元数据，以及仍与当前设置和请求匹配的天气结果。提交前会再次检查取消、会话和数据代次；通过后才调用 `saveContextState()`，再发起模型请求。保存失败会阻止模型请求并由 Main 的保存边界恢复内存快照。

默认 structured 回复包含 `reply`、桌宠 `action` / `emotion`，以及受严格证据约束的 memories、episodes、topics、people、projects、habits、commitments 和 `mind` 候选。`reply`（兼容 `content`、`message`、`answer`、`text`）是唯一 Critical 字段；动作、情绪和所有候选集合均可本地降级为既有默认值或空集合，不能单独造成重发。启用 `response_format: { type: 'json_object' }` 时，structured contract 只允许 JSON object：没有候选更新时使用空数组 / 空 `mind`，仍须给出非空 `reply`，不得要求模型改回普通文本。

当前 structured → plain-text fallback 的实际条件严格为：Provider 成功返回但 `rawContent` 为空、请求原本是 structured、尚未回退过、且 `finish_reason` 不是 `content_filter` 或 `length`。此时会在同一 turn 下再发一次 `structured:false` 请求；若是内容过滤、长度截断、Provider 异常、超时，或有效 JSON 缺少可见 reply，则不会自动重发，分别保持既有错误处理或本地解析结果。非空但非 JSON 的结果沿用既有普通可展示回复恢复，不会触发第二次模型请求。

## 记忆、人格与连续性约束

- 长期 fact、共同事件、人物、项目、习惯和承诺必须能追溯到最新用户原话；助手文本或无证据推测不能成为用户事实。
- `behaviorPatterns` 只在主题相关时进入 Persona guidance，不向用户显示内部标签或分数。
- `mind` 与 `relationship` 分别由 `src/life/companion-state.js` 的正常写入边界维护。普通聊天、聊天次数、夜晚或暧昧措辞不会自动推进关系。
- 会话列表与当前会话由 `src/chat/conversation-state.js` 维护；删除、切换、重命名、新建和主动消息也必须经过它。

详细数据模型与 writer 规则见 [MEMORY-AND-DATA.md](MEMORY-AND-DATA.md)。

## 错误、取消与兼容性

Provider 负责稳定错误码、超时、取消和流式协议；Chat 将错误返回给 Renderer，不把失败请求写成永久 pending 会话。IPC channel、请求/响应形状、Prompt 顺序、Schema v18 和历史记录读写都属于兼容性契约。

## 陪伴与回忆

「陪我一会儿」使用聊天窗口内的原生对话框，返回保留原来的页面和草稿。「聊一会儿」回到输入框。专注沿用同一个计时器，离开场景仍继续。环境音需要手动开启，离开时关闭。

可用工作区足够时，聊天窗口默认内容区为 1280×720，可自由调整大小。陪伴页按每幅原图的比例完整展示，保留余白，最多放大到原图物理尺寸的 1.2 倍。全景图下方空间充足时，时钟和说明移到画面外。16 张场景插画位于 `media/living/seasons/`，选景按钮与陪伴页静态画面使用同一张图。开启动效后，陪伴页在原图上播放 `media/living/motion/` 中同名的 8 秒、60 fps 无声循环。场景环境音单独控制。首帧就绪前及播放失败时保留原图。替换后运行 `node scripts/seaside/manifest.cjs --write` 更新尺寸。用 `MAI_SPACE_HD=1` 运行生活空间 smoke 可在 Electron 内模拟 150% 缩放，检查 16 张插画在四种窗口尺寸下的显示范围，并检查小屋背景、物品入口和纪念物。

欢迎页、朋友圈和今日书桌共用本地视频播放器。进入陪伴页时，播放器释放上一页的片段，仅播放当前场景。场景来自 `src/renderer/media/living/`，自动模式参考本机时间、季节、作息和已启用的有效天气缓存。播放器不请求天气。电池、锁屏、窗口隐藏、系统忙碌、减少动效或模型生成时切换为静态图。手选场景只对这次陪伴生效。运行 `node test/living-ui-smoke.js` 可在隔离目录检查 16 段循环播放、静态回退、小屋人物互动、页面返回、点赞、信箱和 WebM 导出。设置环境变量 `MAI_REAL_REEL=1` 可用已准备好的本地模型为隔离样本写片尾。

「海边小屋」按需加载本机 Three.js。Blender 导出几何、交互锚点和静态投影到 `studio/room-data.js`。实时模式下，拖动、滚轮和全景、书桌、窗边镜头都会重新投影交互位置。角色依照小屋活动选择落脚点，专注和到信会改变目的地。切换到湘南咖啡馆时改用 `studio/cafe-data.js`。模型生成期间保留镜头和位置，恢复实时视图时继续使用。在「布置」里可以换软装、摆件和灯光，调整三层音量，查看当前渲染和 Electron 进程采样。关掉环境音时不播放物件声。列车、水族馆、海边和雨窗有独立的前景动效。

实时角色以脚底为锚点，随镜头水平转动。两处场景在 `studio/layout.mjs` 中分别定义站位、摆件位置和镜头水平旋转范围。咖啡馆前排的桌子较高，低角度时可转动的范围较小。调整家具、镜头或动作素材后，运行 `node test/room-occlusion-smoke.js`，用四套服装的动作轮廓检查站位、行走和预设镜头。测试比较启用与关闭深度检测的画面，丢失超过 1% 的轮廓像素即报错。静态插画的位置和小物件之间的遮挡仍需查看实机截图。

静态模式与微型小屋共用五张透明图和 `seaside-light.js`。WebGL 不可用、窗口隐藏、系统限制、模型生成、减少动效、场景选择和其他弹窗覆盖时释放实时视图。启动程序无需 Blender 或 Remotion。开启 `MAI_3D=1` 运行生活空间 smoke 可检查镜头、缩放、生成暂停、静态回退、日记和渲染性能。资源构建见 [场景工作室](../scripts/seaside/README.md)。

聊天顶部月牙按钮切换沉浸聊天，默认关闭。宽窗口在右边展示桌宠和小屋，滚动历史消息时降低亮度。窄窗口使用浅背景，聊天和输入框保留原宽。旁边的全景按钮切换到房间背景和底部对话区。「今日小屋」提供起居室、阳台、放映室与便签。早晚仪式默认关闭，开启后只在陪伴页内触发。播放器只使用用户主动选择的视频或刚合成的短片，模型不参与视频分析。

回忆短片默认按月制作 30 秒视频。勾选「年度」后改为 60 秒，可以选择年份。年度版用房间光影视频开场，按有对话记录的季节生成章节。设置 `MAI_YEAR=1` 运行同一 smoke 可检查年度导出。也可以改为 15、30、45 或 60 秒，添加不超过六张照片并调整顺序。两种模式都在本机用 Canvas 和 MediaRecorder 合成，能够在小屋电视上播放。设置 `MAI_LIFE=1` 和 `MAI_3D=1` 可额外覆盖跨场景交互、视频播放、手记草稿、照片排序、电视放映和早晚仪式。海边、日记和沿途三种模板共用按节拍分配的时间轴，照片和长文字会多停留一会。设置 `MAI_ROAD=1` 测试旅行模板的月度导出，年度 smoke 导出日记模板。

陪伴页仅在海边小屋和湘南咖啡馆使用桌宠精灵和衣橱播放器。专注期间可临时换装，桌面衣橱偏好保持原样。环境录音来自安装资源，来源与许可见 THIRD_PARTY_NOTICES.md。短片的原创配乐在本机合成，预览与导出均可关闭配乐。

麻衣的随身物品根据本地日期选定，作息沿用 world-engine。记忆开启且当前话题相关时，world_state 可补入过去 36 小时内最近两条已发布动态，询问约定时可补入最近一周到期且尚未完成的一项承诺。主动跟进仍走原有联系频率和去重规则。

回忆相册沿用共同事件和来源证据，按本地年月排列，支持搜索、星标筛选、原话定位、修正和删除。相册不自动收集聊天图片。聊天、书桌、知识库与朋友圈插画在本地时间 5、9、17、20 时切换光色，窗口重新可见时校准。

输入框支持粘贴及拖入一张 PNG/JPEG，Main 只接收有大小上限的图片字节和文件名，不接收 Renderer 指定的路径。框选时可用悬浮放大镜。用户明确点选「下轮继续用图」后，本轮成功才为当前会话的同一份快照签发新的一次性标识，选区可重新调整。取消、移除、切换会话或到期会使其失效；不会从历史记录恢复图片。

「另存选区」由用户通过系统保存对话框选择新 PNG 文件，写出的是与识图相同缩放规则的选区，不会覆盖已有文件，也不自动保存到聊天、记忆或备份中。
