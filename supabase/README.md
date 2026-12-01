# Mini Clara 云同步 V0.4.0

2026-12-01 在用户确认的 clarahuan 组织、新加坡创建独立 mini-clara 项目，ID dpiawcxcwfordthoqsgr，没有修改 qingji。
手机私人网页：https://mini-clara-journal.amicabledish5.chatgpt.site 。Sites 访问限所有者；网页内部仍需独立 Mini Clara / Supabase 账号。

## 开始使用

1. 在网页创建邮箱密码账号并验证邮箱。Supabase 内置邮件服务仅发送给组织成员邮箱；其他邮箱需要项目所有者配置 SMTP。
2. 打开邮件验证后返回登录。默认验证跳转若不可用，可在网页粘贴本项目邮件的完整验证链接完成验证。
3. 电脑人物设置 → 云端同步与手机手账，输入同一账号，勾选将本机记录和分类同步到此账号，再点击同步。
4. 手机刷新后查看记录、今日/近7天统计、分类及电脑最近任务状态。

密码不需要发到聊天里。未登录、未确认同步前不会上传个人记录。用户选择稍后自行注册，真实个人账号验证和首批双端同步尚未完成，不能把合成测试称为个人账号联调成功。

## 数据策略

- 本地优先，断网继续计时，恢复网络重试；每分钟同步，可手动立即同步。
- UUID、服务器 revision、updated_at 增量同步；时间+ID游标分页，保留一分钟重叠窗口。
- 删除同步使用墓碑；并发改动保留冲突，桌面可明确选本机或云端版本，不静默覆盖。
- devices 单独保存电脑任务快照；超过150秒视为离线/过期，手机不把过期状态继续当作实时运行。
- Windows 会话用 Electron safeStorage 加密。不可用时只在本次运行登录，不保存明文密码或令牌。
- 手机会话和记录缓存保存在浏览器，退出清除该账号缓存；已打开页面可读缓存，尚无 Service Worker，不承诺完全离线冷启动。
- 本版手机仅查看，不提供遥控、独立计时或人物素材同步。

## 数据库与验证

mini_clara_records / categories / devices 均采用 owner_id+id 复合主键、JSONB、revision、updated_at，启用 RLS 和 owner_id/updated_at/id 索引。匿名不可读写；客户端只用 publishable 公钥，没有 service_role 或管理密钥。

schema.sql 已实际在新项目执行，并补充时钟函数 search_path 修复；安全检查无告警。真实数据库验证了本人可读、跨账号不可读、匿名拒绝、写入版本冲突，所有合成测试用户/记录在事务内回滚。真实 HTTP 验证匿名记录读取被拒绝且邮箱认证接口可达。

自动测试覆盖离线重试、云端拉取、墓碑、冲突、JSONB键序和跨午夜统计。独立 Electron 测试使用合成认证响应验证桌面登录确认、凭证加密、手机布局筛选和退出缓存，未发送邮件或个人数据。

## 容量及开发

容量工具 node scripts/estimate-storage.cjs：样本约1175字节JSON/条，数据库预算4096字节/条；10/20/50条每天约15/30/75MB每年，非实测保证。图片留本地。免费额度、闲置暂停与邮件限制以官方当期规则为准，不保证永久免费。

mobile-web/ 是GitHub中的网页源代码及站点标识；shared/ 保存共用API和统计代码。node scripts/build-mobile.cjs 生成 web-mobile/dist，仅注入前端公钥。web-mobile/ 是被主Git仓库忽略的 Sites 专用工作仓库，按 Sites 技能发布到同一私人站点，不能重复创建站点。
