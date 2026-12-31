# 材质与许可

4.3 的镜面投影与斜裁剪实现参考项目已安装的 Three.js examples/jsm/objects/Reflector.js，遵循随包的 THREE-LICENSE.txt。雨丝、湿痕、窗光、室内散射与近岸叶片使用本地着色器和既有素材。没有引入新的外部贴图或音乐。网页特效未烘焙进随包的 GLB 与 Blender 资产。

项目使用 Poly Haven 提供的 CC0 1.0 材质。每项均保留 1024 × 1024 JPG 格式的 Diffuse、Normal GL 和 Roughness 三张原始贴图。网页中调整了重复比例、法线强度和底色。GLB 导出器合并了部分纹理通道。

| 资源 | 用途 | 资产页 |
|---|---|---|
| Wood Floor | 主宅、木平台、部分家具 | https://polyhaven.com/a/wood_floor |
| Plastered Wall 02 | 灰泥墙和台面 | https://polyhaven.com/a/plastered_wall_02 |
| Stone Wall 02 | 建筑基座、围墙和背景墙 | https://polyhaven.com/a/stone_wall_02 |
| Rocky Terrain 02 | 湖岸及温泉岩石 | https://polyhaven.com/a/rocky_terrain_02 |

[Poly Haven 资产许可](https://polyhaven.com/license) · [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)

角色沿用用户提供形象制作的栖庭双人版模型，建筑及内置陈设由本项目程序化建模。Three.js 与 fflate 许可见工程根目录的对应文本文件。未使用付费美术资源。

抛球使用 [Rapier 3D Compat 0.17.3](https://www.npmjs.com/package/@dimforge/rapier3d-compat/v/0.17.3)，采用 Apache-2.0 许可，见 RAPIER-LICENSE.txt。影院的无声山景由 src/cinema.ts 在本地绘制。

3.2 新增原创器乐《湖畔暮色》和泉水环境声，使用 OpenAI Sound 生成。网页使用经响度调整或截取的 MP3 版本。雨、风、脚步与键盘声由 Web Audio 在运行时合成。音频仅在用户选择开启后播放。

3.7 使用本项目程序化制作的绒毛、木纹、织物、植被、湖水、天空和茶具。分镜、照明、镜头及动作均由本地三维场景渲染。短片复用随源工程提供的 dusk.mp3 与 spring.mp3，调整音量、循环与淡入淡出。片名字形使用本机 Noto Serif CJK Bold 输出，字库未随包分发。四组 Poly Haven 原始贴图仍是 1024 × 1024，部分细节来自可平铺小纹理与实时着色。

4.1 影片封装使用未修改的 [Mediabunny 1.66.8](https://www.npmjs.com/package/mediabunny/v/1.66.8)，适用 Mozilla Public License 2.0。许可全文见 MEDIABUNNY-LICENSE.txt。[该版本源码包](https://registry.npmjs.org/mediabunny/-/mediabunny-1.66.8.tgz) 中的 package/src 包含原始源码。网页使用浏览器提供的视频编码器。示例影片未添加声音。

4.2《掌心流萤》沿用本项目的 Mochi、Pochi、湖畔木台及四季布景。萤火虫、光晕、动作与运镜由网页程序实时生成。演示影片无声。

蜜柑与栗子的幼崽造型、花纹、关节动作和预览台均由本项目程序化生成。短绒复用 src/fur.ts，距离分级复用 src/detail.ts。独立预览内嵌 Three.js 和随包 MIT 许可，没有远程纹理、字体或音频依赖。
