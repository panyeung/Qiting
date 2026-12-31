# 栖庭 6.0 开发预览 · 工程说明

## 本地生活与来信

- `src/day-plan.ts` 提供分时作息，`src/revisit.ts` 在开启重温后从收藏里选出最久没有重温的共同休闲经历。`src/mind.ts` 和 `src/companionship.ts` 把它们交给原有的自主选择和相约逻辑。主动关心复用结伴会话，`src/routine.ts` 只有在双方入座后才累计共同时间。手动指令不参与偏好学习。
- `src/season-cycle.ts` 通过实际推进的庭院秒数计算轮转。进入海岛或独立场景、离线、摄影和暂停时不补算灯会。`src/main.ts` 负责刷新气候和显示池面水灯。家园布置用另一条时钟，由 `src/household.ts` 每 30 个模拟秒调用 `src/home-project.ts`，只有获得同意的项目才可离线推进。
- `src/garden-letter.ts` 以当前庭院和现有行走状态生成来信。显示前三条未读短记，按模拟时间推进已读位置。建议先考虑体力、饥饿和心情，再看陪伴方式、可重温的经历、个人时段和惯常爱好。确认邀约前再次校验状态和活动编号，调用 `Travel.pair` 同时预订两个座位。失败时恢复原状态。
- `src/main.ts` 在活动页内显示来信，保留六个主标签。短记和家园进展更新时复用现有刷新周期，内容不变时保留 DOM。窄屏首次双人跟随工作室时向右降低视点，避免近处树叶挡住左桌。已有镜头记忆优先。
- 存档仍为版本 3。可选字段含 `mind.dayPlan`、`mind.revisit`、`mind.company`、`mind.readAt`、`companion.care`、`weatherClock` 和 `household.project`。载入时校验枚举、时钟范围、展示权限与布置阶段。来信不复制手记、照片或私人日期。试用和复验见 [docs/JOURNEY.md](docs/JOURNEY.md)。

## 4.3 庭院渲染

- src/pond-mirror.ts 只服务主庭院锦鲤池。平面高度 0.185 对应池体中心 0.15 和厚度 0.07。镜像相机使用斜裁剪平面排除水下景物。渲染时隐藏池面，恢复原目标与阴影更新标记。仅保留一个带深度的颜色目标，长边为 448 或 896 像素。轻量模式和图形上下文恢复会释放它。稳定慢帧下每六帧最多更新一次，切镜单独判断。
- src/upholstery.ts 用世界坐标投影倒影，沿现有水波和雨圈扰动采样位置。4K 摄影在设置分块投影前刷新一次全画幅倒影。温泉沿用双人波纹与剪影。海岛、剧场和四季映画使用自己的场景。
- src/weather.ts 将石基、灰泥、木面和雨窗接入既有材质。降水共用一次实例绘制，按画质改变数量。按建筑与廊道占地过滤出生点，未对每个粒子做碰撞检测。岸边灌木复用树冠的程序叶片。
- src/camera/shafts.ts 通过逆投影还原逐像素视线，在房间范围与场景深度之间采样十次，近似茶室、工作室吊灯和主宅南窗的散射。每镜只计算焦点所在区域。透明玻璃、窗框阴影和间接光照是近似处理。原色、轻量与其他独立场景不使用该效果。
- src/main.ts 的四个机位复用 tour 和现有存档字段。MuseBridge.read().lake 仅读取当前倒影启用状态、宽高与累计刷新次数。mirror-test.cjs 检查投影和资源释放。npm run qa:lake 驱动真实网页逐景验证，设置 PHOTO=0 时额外下载首景 4K PNG。


## 4.2 表演、镜头与试映

- src/acting.ts 使用当前镜头的归一化进度生成双方的头部朝向、肩腕抬升、微笑和鞠躬幅度。每帧先由 stage.frame 设置基础姿态，再按需叠加表演。品茶沿用嘴唇与杯沿约束。眼睑弧线在首次使用时创建，后续姿态重置可见性和笑容偏移。
- src/plush.ts 通过掌骨局部坐标计算掌心位置。src/firefly.ts 驱动发光体、双翼与点光源。两次停驻以实时掌心为参考，过渡段用平滑曲线而非逐帧累积。光源留在布景中，离开相应镜头时强度归零。
- src/veranda.ts 让焦平面跟随左右角色间的目标，用相机空间深度驱动景深。离开时恢复剧场原有的灯光。src/fur.ts 调整绒毛根梢对比度、掠射光与面部暖色，使用屏幕空间导数抑制远景毛尖闪烁。
- src/sequence.ts 保留 qiting.storyboard.v1 原有编号，追加动作 6、7 与运镜 5。src/storyboard.ts 使用 examples/Qiting-Palm-Light.json 的副本临时切换播放内容，退出时恢复原片单和播放位置，无存档迁移。试映只读，导入文件则是正常编辑操作。站点缓存为 qiting-v420。
- 改动应用于网页实时角色和场景。工程里的 GLB 与 Blender 资源沿用旧版，未烘焙新表演或灯光。

## 4.1 本机影片导出

- src/film-dialog.ts 在打开时复制片单，暂停预览，检测具体画幅的编码能力。原始片单、播放位置、庭院存档和画质偏好保持不变。用户点保存才下载，换画幅、改分辨率或关闭对话框会释放预览地址。
- src/film-encoder.ts 通过 WebCodecs 和 Mediabunny 1.66.8 编码及封装。优先 AVC / MP4，再尝试 VP9、VP8 / WebM。按帧号除以 24 求时间，逐帧等待编码器，再把控制权还给浏览器。封装后检查各帧时间戳，缺帧或中止时不提供下载。最多 720 帧。压缩结果在内存中保存，360p 和 720p 的目标码率分别为 2.5 和 9 Mbps。
- src/main.ts 在导出期间暂停常规绘制，沿用同一 WebGL 上下文、布景和镜头。重新按导出画幅取景，移除编排面板的取景偏移。完成后按最新窗口重置绘制尺寸。隐藏页面或图形资源丢失时取消任务，恢复后重新检验画面。浏览器历史恢复时主动刷新，即使没有触发尺寸变化或可见性事件。恢复超过 12 秒仍未确认画面时显示手动重试入口。
- 分镜文件继续使用 qiting.storyboard.v1，庭院仍使用版本 3。影片不写入存档、云端或服务工作线程缓存。站点静态缓存版本为 qiting-v410。

## 4.0 片单与渲染

- src/sequence.ts 描述可复现的分镜和 24 FPS 帧边界。src/storyboard.ts 管理编辑、撤销、导入导出和播放。时间轴与世界模拟分离，使用单独的本机键。MuseBridge.read().storyboard 只提供播放状态。
- src/veranda.ts 复用双人剧场的角色、主灯和接触投影。木台与枝干合并几何，树冠和落叶使用实例化网格。src/lake.ts 在视线与水平面交点计算涟漪，用相同山脊函数绘制远山与倒影。退出时隐藏布景，恢复剧场相机并释放临时镜头缓冲。
- 编排预览采用偏轴投影。录制和定格使用完整构图。4K 分块为景深和影调预留 24 像素重叠区域。离线渲染入口为 sequence-render.cjs。详见 docs/SEASONS.md。

## 3.9 与 3.8 实时渲染

- src/detail.ts 根据投影高度切换居民外壳和面部索引，使用不同的进入与退出阈值避免来回跳变。4K 摄影会恢复完整索引。手机室内贴图同时解码不超过两份，安全启动一次一份。页面回前台后重新检查帧内容。
- src/fur.ts 区分绒根和毛尖的受光，远景衰减微纹理。墨镜根据反射方向产生滑动亮带。摄影模糊对遮挡边缘按深度差降权。

- build.cjs 将 src/boot.ts 作为独立脚本置于主程序之前。启动超时只展示可选操作。src/viewport.ts 在首屏和上下文恢复时抽查 7 个像素，检测连续三帧颜色无变化后尝试轻量直绘。轻量档持续失败时显示重试入口。首屏抽样无法识别所有宿主合成异常。
- WebGL 画布重新分配会清空已保留的画面。src/viewport.ts 会撤销上一帧的就绪标记，暂停中的剧场和映画在下次绘制时重建原帧。宿主缩到任一边不足 4 个 CSS 像素时保留画布尺寸，挂起恢复计时，重新展开后再验证。src/main.ts 在历史页恢复和回前台时重新读取尺寸，影片导出期间由编码器退出时恢复视口。
- src/display.ts 以至少 2.2 秒为一次采样。连续两次慢帧窗口降低分辨率或档位，连续四次流畅窗口上调。按设备限制像素总量，岛屿另有像素比上限。正常模式只持久化用户选择，故障降级只作用于当前页面。安全启动不覆盖此前的选择。
- src/secondary.ts 按不超过 1/120 秒的步长积分转身弹簧。src/plush.ts 在庭院实时动作中叠加呼吸、眼睑与绒毛响应，录制分镜和模型导出的动作采样保持原有时间轴。src/upholstery.ts 在庭院水面按天气与投影距离调整雨纹。
- src/main.ts 在镜头矩阵更新后，按两位居民在屏幕中的位置、上次主体和当前跟随对象选择焦点。src/recording.ts 从画布捕获无声视频，浏览器本地下载。照片和录像互斥。录制期间暂停自动调档。
- 新的渲染偏好使用 qiting.camera.quality。世界数据与 3.7 共用原槽。MuseBridge.read().graphics 为只读诊断快照。

## 既有模块

- src/roam.ts 管理自由探索。roam-nav.ts 采样地面、桥路、树木和挡墙，roam-life.ts 处理独立行动、跟随和会合。src/settlement.ts 为可编辑地形与设施提供通行数据、存档校验、蓝图和编辑历史。回庭继续室内状态，岛上即时位置不持久化。
- src/nav.ts、travel.ts 和 physics.ts 分别处理自建楼梯及平台的路线、步行高度、逐级碰撞和移动后重建。Rapier 懒加载，未抛球时无需启动刚体世界。
- src/radiance.ts 生成环境反射，seasons.ts 控制庭院表面及植被变化。fur.ts、plush.ts 和 upholstery.ts 提供角色外层、骨骼动作、陶器和织物。见 docs/RESIDENTS.md。手动与感应灯保留 14 区逻辑，实时渲染优先计算近处光源。
- src/film.ts 将分镜按秒采样。剧场和 film.cjs 共用角色及独立湖景布景。摄影模式通过分块重绘输出高分辨率照片，不依赖视频文件。
- src/sync.ts 对用户手动选择的个人 HTTPS 端点使用条件请求。默认不开启。替换存档前先校验并写备份。IndexedDB 通过同一事务提交主档与备份，写入时阻止自动保存重入。localStorage 降级路径见 replacement-test.cjs。服务配置见 cloud/README.md。
- 恢复修改前备份也走 replaceWorld。读取并验证备份后，先快照当前庭院，再将两份状态写入当前版本的备份和主档。写入成功才刷新场景并清空编辑历史。恢复不推演离线时间，读取早期版本的备份时保留旧键。upgrade-test.cjs 覆盖写入失败、重试和再次恢复。
- src/checkpoint.ts 在可写庭院的存档面板提供手动检查点。每个庭院保留一份独立的版本 3 快照，使用 world 的 421 至 423，降级时使用 localStorage 的 qitingEstate3421 至 qitingEstate3423。创建时采集居民位置并复制当前状态。导出只下载这份快照，云端和主档均不包含手动检查点。恢复前重新读取并校验，确认与面板显示的快照一致后调用 replaceWorld，检查点本身保持不变。
- 更新和删除前比较面板快照与存储内容。IndexedDB 在同一读写事务内比较并修改，src/sync.ts 的 writeWorld 在事务提交后才报告成功。localStorage 只能先比较再写入，无法保证跨标签页原子性。无效数据或读取失败只提供重试，临时庭院不挂载检查点面板。

## 镜头

`src/camera/input.ts` 处理指针捕获和手势判别，`rig.ts` 管理轨道、中心、缩放和偏好，`spatial.ts` 处理过渡及遮挡，`lens.ts` 处理景深和曝光，`director.ts` 负责闲置策略和构图选择。`src/main.ts` 将这些模块与庄园、角色、寻路、界面及机位存储连接起来。可通过 `MuseBridge.read().camera` 查看镜头状态。海岛和剧场保留独立渲染器和交互规则。

## 海岛漫游

- `src/island-map.ts` 以米为单位定义海岸、山脊、湖盆和闭合曲线。北方是负 Z，内湖为 0 米，外海为 −4.5 米。60 × 50 米原庄园的坐标和碰撞体保留。花圃约 +2 米，西岸约 +3 米，北坡瀑顶约 +7 米。
- `src/island-land.ts` 生成地表、水面、步道和树林。远景显示简化树木，镜头离林区中心小于 142 米时创建近景实例，超过 176 米时销毁实例。地形和远景资源在首次进入时才创建，保留到页面关闭。回庭释放近景树林。资源都在本地生成，无远程分块请求。
- `src/island-sights.ts` 使用实例网格绘制沿途陈设，更新瀑布水花和花圃。冬季暂停采花和浇水。`src/island.ts` 维护独立镜头、双人步态、季节与天气。仅借用现有两位居民和庄园模型，远处使用简化庄园。回庭后原 Travel 继续运行。
- 漫游时 `MuseBridge.read().island` 包含 active、overview、station、walking、pace、meters、length、garden、season、loaded 和 total。回庭时 active 为 false。漫游期间庄园写指令返回 false，以免后台改动座位和角色。存档可选字段 `islandGarden` 为 0 至 3 的整数，缺省视为 0。
- `node island-test.cjs` 检查步道闭合、标高、五个停靠点与双人通行宽度。`node island-smoke.cjs` 检查同源迁移、近景加载和释放、双人行走、花圃、季节和回庭。

## 构建与运行

使用 Node.js 24，在源码包根目录执行 npm ci，再执行 npm run build。build.cjs 用 TypeScript 检查代码，通过 esbuild 将 Three.js、Rapier 和应用打包。根目录 index.html 含贴图，dist/index.html 使用 dist/maps 和 dist/audio 相对路径。dist 的图标、manifest 和 sw.js 随源码分发，请保留。更换贴图时一同更新 sw.js 预缓存清单和版本键。

## 场景与行为

- src/layout.ts 定义三座独立建筑的入口朝向、轮廓、廊柱和碰撞体。src/pavilions.ts 生成木结构、屋瓦、格栅、陈设与水面。庭院地面标高约 0.14 米，三馆地板约 0.28 米。pavilionFront 和 galleryHigh 在室内剖面中隐藏，第一人称下恢复。
- src/nav.ts 在东侧对廊外草地加权，角色可以随障碍改道。优先走廊并不保证全程在屋檐内。内汤和原露天池有独立锚点。水面波纹是网页着色器效果。座位最后一段由接近点插值入座。
- 新活动 key 与位置名保存在 src/activities.ts。原来的活动顺序与地点顺序保持不变。追加 atelier、matcha、hinoki 三项，分别复用 Type、Tea、Soak。灯光和声音的区域 10 至 13 依次是工作室、茶室、温泉馆、庭院连廊。连廊东西两段共用一个开关。


- src/estate.ts 生成主宅、西翼、桥、庭院、温泉、内置陈设及门。米为单位，Y 轴向上。首层与二层完成面标高 0.91 和 4.51。src/art.ts 提供场景组及可放置物品。
- src/main.ts 负责界面、动画主循环、渲染与存档。src/stage.ts 单独处理双人剧场。src/cinema.ts 在入座后按 20 帧每秒的时间步更新山景画布，实际帧率取决于设备。动画及投影在本机生成。
- src/nav.ts 将两层分别离散到 0.2 米网格。A* 支持八方向，禁止斜穿阻挡角。自放物件用旋转矩形近似，人物半径余量 0.43 米。主要坡道、桥、台阶用函数求高。两层通过主楼梯连接。改动固定结构时，同步更新 fixed、terrain、height、step 和物理碰撞体。
- src/activities.ts 单独记录接近点、最终对位点、朝向和动作。src/travel.ts 为每位居民记录路径、当前动作、下一预订与进出过渡。二人预订失败会回滚。感应门开启不足时等待，改为常闭时重算。如果另一只挡路，先尝试绕开，长时间无法通行则停下。默认布局下 19 个内置互动点，另按自放物品生成。
- src/plush.ts 处理表情、短绒、蒙皮和手脚适配。行走用位移驱动步态，按脚下高度单独调整脚部。打字、品茶与进食采用两节手臂求解。生活动作可烘焙为 GLB 动画，坐标、过渡、地面适配与避让由网页驱动。
- src/physics.ts 首次抛球时初始化 Rapier，物理步长 1/60 秒。彩球为动态刚体，居民使用运动学胶囊，房屋及家具使用近似静态碰撞体。物理世界不负责居民寻路。
- src/life.ts 管理生活推演、状态验证、旧档迁移。world/initial.json 定义两位居民与地点。3.3 保留此前 16 个地点的索引，在末尾追加 4 个地点。存档结构仍为 3，IndexedDB 名称为 QitingEstate3，不可用时尝试 localStorage。
- muse-bridge/index.ts 暴露同页接口，read 返回深拷贝。接口主版本仍为 3，调用前可检查 typeof window.MuseBridge?.together。无云端账号和跨域消息监听。

## 运行逻辑

- src/routine.ts 驱动在线生活节奏、邀请优先级、共同活动计时、需求和房间状态。src/mind-away.ts 在重新加载时按 1 比 24 压缩行动，复用预订与路线规则，补录双人回忆。总时长上限为 24 小时，详见 docs/MIND.md。
- src/travel.ts 给相向跨楼层的路线安排先后次序。进入楼梯的一方优先，两个入口和楼梯保持畅通后另一位继续移动。自放家具封路或有人停在楼梯上时，可能需要人工让行。
- src/home.ts 更新 14 区灯光、纸灯、茶汽、餐盘、织物与湖面萤火。src/plush.ts 的 glance 在网页里叠加双人视线和侧头。GLB 仍保留 14 段独立动画。
- src/ambience.ts 在用户点按后建立 Web Audio 图。声音依据跟拍角色、第一人称位置或镜头目标估算所在区域。区间切换有增益渐变，脚步和键盘声使用相对距离和左右声像。音乐关闭时音轨继续静音循环。单页内嵌 MP3，部署版需保留 audio 目录。
- 存档 version 字段和接口主版本仍为 3。3.6、3.7、3.8、4.0、4.1、4.2 与 4.3 的共享槽位在 QitingEstate3 的 world 表中使用 401 至 403，备份使用 411 至 413。缺失时先读 3.5 / 3.4 的 301 至 303 或 311 至 313，再读 3.3 的 201 至 203 或 211 至 213，再读 3.2 的 101 至 103 或 111 至 113，再读 1 至 3 或 11 至 13。localStorage 回退使用相同数字偏移。六区或十区灯光扩展到十四区，六项回忆扩展到九项。新档不应导回旧版。
- 存储初始化和读取的单次超时为 2 秒，写事务超时为 8 秒。首次加载等待新槽位写入结束，切换庭院前核实当前庭院提交成功。失败时留在原庭院供导出和重试。打开 IndexedDB 失败时使用 localStorage。已打开数据库但读取失败或数据无效时，不切换存储后端，不把失败当成空槽。首次加载失败时显示临时庭院，允许导出 JSON，禁止写主档及备份。重新选择可读的槽位后恢复自动保存。切换槽位失败时保留当前庭院。
- node evening.cjs 生成两张傍晚场景图。node routine-test.cjs 验证生活模式和楼梯调度。node roomtest.cjs 验证同源旧存档迁移和手机声音界面。

## 3.7 渲染与资产

- src/camera/lens.ts 读取颜色与深度。精细档在支持浮点附件的设备上使用半精度颜色缓冲，其他设备使用普通附件。原色且无摄影效果时走直绘路径。每个拍摄分块都传入全图偏移，暗角以全幅画面中心计算。
- src/craft.ts 构造铁壶、锦鲤与雾气。src/blossom.ts 生成五瓣花与花蕊。src/horizon.ts 在岛上将天空球跟随相机移动。树冠点精灵依据当前渲染高度和投影缩放。
- cinema 目录包含独立的 EGL 渲染器，按帧采样网页中的骨骼和相机。详见 docs/FILM.md。修改 TypeScript 场景后请先重新执行 build.sh。
- 有意更新静态资产时，先用 python3 ops/materialize-assets.py 还原并备份全部四个文件。角色使用 node render.cjs glb，庄园依次使用 node export.cjs 和 blender -b -P blend.py。按需重新导出后，运行 python3 ops/repack-assets.py 和 python3 ops/materialize-assets.py。每个分块最多 6,000,000 字节。仅在导出成功后重打包并更新 BUILD.sha256。

## 角色动画

模型原点在脚底，正面朝 +Z。两份 GLB 均含 Idle、Walk、Wave、Bow、Jump、Dance、Sleep、HighFive、Sit、Type、Eat、Lie、Soak、Tea。Walk 为原地循环，Sleep 是站立打瞌睡，Lie 是沿局部负 Z 方向躺卧。适配家具时将坐姿原点放在座面下约 0.18 米，躺卧原点放在床面上约 0.42 米，再根据家具高度微调。角色文件不带建筑。

## 重新生成资源与验证

浏览器脚本使用 playwright-core。设置 CHROME 环境变量指向 Chromium，Linux 默认 /usr/bin/chromium。先备份任何手工编辑的资产，以下生成命令会覆盖同名文件。

| 命令 | 作用 |
|---|---|
| node render.cjs glb | 导出两份带动画的角色 GLB |
| node export.cjs | 导出静态场景 assets/Estate.glb |
| blender -b -t 3 -P blend.py | 导入静态庄园，添加相机和照明，保存 assets/Qiting.blend |
| node garden-preview.cjs | 渲染三组双人场景、全园和廊下视角 |
| node migration-test.cjs | 测试 v3.2 样例存档迁移与四个新镜头的声音区域 |
| node duo-preview.cjs | 运行双人调度，再用固定相机渲染六张实景图 |
| node preview.cjs | 渲染主宅全景 |
| npm run check | 生活推演、路径与双人调度、物理、GLB 回读 |
| npm run smoke | 手机宽度交互、WebAssembly、服务工作线程离线重载 |
| npm run qa:checkpoint | 在两种本机存储上操作手动检查点，再从 3.7 和 4.2 检查同源升级 |
| npm test | 昼夜、近景、楼层、页面接口、放置与撤销回归 |

网页从程序化模型构建。GLB 和 Blender 是独立导出，修改后不会回写到 TypeScript。网页中导出 GLB 时只包含当前可见内容。完整静态建筑请使用 assets/Estate.glb。
