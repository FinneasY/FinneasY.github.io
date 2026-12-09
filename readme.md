# econFinny

袁旭辉（Finneas Yuan / Xuhui Yuan）的学术主页与经济学笔记。项目使用 **Hexo 7 + 自维护的 Luka 主题**，所有页面预先生成，推送 `main` 后自动发布。

| 入口 | 用途 |
| --- | --- |
| [www.econfinny.com](https://www.econfinny.com/) | 学术主页、研究论文、教育经历与 CV |
| [blog.econfinny.com](https://blog.econfinny.com/notes/) | 经济学笔记、分类、标签、友链与说说 |
| [econfinny.netlify.app](https://econfinny.netlify.app/) | Netlify 备用入口 |
| [finneasy.github.io](https://finneasy.github.io/) | GitHub Pages 镜像 |

`www` 与 `blog` 共用一次 Netlify 构建，由 `netlify.toml` 按域名分流。GitHub Pages 从同一份源码独立构建。正式搜索地址是 `www` 和 `blog`；备用站与镜像的 canonical 指向正式地址。

## 本地运行

需要 Node.js 22、npm 和 Python 3。Python 检查脚本只使用标准库；无需翻译 API、本地大模型或数据库。

```bash
npm ci
npm run server
```

- 笔记：`http://localhost:4000/notes/`
- 学术主页：`http://localhost:4000/academic/`
- 英文笔记：`http://localhost:4000/en/notes/`

端口被占用时运行 `npm run server -- --port 4100`。本地不执行 Netlify 域名规则，跨站导航仍指向正式域名。

## 内容与目录

```text
source/
  _posts/                       中文笔记，日常维护的唯一文章源稿
  _data/
    profile.yml                 学术资料及人工中英文文案
    link.yml                    友情链接、头像和双语说明
    shuoshuo.yml                说说
    translations-en.json        全部英文 Markdown 的文章级缓存
    economics-glossary.json     经济学翻译术语表
    english-overrides.json      导航、按钮等人工英文文案
  img/                          正文图片、头像、说说图片
  pdf/                          CV 和研究稿件
  academic/                     学术主页入口
  notes/                        笔记目录入口
  BingSiteAuth.xml               保留的 Bing 所有权验证文件
  <IndexNow key>.txt             保留的 IndexNow 所有权验证文件
themes/luka/
  _config.yml                   姓名、联系方式、头像、CV 和域名
  layout/                       EJS 页面与组件
  scripts/compat.js             Markdown 标签兼容、双语页面生成
  scripts/seo.js                搜索元数据、结构化数据与站点地图
  source/css/                   页面样式
  source/js/                    语言、阅读位置、主题与头像交互
  source/fonts/                 自托管中文宋体及其许可证
tools/                          翻译维护、构建检查、搜索通知脚本
scaffolds/                      Hexo 新建文章/页面模板
drafts/                         未发布研究代码，不进入网站
public/                         自动生成的网站，不提交 Git
```

| 修改内容 | 位置 |
| --- | --- |
| 简介、课程及折叠成绩表、论文、实习与技能 | `source/_data/profile.yml` |
| 姓名与 CV 文件地址 | `themes/luka/_config.yml` |
| 简介末尾 CV 标签与主页布局 | `themes/luka/layout/academic.ejs` |
| 白/黑背景、宋体、Times New Roman 与高亮 | `themes/luka/source/css/` |
| 更新公开 CV | 替换 `source/pdf/Xuhui-Yuan-CV.pdf` |
| 友链 | `source/_data/link.yml` |
| 笔记 | `source/_posts/` |
| 域名分流与旧链接重定向 | `netlify.toml` |

中文界面姓名显示“袁旭辉”，英文显示“Finneas Yuan”；搜索标题和人物数据同时保留 Xuhui Yuan、Finneas Yuan、袁旭辉。中文正文使用自托管的 **Noto Serif SC（思源宋体）**，拉丁文字优先使用 Times New Roman，公式和代码保持各自专用字体。高亮的当前导航、栏目和 CV 加粗；仅 PDF 默认在新标签页打开。

## 写笔记

```bash
npx hexo new post "我的新笔记"
```

为新文章填写稳定的 `urlname`：

```yaml
---
title: 我的新笔记
date: 2026-12-06 12:00:00
updated: 2026-12-06 12:00:00
urlname: my-new-note
categories: 计量经济学
tags:
  - 笔记
---
```

发布后保持 `date` 与 `urlname` 不变，以保留中文原链接。修改内容时同步更新 `updated`。图片和 PDF 使用 `/img/...`、`/pdf/...` 的路径。

研究论文在 `profile.yml` 的 `papers` 维护：`pinned` 控制置顶，`updated` 写实际稿件更新时间，`topics` 是主题标签，`state` / `status` 是研究状态，`pdf` 链接稿件。优先放英文 PDF；没有英文稿时使用中文稿。

## 发布说说

说说保存在 `source/_data/shuoshuo.yml`，最新内容放在列表最前面。多段文字使用 YAML 的文字区块，正文每行缩进四个空格：

```yaml
- date: 2026 12 08 18:00:00
  content: |
    第一段文字。

    第二段文字。
  tags:
    - 生活
```

现有 iOS 快捷指令仍可使用。构建会兼容快捷指令旧模板中只有第一行缩进的多段内容，保留段落、表情和 Markdown；其他数据格式错误会阻止发布。构建还会核对页面中的说说数量，避免数据读取失败后发布空白页。

## 双语笔记如何工作

中文 Markdown 是唯一需要日常编辑的文章。英文全文作为 Markdown 字符串保存在一个 JSON 缓存中，按 `urlname` 索引，不建立第二套英文 Markdown 文件。

1. 脚本直接导出中文源稿、全文语境、术语表和受保护的公式/代码/链接。
2. Codex 或其他 LLM 翻译完整文章，导入时校验 Markdown 结构和受保护内容。
3. SHA-256 检测源稿、术语表与翻译规则变化；未变化的文章复用缓存。
4. Hexo 用相同的 Markdown、KaTeX 与标签流程生成中英文静态页。英文地址为 `/en/notes/<urlname>/`。
5. 语言按钮切换标题、目录、正文及导航，并按章节及章节内比例恢复阅读位置。

**检测更新不等于无人值守翻译。** 修改中文后，可以让 Codex“更新 missing / needs_update 笔记的英文缓存”。部署和读者访问只使用静态文件，不调用 AI。还没有英文缓存的文章可以先发布中文；旧译文过期时保留并显示待更新。

```bash
npm run translations:status
npm run translations:check
python3 tools/translate_site.py export solow-model --output /tmp/solow-request.json
# Codex 阅读请求后生成完整英文响应
python3 tools/translate_site.py import solow-model /tmp/solow-response.json
```

`draft` 表示英文初稿，`reviewed` 表示人工校对完成，`needs_update` 表示原稿、术语表或规则已变化。人工校对可临时导出到项目外：

```bash
python3 tools/translate_site.py export-english solow-model --output /tmp/solow-proofread.md
# 编辑临时稿后验证、导入并标记校对完成
python3 tools/translate_site.py proofread solow-model /tmp/solow-proofread.md
```

已校对译文不会被重新翻译自动覆盖，新版本存为 `candidate`。明确核对后运行 `accept-candidate <ID>`，再用 `review <ID>` 标记校对完成。旧版保存在 `previous_reviewed`。学术主页和友链继续维护人工双语文案，不经过文章翻译流程。

## 检查与发布

```bash
npm test
npm run translations:check
npm run clean
npm run build
git status
# 仅暂存这次确实要发布的文件
git add <本次修改的文件>
git diff --cached
git commit -m "更新主页或笔记"
git push origin main
```

`npm run build` 校验中英文公式、代码、图表、图片、互链、PDF 标签页规则，以及 SEO 元数据、站点地图和本地资源引用。当前 18 篇双语笔记共校验 1171 个渲染公式。

数学公式在构建时由 KaTeX 渲染；同版本的样式与 WOFF2 数学字体随网站生成，不依赖外部公式 CDN，也无需浏览器再次渲染。`tools/check_site.py` 同时检查公式字体类名与本地字体文件，避免版本不匹配导致变量斜体丢失。

英文缓存条目可使用 `math_text_en` 映射翻译公式中 `\text{…}` 的文字标签。公式的符号、数值和结构仍由导入校验与构建检查保护；中文原稿中的公式文字保持原样。

- Netlify：执行 `npm run netlify`，发布 `public/`。
- GitHub Pages：`.github/workflows/hexo-pages.yml` 安装依赖、运行检查、构建并发布。
- `master` 不参与日常发布；不需要 `hexo deploy`、Algolia 或手动上传 `public/`。
- 更新本地使用 `git pull --ff-only origin main`；撤销已发布提交使用 `git revert <提交号>` 后重新推送。

## 搜索引擎发现与收录

- 学术主页：`https://www.econfinny.com/sitemap.xml`，包含正式学术主页。
- 笔记站：`https://blog.econfinny.com/sitemap.xml`，包含中英文笔记、目录、分类和标签等页面。
- 两个域名各自的 `robots.txt` 声明对应站点地图，并允许获取页面、图片、CSS、JavaScript 和字体。保留现有排除 `/pdf/` 抓取的设置；PDF 本身仍是可直接访问的公开下载资源。
- 页面输出明确的标题、摘要、canonical、Open Graph，以及 ProfilePage / Person / BlogPosting 结构化数据。中英文笔记具有互相对应的 `hreflang`。
- Google Search Console 使用现有的 `econfinny.com` 域名资源；Bing 保留已有验证文件。发布后提交或重新读取上述地图，并在网址检查中检查主页与重要文章。

参与 IndexNow 的搜索引擎还可在正式部署成功后主动通知：

```bash
python3 tools/submit_indexnow.py            # 只查看准备提交的数量
python3 tools/submit_indexnow.py --submit   # 验证线上所有权文件后发送
```

本机 DNS 失效时，可临时追加 `--resolve-ip <当前已验证的源站IPv4>`；只影响此次所有权文件请求，保留 HTTPS 证书验证，不修改系统 DNS。

该通知不是构建步骤，也不向搜索引擎发送草稿或 PDF。Google 不使用 IndexNow，需通过 Search Console / 站点地图发现。允许抓取、提交成功和实际收录是不同状态，搜索引擎决定收录时间及排名；不能承诺姓名搜索立即出现或固定名次。

## 已完成的资源整合

当前仅保留 Luka。原 Butterfly、Fluid、Landscape 配置、闲置样式/图片、重复的公开脚手架和未使用插件已经移除。原文章使用的 note、tabs、timeline、btn、chartjs、mermaid 标签由 `compat.js` 接管，文章图表、教程截图、CV、论文、头像、评论、搜索和网站运行时间保留。

原来放在公开目录中的未发布 Python 代码移入 `drafts/`。历史文件可从 Git 历史恢复；不需要将旧主题作为常驻备份复制留在项目里。

## 来源与许可

Luka 布局改编自 [wzsyyh/luka-homepage-template](https://github.com/wzsyyh/luka-homepage-template)，MIT 许可证位于 `themes/luka/LICENSE.md`。中文字体来自 [Google Fonts / Noto Serif SC](https://github.com/google/fonts/tree/main/ofl/notoserifsc)，SIL Open Font License 位于 `themes/luka/source/fonts/OFL.txt`。字体文件保留 GB2312 常用中文、站内现有用字及标点，压缩为约 1.35 MB 的 WOFF2，自托管加载。需要更新字库时，下载上述官方 TTF，然后运行 `uv run --with 'fonttools[woff]' python tools/build_songti_font.py /路径/NotoSerifSC.ttf`。这是可选维护步骤，不属于部署依赖。

更详细的日常操作见 [项目说明与常用命令](项目说明与常用命令.md)。
