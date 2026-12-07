# econFinny

Finneas 的个人主页与经济学笔记，使用 Hexo 7 与 Luka 主题。

## 本地开发

需要 Node.js 22 和 Python 3（标准库）。首次运行 `npm ci`，之后运行 `npm run clean && npm run build` 构建，或 `npm run server` 预览。Markdown 文章仍在 `source/_posts/`，文章链接规则保持不变。学术资料的中英文内容在 `source/_data/profile.yml`，布局在 `themes/luka/layout/academic.ejs`；`/about/` 共用同一份资料。CV 下载文件在 `source/pdf/Xuhui-Yuan-CV.pdf`。博客首页在 `themes/luka/layout/index.ejs`，个人信息与链接在 `themes/luka/_config.yml`。

所有页面提供 `EN / 中文` 切换。学术主页和友链保留人工双语文案；笔记只维护中文 Markdown，完整英文 Markdown 统一缓存于 `source/_data/translations-en.json`。Codex 根据全文与经济学术语表翻译，SHA-256 检测更新，保护人工校对结果；Hexo 使用相同流程生成中英文静态页，切换时保留章节阅读位置。部署和访问不调用 AI 服务，新译文需由 Codex 主动生成并导入。`npm test` 检查缓存流程，`npm run build` 校验双语公式与页面完整性。维护方法见下方操作说明。

**日常操作请看 [项目说明与常用命令](项目说明与常用命令.md)**，包含写文章、本地预览、发布、更新与回退命令。

Luka 原版样式来自 [wzsyyh/luka-homepage-template](https://github.com/wzsyyh/luka-homepage-template)，许可证保存在 `themes/luka/LICENSE.md`。Hexo 适配增加笔记列表、分类、标签、归档、搜索、文章页、说说、友链，以及原有 Markdown 标签兼容。旧 Butterfly 文件保留，便于回退。

## 发布

Netlify 生产项目 `econfinny` 跟踪本仓库的 `main`，构建静态内容到 `public/`。<https://www.econfinny.com/> 显示学术主页，<https://blog.econfinny.com/> 和 <https://econfinny.netlify.app/> 显示笔记。域名分流写在 `netlify.toml`。功能分支用于本地检查，合并并推送 `main` 后触发生产更新。

GitHub Pages 使用 `.github/workflows/hexo-pages.yml`：运行 Hexo 构建，再上传 `public/` 并部署。首次启用需在仓库 Settings → Pages → Build and deployment 中选择 **GitHub Actions**，再推送 `main` 或手动运行工作流。不要让 GitHub 默认的 Jekyll 构建器直接处理 Hexo 源码。此工作流不用 `master`，Netlify 也不依赖 `hexo deploy`。

## 2026-12-06 访问故障与处理结果

- 最初本地、GitHub `main` 与 Netlify 均为 `c31799c`，但 GitHub Pages 停留在 2024 年。原因是默认 Jekyll 构建器无法处理 Hexo，报错 `The butterfly theme could not be found.`。现已改为 GitHub Actions 构建 Hexo，并成功发布 Luka 版博客。
- DNS 权威服务器仍为 DNSPod，未改 NS。`www` 和 `blog` 的 CNAME 均更新为 `econfinny.netlify.app`；Netlify 绑定了二者，并签发覆盖二者的证书。
- `www` 使用 `netlify.toml` 中的域名规则显示学术主页，`blog`、Netlify 默认地址及 GitHub Pages 显示笔记。17 篇文章和原文章链接保留。
- 原网络解析导致 Edge 报 `DNS_PROBE_FINISHED_NXDOMAIN`。公共 DNS 和源站均正常；经授权将 Edge 的安全 DNS 改为 Cloudflare 后，浏览器已实际打开两个正式域名。系统 DNS 未修改，终端访问仍可能受原网络解析影响。
