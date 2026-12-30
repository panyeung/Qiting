# 交给 Muse 的指令

请接手「栖庭 3.5.4 镜头开发预览」。保留奶油色 Mochi 与戴黑色墨镜的粉色 Pochi，只允许这两位常驻居民。保留现有湖畔宅邸、双人动画、营造和本地存档。请先读 CAMERA.md、README.md 及 TEST_REPORT.md。按 CAMERA.md 核对四个阶段的功能与真机手感。不要覆盖已有站点和存档，也不要公开发布。

如果你能运行私有静态预览，请将 dist 作为网站根目录，以 index.html 为入口。一起保留 maps、audio、manifest.webmanifest、seal.svg 和 sw.js。需要 WebGL 2、内联 JavaScript 和图片加载权限，抛球还需 WebAssembly。若只能运行单页，使用另附的 Qiting-v3.5.4.html 或源码包根目录 index.html。若不能执行，请说明具体限制，保留交接包。

请在隔离的预览地址测试。优先用 iPhone 的 Muse App 和 Safari 各打开一次，检查主宅、池塘、底栏和两位居民是否同时出现。点「海岛漫游」并依次打开飞瀑、花圃、湖畔和海岸，测试一起散步、浇水、切换季节及回庭。查看 window.MuseBridge.read().island.active；漫游期间庄园写指令暂停，回庭后再测试。若发生空屏，请记录设备、系统、打开方式、画面、错误与是否能读取 MuseBridge，勿附个人存档。

回庭后再点工作室、茶室、温泉馆和连廊，核对四个镜头对应的声音区域。用「一起生活」依次邀请协同创作、茶室品茗、桧木内汤。确认两只各占一个位置，保留原有活动及相应计数。新活动的键依次是 atelier、matcha 和 hinoki，左、右位置分别追加 0 和 1。请保留 14 区灯光、自动让行和存档迁移。不可把新数据写回旧槽位。

再测试「一起生活 → 沙发小坐 → 一起观影 → 双人游戏」。每次等双方抵达再切换。确认影院银幕动态显示山景、二楼两只分别在各自座位。检查常闭门阻拦、抛球与清理、存档导出。打开「一起生活 → 日常」选择「优先结伴」并观察手记。通过「声音」分别开启两路音频，切到温泉试听。请保留默认静音和旧档独立键位。只汇报亲自观察到的结果。

## 同一页面内的 JavaScript 接口

等待 window.MuseBridge 可用后执行。协议主版本是 3。以下调用独立使用，连续发出新指令会覆盖上一次移动。

```js
const home = window.MuseBridge
home.read().people.map(p => p.name)
home.together("matcha")
home.read().travel
```

| 调用 | 说明 |
|---|---|
| home.routine("优先结伴") | 生活节奏可选自然生活、优先结伴、只听安排 |
| home.scene("观影") | 灯光可选日常、晚餐、观影、晚安。尊重用户手动开关 |
| home.together(key) | sofa、meal、film、pc、spa、bed、atelier、matcha、hinoki。两位一起预订，任一失败时保留原安排 |
| home.use("Mochi","sofa0") | 单独使用。有效键见 read().interactions。新增家具的 user 加数字编号可能因删除物品而改变，使用前重新查询 |
| home.go("Pochi","厨房") | 地点名见 read().sites |
| home.play("Mochi","挥手") | 名称见 read().moves。击掌在双人剧场播放 |
| home.propose("盆栽",-12,15) | 用户确认后在当前楼层尝试放置 |

read().release 为 3.5.4。read().camera 提供镜头模式、位置、跟随目标和自动观赏状态。read().routine 提供模式、相伴时间与次数，模式索引见 read().modes 和 read().scenes。read().audio 返回镜头区域和声音开关，read().lighting 返回各区域当前灯光强度。声音由用户点按页面开启。

返回 true 只表示已接受指令。请轮询 read().travel，并检查每位居民的 phase、remaining、seat 和 action。seat 是待用座位，action 是当前活动。两个 action 分别为 matcha0、matcha1 且 remaining 为零时说明均已到达茶席。手记和生活状态来自本地模拟。

## 无法访问页面时

可返回一条纯 JSON，由用户在「手记」里粘贴、预览、确认。不要把多条拼在一起。示例如下。

```json
{"action":"together","key":"matcha"}
```

```json
{"action":"use","who":"Mochi","key":"atelier0"}
```

```json
{"action":"go","who":"Pochi","place":"温泉馆"}
```

```json
{"action":"play","who":"Pochi","move":"击掌"}
```

```json
{"action":"propose","item":"盆栽","x":-12,"z":15}
```

```json
{"action":"routine","key":"优先结伴"}
```

```json
{"action":"scene","key":"观影"}
```
