# 盯帧 DingFrame

**把修改意见留在对应的画面上。** 拖入视频，暂停在需要修改的位置，画出范围、写下意见。确认发起看片后，把一个链接发给团队。同事可以直接在浏览器里标注和回复。

Local-first video review for small teams. Annotate frames, share a guest link, track replies and compare feedback across cuts. Chinese interface, no mandatory account. MIT licensed.

## 30 秒演示 · Watch Demo



https://github.com/user-attachments/assets/c157c906-931c-448e-972e-010ea7c69b21



片名挡住了帆船？看看团队如何圈出问题、回复意见，再用同一条链接查看新版。 [在本机试用 DingFrame →](#在本机试用)

## 选一个头像加入讨论

发起人和访客共用 18 款原创头像。选好头像，填上昵称，队友就能在标注、反馈和回复旁认出你。

![盯帧头像图鉴](portraits.svg)

## 在本机试用

需要 Node.js 24 或更新版本。使用 Node 内置模块，无需安装第三方依赖。

```sh
git clone https://github.com/James12340669/DingFrame.git
cd DingFrame
npm test
npm start
```

打开 [本机首页](http://127.0.0.1:52839/?home=1)，选择一段浏览器能播放的短视频。先添加时间点或片段反馈，点击「发起看片」，填写昵称、选择头像并确认分享。用同一台电脑上的隐私窗口打开生成的链接，就可以模拟同事回复。

- 默认地址会恢复上次的项目。点击左上角图标或从「我的项目」打开首页。
- 在反馈列表切换待处理和已完成，点击时间码回到原画面。上传新版后可以回看旧版讨论。
- 本地演示服务只监听 `127.0.0.1`。视频和在线讨论放在内存中，重启服务后失效。浏览器中的本机记录可能仍在，最近一段视频能否恢复取决于浏览器缓存。请保留原片。
- 只想离线查看时，运行 `npm run build`，用浏览器打开 `dist/index.html`。离线文件不提供在线分享。

## 跨设备协作

需要自行部署服务端。静态托管只能展示本地界面。下面以 Cloudflare Workers、D1 和 R2 为例，需先安装 Wrangler 并登录自己的 Cloudflare 账号。

1. 新建空白 D1 数据库 `dingframe` 和私有 R2 存储桶。复制 `wrangler.example.toml` 为 `wrangler.toml`，填入数据库 ID 和存储桶名。保留绑定名 `DB` 和 `BUCKET`。
2. 只对新建的空数据库执行一次初始化。部署前检查 Wrangler 当前账号和目标资源。

```sh
npm run build
wrangler d1 execute dingframe --remote --file=schema.sql
wrangler deploy
```

3. 打开部署后的 HTTPS 地址，用测试短片验证上传、从另一台设备回复、切换版本及关闭链接。默认允许游客发起上传。公开部署前请配置访问范围、上传限额、速率限制和存储清理策略，留意服务商计费。
4. 可选的发起人邮箱恢复功能只面向指定邮箱。用 `wrangler secret put OWNER_EMAIL` 和 `wrangler secret put RESEND_API_KEY` 设置服务端密钥，按需配置 `MAIL_FROM` 为已验证的发件地址。默认不发邮件。请勿把密钥写入仓库。

## 分享边界

持有看片链接的人可以看视频和参与讨论。昵称和头像由参与者自填，不验证真实身份。请单独保管管理链接，不要放进公开讨论。关闭链接可以阻止后续访问，无法收回他人已经保存的副本。请勿在公开 Issue 中粘贴真实分享链接、管理链接或未发布素材。

## 代码结构

| 文件 | 用途 |
| --- | --- |
| `app.js`、`main.html`、`shell.html` | 播放器、时间线、标注和反馈编辑 |
| `online.js`、`recovery.js` | 分享、版本、未读状态和本机恢复 |
| `avatars.mjs` | 原创 SVG 头像，按固定编号显示在新旧讨论中 |
| `style.css`、`brand.css` | 看片界面与首页视觉 |
| `worker.js`、`schema.sql` | 服务端路由、访客页面和数据库 |
| `build.mjs`、`dev.mjs` | 生成独立页面、Worker 和本机演示环境 |

修改源码后重新启动服务。提交前运行 `npm test`。本地适配器仅用于试用，正式部署使用生成的 `dist/worker.js`。

[MIT License](LICENSE)
