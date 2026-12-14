# 海边小屋的场景工作室

Mai 直接加载仓库中的场景。只有修改素材时才需要 Blender 5.3、Node 和装好 Remotion 4.0.536、React 19 的独立工程。默认使用 D 盘现有的 my-video 依赖，素材留在本目录。独立进程从空场景开始建模，不会碰当前打开的 Blender 文件。

在 Mai 根目录执行以下命令。每次构建写入 D:/Projects/Mai-Seaside/build 下的独立子目录，避免覆盖手工修改的工程。

```powershell
pwsh -NoProfile -File scripts/seaside/build.ps1
npm.cmd run art:check
```

默认构建导出房间几何、锚点、投影、列车音轨和九张首帧。加 `-Render` 会再渲染五张透明底图、保存 .blend 并生成九段 MP4。允许用 `-Blender` 指向独立程序，`-Studio` 指向 D 盘的 Remotion 工程，`-Output` 指定 D 盘输出目录。首帧使用与正片相同的画幅。

- 同一脚本的 `--cafe` 分支生成湘南咖啡馆。`build.ps1` 额外导出 cafe-data.js，带 `-Render` 时还会在 D 盘构建目录生成 Shonan.blend、Shonan.glb 和 cafe.png。实时咖啡馆加载 `studio/cafe-data.js`，静态模式使用 `studio/cafe.png`。
- `room.py` 调用 `interior.py` 补充家具细节和窗框。两个场景的实时渲染与 Blender 静态渲染共用 `src/renderer/studio/bay.png` 作为窗景。小屋运行时读取 `src/renderer/studio/room-data.js`。修改视角后应同步替换导出的 room-data.js 及 media/living/house 下的五张图，并检查静态与实时两种模式的物件定位。
- `hd.tsx` 与 public 中的三幅原图用于红茶、书桌、雨窗、夜景和夏祭。海岸、列车、水族馆和小屋短片分别由 coast、journeys 和 room-film 合成。列车环境音由 rail.cjs 合成，再转为 Opus。其余环境音和四季插画使用仓库现有成品，来源见第三方声明。
- 「陪我一会儿」单独使用 `media/living/seasons/<场景>.png` 和 `media/living/motion/<场景>.mp4`。更新时核对两者的构图和人物位置。视频为无声 H.264，8 秒、60 fps。原图的奇数边长在视频中向上补一个像素，布局以原图为准。樱花车站视频自带花瓣，其他季节场景保留 CSS 粒子。
- 审阅后成对替换 `src/renderer/media/living` 中相应的 JPG 和 MP4。若尺寸改变，在根目录运行 `node scripts/seaside/manifest.cjs --write` 更新尺寸清单。检查命令读取 PNG、JPEG 和 MP4 的尺寸，核对静态图、片源和音频容器，不替代实际播放测试。
- 设置环境变量 `MAI_3D=1` 和 `MAI_SPACE_HD=1` 后运行 `node test/living-ui-smoke.js`。截图、视频位于输出提示的隔离临时目录。运行 `node test/pet-wardrobe-smoke.js` 默认不连接真实桌面。仅在需要验证 Windows 桌面层时设置 `MAI_DESKTOP_CHECK=1`，会短暂播放视频并关闭。
