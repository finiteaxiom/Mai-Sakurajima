# 桌面端内置模型

Mai 在本机运行安装包中的 Qwen3.5-4B。首次从源码启动前运行 `npm run model:prepare` 准备推理引擎和模型。安装版直接使用安装目录中的资源。

聊天通过 ChatService、ChatRequestService 和 ModelGateway 进入 EmbeddedModelProvider。推理程序只通过本机管道收发文字；同一轮生成、上下文准备与纯文本重试使用同一份模型配置。模型文件缺失或启动失败时，界面保留草稿并提供诊断或重装提示。历史设置中的 provider、model 和自定义人格不能改变当前模型或人格。

TXT 与 Markdown 使用单轮文字摘录。PNG/JPEG 在 Main 做尺寸检查、解码和像素缩放，图片最长边为 1600 像素。视觉请求与文本请求共用推理队列，视觉分支用随包的 llama-mtmd-cli、mmproj.gguf 和同一份 Qwen 权重直接作答。提问与聊天背景走本机管道，视觉程序读取临时 PNG；进程结束或取消后清理该快照。天气等独立生活服务的联网设置与模型生成相互独立。

文本优先使用本机 mai-worker.exe，经匿名管道收发有长度限制的帧，不监听端口。按需加载，空闲两分钟或空闲检查时可用内存不足 2 GiB 时退出。取消、识图和退出应用会释放进程。每轮清空上下文，只在前 512 个 token 完全一致时复用内存快照，不写入磁盘。聊天可打断后台生成。旧安装缺少工作进程或本次运行中进程异常退出，后续请求使用原来的单次 llama-completion.exe。

构建时用 scripts/inference/build.ps1 编译固定版本 llama.cpp 接口，变更引擎版本时需一起核对头文件哈希、导入表及模型测试。node test/resident-model-smoke.js 测首段可见文字、进程复用、取消重启和释放。测试仅使用合成对话。
