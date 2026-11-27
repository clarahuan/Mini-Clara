# 站立与眨眼素材（仅保存在本地）

放入以下三张同尺寸的透明 PNG：

- `clara_idle_stand_v2.png`：睁眼基底。
- `clara_idle_blink_half_v1.png`：半闭眼。
- `clara_idle_blink_closed_v1.png`：闭眼。

程序启动时验证画布尺寸与全图 Alpha 一致，复用站立图的定位与原生命中区域。
两张眨眼帧缺失或验证失败时只显示站立；站立图缺失时回退 `../master/mini-clara-master.png`。
这些私人 PNG 已被 Git 忽略，不上传公开仓库。
