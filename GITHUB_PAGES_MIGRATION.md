# 独立前端迁移准备

轻记本地开发文档说明其前端通过 GitHub Pages 发布。Mini Clara 可以采用同样的静态托管方式，继续使用现有 Supabase 数据库。

运行 `node scripts/build-mobile-pages.cjs` 生成 `output/github-pages`。它修正主屏幕 Manifest 与通知点击路径，避免项目网址进入 GitHub 根目录。构建包不包含角色私有素材、个人计时数据、登录凭据或推送私钥。

用户已明确同意公开前端，GitHub Actions 已完成部署：https://clarahuan.github.io/Mini-Clara/ 。原私有 Sites 保留。公开的是登录页面与程序资源，数据仍受 Supabase 身份验证和所有者 RLS 保护。

已配置 Pages 自动发布，并将通知函数 CORS 精确加入 https://clarahuan.github.io。现有账号继续使用原 Supabase 登录；旧邮件验证链接仍可粘贴到新站的验证表单，不依赖原返回网址。新主屏幕安装、本人账号登录和锁屏通知送达仍需 iPhone 真机确认。

不同来源的浏览器存储和推送订阅互不相通。云端已同步记录可在新站登录读取；旧站未上传记录不会自动迁移。不要直接删除旧站缓存或主屏幕应用。迁移不会修改轻记项目。
