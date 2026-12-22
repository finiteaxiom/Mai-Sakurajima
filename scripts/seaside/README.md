# 陪伴场景素材

Mai 直接加载仓库中的场景。重新制作背景短片时，需要 Node 和安装了 Remotion 4.0.536、React 19 的独立工程。

在 Mai 根目录执行以下命令。每次构建写入 D:/Projects/Mai-Seaside/build 下的独立子目录，避免覆盖手工修改的工程。

```powershell
pwsh -NoProfile -File scripts/seaside/build.ps1
npm.cmd run art:check
```

默认构建导出列车音轨和八张首帧。加 `-Render` 可生成八段 MP4。`-Studio` 指向 Remotion 工程，`-Output` 指定 D 盘输出目录。首帧使用与正片相同的画幅。

- `hd.tsx` 与 public 中的三幅原图用于红茶、书桌、雨窗、夜景和夏祭。海岸由 coast 合成，列车和水族馆由 journeys 合成。列车环境音由 rail.cjs 合成，再转为 Opus。其余环境音和四季插画使用仓库现有成品，来源见第三方声明。
- 「陪我一会儿」和「浮光聊天」共用 `media/living/seasons/<场景>.png` 和 `media/living/motion/<场景>.mp4`。更新时核对两者的构图和人物位置。视频为无声 H.264，24 秒、60 fps。原图的奇数边长在视频中向上补一个像素，布局以原图为准。16 段视频均已合成各自的环境动画。上面的八段背景构建不会生成或覆盖这些成片。欢迎页的季节粒子仍由 CSS 绘制。
- 审阅后成对替换 `src/renderer/media/living` 中相应的 JPG 和 MP4。若尺寸改变，在根目录运行 `node scripts/seaside/manifest.cjs --write` 更新尺寸清单。检查命令读取 PNG、JPEG 和 MP4 的尺寸，核对静态图、片源和音频容器，不替代实际播放测试。
- 设置环境变量 `MAI_SPACE_HD=1` 后运行 `node test/living-ui-smoke.js`。设置 `MAI_FILM_CHECK=1` 可额外逐个切换浮光聊天的 16 个地点，在第 10 秒后截图，并跳到片尾验证自动循环。截图、视频位于输出提示的隔离临时目录。运行 `node test/pet-wardrobe-smoke.js` 默认不连接真实桌面。仅在需要验证 Windows 桌面层时设置 `MAI_DESKTOP_CHECK=1`，会短暂播放视频并关闭。
