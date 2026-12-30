# 湖畔一日 · 离线渲染与摄影

两只在湖畔迎接日出，互相问好，坐下品茶，再并肩看向月光。按「双人剧场 → 湖畔一日 · 60 秒」可在实时场景内暂停和拖动，或在网址末尾加 `#film`。独立 MP4 以每秒 24 帧输出，采用项目内已有的《湖畔暮色》和泉水环境声，添加片名与淡入淡出。网页保留原有音频设置，实际播放速度受设备影响。

## 画面

`src/film.ts` 按秒在同一座三维布景内计算动作、相机、湖水、光照和飘落的花瓣。两位居民使用庄园同款模型。影片另有专用的木台、鸟居、侧枝与天幕。分镜时刻为 0、6、12、17、23、30、36、42、48 和 54 秒。前七镜为日景，最后三镜为夜景。

| 内容 | 尺寸 | 说明 |
|---|---|---|
| Qiting-Lakeside-4K.mp4 | 3840 × 2160 | 60 秒，1,440 帧，H.264 和 AAC |
| Qiting-Tea-v37.jpg | 3840 × 2160 | 第 610 帧，约第 25.42 秒，单独高细节渲染 |
| 摄影模式里的 4K 照片 | 3840 × 2160 或 2160 × 3840 | 按画面方向合成六块带重叠边缘的图像，输出 PNG |
| Qiting-Stills-v37.zip | 每张 3840 × 2160 | 每镜一张，取样从第 75 帧开始，每隔 144 帧取一次 |

## 从剧场取帧

打开「双人剧场 → 湖畔一日」后用片名下拉框选镜头。暂停时逐帧按钮以 1/24 秒为步长，定格文件名带四位帧号。拍摄时先计算一次角色姿态，随后用同一相机和六个投影区域绘制 PNG。暂停期间保持最后一帧，直到时间、角度或画面尺寸改变。双人剧场的三种灯光只作用于角色摄影，短片保留分镜中指定的光线。

网页定格沿用当前设备的毛发细节等级。离线渲染可以单独提高模型细节。两种方式都以目标尺寸重绘，但细节、色调和压缩方式可能不同。

## 3.7 成片复现

先在开发包 source 目录运行 npm ci。Linux 环境需要支持 C++17 的 g++、libEGL.so.1、libGLESv2.so.2、无窗口 EGL、OpenGL ES 3、Chromium、FFmpeg、ffprobe 和 Bash。FFmpeg 需要 libx264、drawtext 和 AAC。以下命令在装有 Mesa 的环境验证过。FONT 指向本地中文字体，未找到时略去字幕。

```sh
export CHROME=/usr/bin/chromium
export FONT=/usr/share/fonts/opentype/noto/NotoSerifCJK-Bold.ttc
bash cinema/build.sh artifacts/v37
bash cinema/master.sh artifacts/v37 artifacts/Qiting-Lakeside-4K.mp4
```

第一步编译渲染器，导出几何体、1,440 组骨骼和镜头参数，并生成天幕。第二步直接绘制 3840 × 2160 帧，按五秒一段编码。缓存键覆盖场景数据、天幕、渲染器、着色器和合成脚本。中断后可直接重跑第二步。如果改过模型、相机或构建程序，重新运行第一步。改字体或编码环境时使用新目录。片段合并时显式保留每段五秒，并校验每张画面的显示时间。

WebGL 预览与成片共用三维动作和镜头。成片另用专门的材质、湖水倒影、光晕和景深着色器。以下命令直接绘制第 610 帧，保存无字幕 JPEG。

```sh
artifacts/v37/render artifacts/v37 3840 610 611 1 | ffmpeg -f rawvideo -pix_fmt rgba -s 3840x2160 -i - -vf vflip -q:v 2 -pix_fmt yuvj444p -frames:v 1 artifacts/tea.jpg
```

## 备用 WebGL 输出

在开发包的 source 目录完成依赖安装。使用本地 Chromium、Bash、支持 libx264、AAC 与 drawtext 的 FFmpeg 及 ffprobe。系统没有默认字体时请设置 FONT 环境变量指向有中文字形的字体文件，否则跳过片头字幕。编码会替换指定的输出文件，请使用新文件名。

```sh
export CHROME=/usr/bin/chromium
export FONT=/usr/share/fonts/opentype/noto/NotoSerifCJK-Bold.ttc
npm run reel
```

需要原生 4K 成片时，用独立目录运行下列命令。可先只渲染五帧检视，第二行会跳过已完成的帧。完整 4K 渲染需要较长时间，建议预留至少 6 GB 空间。

```sh
REEL=artifacts/uhd node film.cjs 3840 610 615 1 1.05
REEL=artifacts/uhd node film.cjs 3840 0 1440 1 1.05
REEL=artifacts/uhd bash encode-film.sh artifacts/Qiting-UHD.mp4
```

命令参数依次为宽度、起始帧、结束帧（不含）、步长、角色细节。采样率固定为 24。默认软件渲染，若 Chromium 已配置可用显卡，可在 node 命令前增加 `GPU=1` 请求系统渲染路径。分辨率、细节或源场景有变动时请换新目录，避免混帧。脚本采用逐帧临时文件并在写完后更名，可以中断后重跑。4K 分镜取样单独使用以下命令。

```sh
REEL=artifacts/stills node film.cjs 3840 75 1440 144 1.05
```
