# 桌面端内置模型

Mai 在本机运行安装包中的 Qwen3.5-4B。首次从源码启动前运行 `npm run model:prepare` 准备推理引擎和模型。安装版直接使用安装目录中的资源。

聊天通过 ChatService、ChatRequestService 和 ModelGateway 进入 EmbeddedModelProvider。推理程序只通过本机管道收发文字；同一轮生成、上下文准备与纯文本重试使用同一份模型配置。模型文件缺失或启动失败时，界面保留草稿并提供诊断或重装提示。历史设置中的 provider、model 和自定义人格不能改变当前模型或人格。

聊天附件以单轮文字上下文参与推理；当前版本支持 TXT 与 Markdown。天气等独立生活服务的联网设置与模型生成相互独立。
