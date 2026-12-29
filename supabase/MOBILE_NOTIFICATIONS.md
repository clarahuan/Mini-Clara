# 手机计时与通知运维

源文件：`mobile-reminders.sql`、`functions/clara-reminders/index.ts`。部署于现有 mini-clara 项目，未修改原有记录表或其他项目。

手机记录通过现有 `mini_clara_write` 写入。通知订阅及任务截止时间分别存于启用所有者 RLS 的 `mini_clara_push_subscriptions` 和 `mini_clara_reminders`。暂停／恢复／结束递增设备版本；旧版本计划无法覆盖新版本。发送前再次检查版本。

`mini-clara-mobile-reminders` Cron 每分钟运行；只有存在到期且有订阅的提醒才调用 Edge Function。调度使用两分钟有效、一次性消费的随机票据，不把服务密钥放入 Cron、客户端或队列表。推送私钥仅在不公开的 clara_private 表内，RPC 只允许 service_role。队列表也禁止 anon/authenticated 读取。

Edge Function 的网关 JWT 检查关闭，因为调度不使用用户 JWT；函数体对 setup/test 用 `auth.getUser` 验证令牌，对 dispatch 验证一次性票据。该设置不等于公开允许发送通知。订阅端点限制为受支持的 Apple／Google／Mozilla 推送服务，避免任意外连。应用正文、登录密码和计时任务名称不写入推送日志，通知正文为通用提示。

权限和投递并不相同：真实 iPhone 必须从主屏幕应用授权，再发送测试通知验证。服务器的发送成功表示推送服务接受，不代表终端准时显示。断网、专注模式和系统设置都会影响体验。当前采用一次发送；临时上游错误不会无限重试，避免重复或过时通知。

停止调度：将 Cron 任务 `mini-clara-mobile-reminders` 设为 inactive；不需要删除任何时间记录。恢复时只应启用 Mini Clara 自己的任务。VAPID 私钥不可公开或提交 Git。

验证覆盖：模型计时与分段、暂停排除、跨任务活动累计、原生浏览器页面流程、离线重载补传、数据库所有者隔离、版本拒绝旧写入、取消计划、一次性调度票据、服务未授权返回 401、真实服务器生成配置及空队列调度 200。终端推送显示需用户真机验收。
