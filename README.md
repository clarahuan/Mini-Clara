# Mini Clara · V0.3.0

你的 Windows 桌面陪伴与本地时间手账。使用已确认的人物母版，无云端服务、无 AI API。

## 启动

需要 Windows、Node.js 与 npm。在项目目录执行：

```powershell
npm install
npm start
```

**彻底退出后重新启动：双击项目目录中的 `Start Mini Clara.cmd`。** 当前电脑上的位置是 `D:\Mini Clara\Start Mini Clara.cmd`。不需要再次安装依赖，也不需要重新打开 Codex。启动窗口会自动关闭，桌宠独立在后台运行；退出请使用人物右键或系统托盘菜单。

开发调试时可以双击 `Debug Mini Clara.cmd` 或执行 `npm start`，该模式保留终端日志，关闭终端可能会一起结束桌宠。日常使用请选择 `Start Mini Clara.cmd`。第一次安装会下载 Electron 官方运行文件，需要网络。此版本为源代码运行版，尚未制作安装程序。

从 GitHub 新克隆项目时，先按 `assets/character/master/README.md` 放入你自己的 PNG 母版，再安装依赖并启动。公开仓库只保存代码、测试和说明，不保存人物素材或个人时间记录。

人物首次出现于主屏幕右下角。右键人物选择“打开时间手账 / 设置”，或右键系统托盘里的 Clara 图标。Windows 可能将托盘图标收纳在任务栏的展开区域。当前固定 Electron 42.11.18。

## 使用

- 轻击人物打开动作气泡，优先显示在左侧，靠左边缘时改到右侧；按住并移动鼠标拖动。锁定位置后不再移动。
- 右键人物或托盘可调整尺寸、置顶、锁定、重置位置、显示／隐藏及退出。
- 设置页可调整 100–400 逻辑像素的可见高度，提供 120、200、280 三档快捷值；点击保存生效。
- 设置中的“人物动画（呼吸、眨眼）”可同时关闭呼吸和眨眼；计时气泡也可单独关闭。
- 时间手账填写任务名称和分类，选择正向或倒计时。开始后可以暂停、继续、结束保存，或确认放弃。
- 同时只允许一个任务。切换任务时先结束当前任务，再开始下一项。
- 历史页支持名称搜索、分类与日期筛选、删除确认及30秒内撤销、手动补录、CSV 和完整 JSON 导出。
- 隐藏人物不停止计时；关闭管理窗口也不退出桌宠。退出请使用人物右键或托盘菜单。

## 计时策略

运行期间采用单调时钟计算有效时长，系统时间被调整不会让计时突然增加或减少。使用墙上时间戳记录开始、结束与各计时段。锁屏、休眠及正常退出自动暂停，解锁后由用户决定何时继续。

每次重要操作保存数据，运行中每 15 秒写入检查点。异常退出后恢复为暂停，中断时间不自动计入，最多可能丢失最后约 15 秒。倒计时到期保存记录、显示气泡，并尝试系统通知；不自动进入休息，也不自动开始下一轮。

今日统计仅包含已结束的记录，根据有效计时段拆分跨午夜任务。任务有重叠时仍按记录求和；暂未实现重叠时间去重。系统时间在运行中发生明显跳变时，事件时间轴仍有进一步校正空间。

## 数据与备份

正常启动的数据在 Electron 的 Windows 用户数据目录，通常为 `%APPDATA%\Mini Clara`。以设置页显示的实际路径为准。

- `data.json`：设置、设备标识、分类、当前任务和历史记录。
- `data.json.bak`：上一份数据副本。
- `data-damaged-*.json`：发现损坏时保留的原文件。

保存先写临时文件，再替换正式文件。数据损坏时尝试恢复上一份备份，并在管理界面显示提示。自动副本不能代替独立备份。

在历史页导出 JSON，复制到安全位置。恢复方式：先退出程序，保留现有数据副本，将导出的完整 JSON 复制为数据目录中的 `data.json`，再启动。当前没有一键导入界面。CSV 适合在表格软件中查看，不是完整恢复备份。

测试数据隔离在 `test-results/`，不会混入正常使用的记录。

## 人物素材

原始挥手母版保留在 `output/imagegen/mini-clara-master.png`，运行副本 `assets/character/master/mini-clara-master.png` 继续保留。现在优先使用自然站立和眨眼素材：

```text
assets/character/idle/clara_idle_stand_v2.png
assets/character/idle/clara_idle_blink_half_v1.png
assets/character/idle/clara_idle_blink_closed_v1.png
```

启动时三帧预加载，按“睁眼 → 半闭 → 闭眼 → 半闭 → 睁眼”播放；半闭 70ms、闭眼 90ms、再半闭 60ms，下一次眨眼随机等待 3–8 秒。按住或拖动人物、隐藏窗口、关闭动画、系统偏好减少动态效果时，停止眨眼并恢复睁眼。重新显示后重新等待，不集中补播隐藏期间的动画。

两张眨眼图必须与站立图尺寸和 Alpha 完全一致，才能复用定位和原生命中区域。缺帧或不一致时显示静态站立，站立素材缺失则回退原始母版。该验证不判断五官是否一致，视觉审核仍需人工完成。首次克隆可仅放入旧母版运行；要启用眨眼，请参照 `assets/character/idle/README.md` 在本地放入三帧。

阅读姿势放在 `assets/character/studying/clara_study_read_v2.png`（确认后的无包版，1024×1536）。专业课学习、英语学习和阅读任务运行中自动坐着看书；暂停或结束恢复站立，继续时再次看书。其他分类保持站立。缺少阅读素材时正常使用站立，不阻塞计时。

坐姿按站立缩放基准做 1.2 倍素材校准，不会被强行放大到站姿同高。切换时保持脚底／坐垫底部的落地中心；屏幕边缘放不下恢复后的站姿时会做可见范围修正。各姿势使用自己的轮廓和气泡位置。拖动时保留当前姿势、暂停动作；松手后按任务状态恢复。阅读图现在也有专属眨眼帧，并沿用同样的隐藏、拖动和动画开关规则；没有翻页动画。

更换时退出程序，保留旧素材，将新透明 PNG 放到运行副本路径，再启动。程序保留原始宽高比，根据 Alpha > 20 的范围测算可见高度，没有修改人物五官、服装或比例。原始文件的半透明光晕保留；显示时极淡光晕的边缘处理见下方说明，不自动重绘人物。

私人 PNG、output、测试数据、依赖与缓存已加入 `.gitignore`。GitHub 仓库保存代码与说明，人物素材和个人记录没有上传。

## 鼠标穿透与显示限制

Windows 使用 Electron `setShape` 建立与人物 Alpha 相符的原生窗口区域。区域外的鼠标事件直接落到下方窗口，无需等待鼠标轮询；已用专用底板按钮实测透明区域点击穿透，并确认人物本体仍可点击和打开菜单。

区域按 Alpha > 20 计算，边缘留 2–3 逻辑像素余量以容纳抗锯齿与呼吸位移。原生区域同时约束绘制，因此极淡光晕可能被裁掉；PNG 文件本身没有修改。气泡使用矩形区域，圆角附近会有少量透明命中空间。拖动时不再旋转整张图片，避免与静态区域不匹配而裁切边缘。

待机与隐藏时不轮询鼠标位置；仅在实际拖动期间每 16ms 读取一次光标位置，释放后停止。没有截屏或记录键盘内容。`setShape` 是 Electron 标为实验性的 Windows/Linux API，当前仅验收了本机 Windows，其他显示缩放仍需进一步测试。

位置使用 Electron 逻辑坐标，按人物可见轮廓约束在工作区，透明留白允许越过屏幕边界，因此人物可以抵达屏幕四周。气泡以头顶为锚点保留 8px 间距；靠近屏幕顶部时改到人物下方。人物、气泡和原生命中区域共享同一套坐标。

人物窗口禁用最大化和全屏，并在意外尺寸变化后恢复标准大小，避免人物与气泡被拉到巨大透明窗口的两端。显示器变化时重新检查位置。复杂多屏跨越、所有 DPI 比例及全屏游戏兼容性尚未完整验证。

## 项目结构

```text
src/main.js               窗口、托盘、受控 IPC、系统事件、导出
src/preload.js            渲染进程安全通信入口
src/timer.js              与界面独立的计时逻辑
src/store.js              本地保存及损坏恢复
src/character-state.js    逻辑状态优先级与分类映射
src/window-shape.js       人物 Alpha 对应的原生窗口区域
src/ui/pet.*             人物、气泡、轻量动画与拖动交互
src/ui/panel.*           计时、历史与设置窗口
assets/character/master/ 私人人物母版运行副本
tests/                   单元与 Electron 集成测试
```

当前有站立及阅读眨眼、Coding 静态姿势、任务完成跳跃序列。没有走路、打字手部循环或翻页动画。姿势和眨眼显示不改变计时数据。

## 开发与验证

```powershell
npm test
node node_modules/electron/cli.js tests/electron-smoke.js
node node_modules/electron/cli.js tests/electron-blink.js
node node_modules/electron/cli.js tests/electron-reading.js
node node_modules/electron/cli.js tests/electron-blink.js --reading
node node_modules/electron/cli.js tests/electron-productivity.js
node node_modules/electron/cli.js tests/electron-activities.js
```

集成测试会创建本项目的测试窗口，并执行真实一分钟倒计时，约需 70 秒。每次使用独立的测试数据目录；运行前确保没有同一测试实例。完整报告和 `--quick` 快速报告分别保存，快速报告不声称执行了一分钟倒计时。CSV/JSON 测试实际写文件并恢复备份，但用测试替身代替文件选择对话框。报告与人物渲染截图存于 `test-results/`。

`tests/desktop-fixture.js` 提供人工桌面穿透验收底板。它会打开测试窗口，仅应在用户明确允许桌面测试时运行。

使用 Electron 的 contextIsolation、sandbox、禁用 nodeIntegration，界面仅加载本地资源并有 CSP；IPC 校验发送窗口及输入，不暴露任意文件路径或命令执行。计时由主进程管理，不依赖窗口是否可见。

后续优先完善多显示器与 DPI 验收，再扩充真实动作素材。完整统计、衣柜、自动监工、手机端、云同步与安装包尚未实现。云端当前仅有容量测算与建表草案，见 `supabase/README.md`，没有创建项目或上传数据。

Electron 官方参考：[BrowserWindow](https://www.electronjs.org/docs/latest/api/browser-window)、[powerMonitor](https://www.electronjs.org/docs/latest/api/power-monitor)。


## V0.2 日常使用

- 人物右键或托盘选择“快速开始计时”，打开独立小面板；最近六项任务可一键再次开始，手动表单会填入上次设置。
- 任务保存或倒计时完成后可选择休息时长、继续原任务或暂不处理。休息单独计时并保存，结束后可继续此前的学习任务，不自动无限循环。
- 历史记录右侧“编辑”可修改名称、分类、起止时间和有效分钟；只改名称不会改变原来的毫秒与暂停段。若调整时间，统计会将有效时长均匀分配到起止区间，不推断原始暂停位置。删除确认后，30秒内可撤销上一次删除；退出程序后撤销失效。
- 人物设置页下方可新增、改名、设置颜色、排序与隐藏分类。隐藏不会删除已有记录，改名保留稳定分类 UUID 和历史引用。
- 本地数据新增 categoryDetails、lastTasks 和完成任务提示等字段，原有 category 名称与记录字段保留；启动时只做兼容迁移。更新前已备份个人数据。
- 连续任务的检查点合并为一个工作段，暂停继续才新增段；15 秒一次的异常恢复保障保持不变。
- 阅读眨眼需另放 `clara_study_read_blink_half_v1.png` 与 `clara_study_read_blink_closed_v1.png` 到 `assets/character/studying/`。缺帧时仍可静态阅读。

## V0.3 场景与自由动作

- 默认编程开发、Vibe Coding、嵌入式学习、家教备课、实习准备使用 Coding；专业课学习、英语学习、阅读、思维训练使用阅读；其他分类待机。人物设置 → 分类编辑可为任意分类绑定动作，改名保留绑定。缺素材自动退回站立。
- 手动结束、倒计时到期及休息倒计时到期均播放一次完成动画：准备、起跳、最高点睁眼/半闭/闭眼、下落、落地、收势、握拳，约1.6秒后恢复待机。开始新任务、隐藏、拖动或关闭动画会中断，记录保存不依赖动画成功。
- 轻击后的自由动作包括待机、阅读、Coding、敲木鱼。计时期间先结束任务再切换，不会暗中暂停或更改记录。木鱼为站立人物旁的可点击矢量小木鱼，带敲击动效与本次运行计数；没有专属敲击人物图，不产生时长，不上传数据。
- Coding 主图放 `assets/character/coding/clara_coding_open_v1.png`，可补 `clara_coding_half_v1.png`、`clara_coding_closed_v1.png`；全套尺寸、Alpha一致才启用眨眼。本机目前仅正常图。
- 完成序列放 `assets/character/completion/`：`01_prepare.png`、`02_takeoff.png`、`apex_open.png`、`apex_half.png`、`apex_closed.png`、`04_descend.png`、`05_land.png`、`06_settle.png`、`celebrate.png`。使用相同画布和固定渲染几何，保留帧内腾空位移；不把每帧脚底重新对齐到地面。缺帧或画布不一致则跳过庆祝。
- 躺平主图预留 `assets/character/lying/clara_lying_open_v1.png`，缺图时菜单显示待素材并禁用。自由动作和木鱼计数仅当前运行有效，重启回到待机。叉眼漫画主图可以保持静态表情和轻微呼吸；常规眼睛可另补 half/closed 帧。
- 测试通过不代表真实多显示器/所有缩放已人工验证；当前完成动画使用有限关键帧，未做骨骼补间，源素材各帧的人物比例差异仍可能看出。
