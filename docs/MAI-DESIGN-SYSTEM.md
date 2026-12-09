# Mai Design System

Mai 的界面是桌面伴侣的环境，而不是管理后台。Renderer 以对话为 Level 1，导航、输入与模式为 Level 2，模型、记忆、Workspace 与运行状态为可收起的 Level 3。

## Foundation

`src/renderer/mai-design.css` 是统一的视觉 token 源：

- Color：`--mai-bg-*`、`--mai-surface*`、`--mai-text-*`、`--mai-border*`、`--mai-accent*`；
- Radius：small、medium、large、panel、pill；
- Spacing：4、8、12、16、20、24、32；
- Glass：surface、border、frame/panel blur 与 shadow；
- Motion：fast、normal、slow 与统一 easing。

已有页面级样式仍负责结构与组件细节；它们应复用 token，而不为同一概念重新定义任意颜色、圆角或动画时长。`src/renderer/chat/product-layout.css` 承接已审阅的聊天层级、导航归组和全页设置布局，继续复用 `src/renderer/mai-design.css` 的颜色与主题变量，不建立另一套主题存储。

各窗口最后加载 `src/renderer/typography.css`。常规中文界面优先使用 Microsoft YaHei UI，代码和桌宠的符号效果保留专用字体。正文、控件、标题随应用字号缩放，时间戳、字段提示和备注使用说明文字层级，其下限为 11.5 CSS px。项目和习惯表单按面板可用宽度换行。

## Appearance preferences

外观偏好保存在现有 `settings.appearance`，并由 Main Process 规范化：

```text
theme: auto | light | dark
glassIntensity: soft | balanced | clear
transparency: 58..90
uiScale: 90..110
chatDensity: comfortable | compact | relaxed
motion: off | full | reduced
```

Chat 通过 `chat:get-config` 取得公开偏好并通过既有 `chat:save-config` 保存；`chat:set-appearance` 仅是同一受限 Main 设置域的窄 IPC，供需要立即保存外观偏好的 Renderer 使用。`src/renderer/appearance.js` 只将公开设置投影为 data attributes 和 CSS custom properties；它不拥有持久化状态，也不接触 filesystem、Key 或模型配置。

壁纸仍是独立白名单设置：`Wallpaper → overlay → glass surface → content`。外观偏好不接受任意背景文件路径。

陪伴聊天的默认密度 `comfortable` 在设置中显示为「阅读优先」。标准字号下，麻衣的回复使用 16px、1.75 倍行高，行宽上限为 36em。

## Screen principles

正常启动时，`src/app/startup-animation.js` 显示独立的无边框启动窗口，播放 `src/renderer/media/mai-startup-v1.mp4`（第一版，3 秒、60 fps）。播放结束、点击跳过或按 Esc 后继续原有桌宠启动流程。播放失败自动略过，主进程设置 8 秒兜底；用户 off / reduced 或系统减少动画时跳过。该窗口不配置 preload、不访问用户数据、不增加 IPC。媒体随 renderer 打包，保留用户壁纸和头像仍只能在运行时选择的边界。

当前外壳采用暖白、雾灰、低饱和紫选中态与淡紫灰用户消息。深色及系统主题使用同一套语义 token；透明与模糊集中在顶栏、侧栏和输入区域，正文使用高不透明度表面保护可读性。`src/renderer/wallpaper.css` 仅负责用户本地壁纸与选择器，不再覆盖整个界面的颜色。

- Chat：Mai 回复以头像标记与文字为主，用户消息才保留轻量表面；composer 是底部的悬浮主操作。
- Settings：铺满整个应用内容区，覆盖 聊天页的导航，不显示无法操作的背景导航；系统标题栏不受影响。保留既有模态焦点边界和关闭按钮，关闭后回到原工作区。设置内部分类为外观、陪伴偏好、数据与隐私、诊断与关于；内容独立滚动，保存与状态反馈固定在底部。保留当前有效设置字段。

顶栏只保留聊天导航。Chat 陪伴信息在所有窗口宽度下默认收起，模型与记忆状态移入这个面板；正文所在区域宽度上限约 700px。侧栏以「一起生活」归组生活陪伴、日程和共同计划，以「记忆与资料」归组长期记忆与个人资料库。分组不合并领域数据；最近对话和朋友圈保留独立入口。底部保留衣橱和设置，不显示账户卡片。

窗口宽度不超过 780px 时主导航默认收起，通过顶栏按钮展开，选择功能后关闭；设置分类改为横向导航。聊天使用文字输入，不提供语音按钮、通话、朗读或语音设置。用户头像更换入口位于设置中。

设置页的下拉字段使用原生 select 和主题化弹出菜单。菜单对齐字段，当前值用浅强调色与勾选标识；键盘焦点单独描边。展开时按 Esc 先收起菜单，再按一次关闭设置。

`src/renderer/chat/settings-view.js` 只维护当前分类和未保存提示，字段节点不因切换分类重建。普通设置沿用 `chat:save-config`；外观在设置内预览，离开设置时恢复保存值。未保存输入留在当前窗口，重新打开可继续编辑；「还原未保存更改」从已保存配置重新填充，关闭软件不会持久化草稿。保存失败不清空输入。壁纸、头像、衣橱仍按独立操作立即生效。「保存并试主动聊天」「保存并试女友消息」明确表示会保存普通设置，再执行原有操作。



内置模型缺失时保留输入并提示重新安装；桌宠窗口仅展示角色与动作，操作提示通过无障碍状态区域提供。停止等待既有 Coordinator/Main 确认，成功、拒绝（刷新记录）、失败分别反馈，不新增 Runtime 状态。普通请求失败提供编辑和诊断入口；未知错误不直接显示原始异常。当前 IPC 不能可靠传递 Provider 错误码，因此不按异常字符串推断原因或持久化状态。普通聊天展示模型返回的可见正文，收到最终结果后在原消息位置更新。

聊天提示区与设置错误文案使用主题 token。聊天的对话右键菜单共用正文色和危险操作色，图标继承文字颜色。深色主题的 UI 回归检查覆盖菜单默认态、悬停态和重命名弹窗的文字对比度。日程和记忆空状态提供聚焦已有添加表单的按钮，不自动建立示例记录。

等待提示、流式正文和最终回复共用一个消息节点，发送与停止按钮保持等宽。会话切换按最近 64 个会话记住当前窗口内的阅读位置。设置仅在分类内容上使用淡入，窄窗口的导航短距离滑入。衣橱在新素材就绪后交叉淡化，成功换装后播放一次专属动作。

`src/renderer/ui-presentation.js` 只管理视图：历史批量加载不播放逐条入场动画；阅读旧消息时新内容不强制滚到底部，并提供“回到底部”按钮。弹窗和抽屉限制焦点范围、隔离隐藏内容，关闭后恢复触发按钮焦点。模式过渡可中断；系统减少动画以及用户 off / reduced 偏好优先，关闭装饰性动画与过渡。

## Local verification

`node test/ui-redesign-smoke.js` 使用真实 Electron Renderer、合成 preload 和临时 userData。覆盖 900×640、1180×820、1440×900 的聊天界面、760×680 的设置与导航、500 条历史、阅读位置保持、弹窗焦点、主题、字号与减少动画。设置回归覆盖全部分类、跨分类与重新打开的草稿、保存失败保留、保存夹具结果、外观预览还原和固定保存栏；Chat 回归覆盖模型缺失提示与发送失败草稿恢复。截图及 JSON 报告默认写入系统临时目录的 `mai-ui-redesign`，可用 `MAI_UI_REDESIGN_OUTPUT` 指定输出目录。它不调用真实模型，也不代表用户的最终视觉验收。

`node test/ui-feedback-smoke.js` 使用独立 APPDATA/userData 和确定性 IPC，覆盖慢保存、互斥提交、取消终态、错误恢复、空状态、组合输入事件及明暗提示对比度；输出可由 `MAI_FEEDBACK_OUTPUT` 指定。它不代表真实服务、原生输入法验收。

业务验证使用 `npm.cmd test` 的单元测试及迁移、恢复保护、P0 Chat flow。UI smoke 是源码渲染器检查，不能替代安装包、真实模型、多屏或不同 Windows DPI 的实际验收。每轮实际执行记录与截图应以对应报告为准，不把历史通过结果当作当前发布结论。

## 组件与周边窗口

Chat、生活陪伴页与番茄钟共同使用 `src/renderer/mai-design.css` 的主题别名、主次按钮、危险操作、输入框、禁用与键盘焦点状态。独立窗口的主按钮文字使用 `--mai-on-accent`；资料说明与折叠编辑入口不再继承旧浅色粉色文字。页面布局仍由各自样式负责，不另建主题或设置存储。

桌面宽度下折叠侧栏显示「生活」「资料」短标签，隐藏组内入口；激活短标签会展开原侧栏和对应分组，保留完整可访问名称。窄布局继续使用原有抽屉导航。

生活陪伴页签以 `aria-current` 表示当前页面。资料移动弹窗打开时背景 inert，Tab / Shift+Tab 留在弹窗内，Escape 取消；关闭后隐藏弹窗 inert，取消与成功移动均恢复到对应资料操作按钮，列表重建后也能继续键盘操作。番茄钟等待开始或取消返回时锁定按钮、预设与输入，500ms 刷新不会提前解除锁定；失败保留既有计时状态。此处 pending 只表示 Renderer 请求等待，不取代 Main 的计时所有权。

`node test/ui-consistency-smoke.js` 使用真实 Electron Renderer、合成 IPC、临时 APPDATA/userData，覆盖周边页面明暗主题、折叠导航、模态焦点、资料列表与移动、延迟计时和失败恢复。`MAI_CONSISTENCY_OUTPUT` 指定截图及报告目录。它不替代真实文件移动、原生审批或系统 DPI 验收。

## Runtime 边界

头像、桌宠与衣橱按 [角色展示规范](CHARACTER-DISPLAY.md) 分别定义裁切和尺寸。衣橱的当前穿着与正在预览分开显示，错误不伪装为已保存；本地头像加载失败使用中性 SVG 回退。

本次视觉系统没有改变架构职责：Renderer 只处理呈现和短暂交互状态；Preload 只暴露固定 IPC；Main Process 继续拥有设置规范化、保存与任何系统能力。旧工作记录由设置页只读展示。


## 阅读与交互细节

- 同一天内相隔不足 15 分钟的聊天消息收起时间，悬停或用键盘聚焦消息可查看。长历史优先加载上次阅读位置、指定原话或最新消息，随后分批补齐。
- 聊天输入框的加号打开系统单文件选择器。附件行显示所选文件及移除按钮，发送后只供本轮读取。
- 外观页先展示主题、字号、密度和预览，透明度、玻璃效果和动效放在「更多外观选项」。保存结果和草稿提示共享反馈位置。
- 共同生活的标签支持方向键、Home 和 End。历史重建在「整理」中操作。
- 衣橱按精灵帧的实际间隔绘制。预览暂停、窗口隐藏或减少动画时停止定时刷新。

新对话、朋友圈和知识库使用同组海边场景插画。新回复只在追加的字素上短暂浮现，减少动效时直接显示。生活陪伴与知识库共用主窗口的内容区，返回后保留聊天草稿与知识库搜索。
