# econFinny

Finneas 的个人主页与经济学笔记，使用 Hexo 7 与 Luka 主题。

## 本地开发

需要 Node.js 22。首次运行 `npm ci`，之后运行 `npm run clean && npm run build` 构建，或 `npm run server` 预览。Markdown 文章仍在 `source/_posts/`，文章链接规则保持不变。学术主页在 `themes/luka/layout/academic.ejs`，博客首页在 `themes/luka/layout/index.ejs`，个人信息在 `themes/luka/_config.yml`，完整经历在 `source/about/index.md`。首页经历整理自现有关于页，日期及当前学籍以本人确认的信息为准。

**日常操作请看 [项目说明与常用命令](项目说明与常用命令.md)**，包含写文章、本地预览、发布、更新与回退命令。

Luka 原版样式来自 [wzsyyh/luka-homepage-template](https://github.com/wzsyyh/luka-homepage-template)，许可证保存在 `themes/luka/LICENSE.md`。Hexo 适配增加笔记列表、分类、标签、归档、搜索、文章页、说说、友链，以及原有 Markdown 标签兼容。旧 Butterfly 文件保留，便于回退。

## 发布

Netlify 生产项目 `econfinny` 跟踪本仓库的 `main`，构建静态内容到 `public/`。<https://www.econfinny.com/> 显示学术主页，<https://blog.econfinny.com/> 和 <https://econfinny.netlify.app/> 显示博客。域名分流写在 `netlify.toml`。功能分支用于本地检查，合并并推送 `main` 后触发生产更新。

GitHub Pages 使用 `.github/workflows/hexo-pages.yml`：运行 Hexo 构建，再上传 `public/` 并部署。首次启用需在仓库 Settings → Pages → Build and deployment 中选择 **GitHub Actions**，再推送 `main` 或手动运行工作流。不要让 GitHub 默认的 Jekyll 构建器直接处理 Hexo 源码。此工作流不用 `master`，Netlify 也不依赖 `hexo deploy`。

## 2026-12-06 访问故障排查

- 本地与 GitHub `main` 同为 `c31799c`，Netlify 当前生产发布也是这个提交。
- GitHub Pages 仍在显示 2024-11-22 发布的 3 篇文章。最新的默认 Pages 构建失败，日志为 `github-pages 232 | Error: The butterfly theme could not be found.`，因为它使用 Jekyll 处理 Hexo 配置。失败记录：<https://github.com/FinneasY/FinneasY.github.io/actions/runs/29893417027>。
- Edge 对正式域名报告 `DNS_PROBE_FINISHED_NXDOMAIN`。Google 与 Cloudflare 公共 DNS 查询均返回有效记录；按该记录直连正式域名获得 HTTP 200，并有最新文章。Netlify 默认域名也返回 HTTP 200。因此目前证据指向当前网络/浏览器的解析路径问题，而非源码丢失或 Netlify 构建失败；尚未定位到具体缓存或 DNS 服务。
- 权威 NS 为 `partridge.dnspod.net` 和 `cabbage.dnspod.net`。查询时 `blog` 的 CNAME 为 `econfinny.netlify.com`，它仍能解析。Netlify 后台存在 DNS zone 不等于其 zone 是当前生效的权威解析。无需为此故障直接更换 NS 或重建网站。
- 下一步在浏览器配置可信的安全 DNS 后重新访问，或换手机热点交叉检查。网络设置和 DNS 记录本次均未修改。
