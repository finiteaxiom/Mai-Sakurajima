# 测试入口与覆盖边界

仓库使用 `test/`，不是 `tests/`。以下命令从仓库根目录运行；Windows PowerShell 可使用 `npm.cmd`。

| 入口 | 覆盖 | 不代表 |
|---|---|---|
| `npm.cmd test` | `*.test.js` 单元/组合契约，以及迁移、恢复保护、P0 Chat flow 三个 Main smoke | 不会自动执行独立 UI smoke 或性能基准 |
| `npm.cmd run test:ui` | 真实 Electron Renderer + 模拟 preload；聊天窗口尺寸、主题、焦点、滚动、历史、预览、共同生活、朋友圈、图片入口及 Assistant/Timer 窗口；检查通话入口已移除 | 不调用真实模型，不验证文件写工具、麦克风或扬声器 |
| `node test/startup-animation-smoke.js` | 真实启动动画窗口：第一版视频解码与自动结束、点击跳过、Esc、媒体错误、8 秒兜底和页面缺失；临时 userData | 不代表安装包或完整桌宠启动流程的人工验收 |
| `node test/packaged-ui-smoke-runner.js node_modules/electron/dist/electron.exe` | 实际 Main/Preload 界面启动、资源持久化与重启、只读工作归档与聊天入口 | 使用开发 Electron 时不代表安装包验收 |
| `node test/packaged-chat-close-smoke-runner.js node_modules/electron/dist/electron.exe` | 实际窗口关闭与生命周期释放 | 不代表长时间稳定性 |
| `npm.cmd run benchmark:storage` | 隔离合成数据的存储、投影与历史记录读取性能 | 不代表 GUI 延迟、真实用户数据性能或稳定帧率 |

UI smoke 使用临时 userData，默认输出到系统临时目录的 `mai-ui-redesign`；可用 `MAI_UI_REDESIGN_OUTPUT` 改变截图和 JSON 报告目录。完成后检查退出码；截图只作为辅助证据，不能替代行为断言或用户验收。

真实模型与重启后的聊天检查使用 `node test/embedded-chat-smoke.js`。
