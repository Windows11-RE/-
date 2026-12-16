# Firefly_Win11RE 的个人网站

一个基于 **Vue 3 + Vite** 重构的个人网站，部署在 GitHub Pages。网站保留静态文章体系：首页与文章管理器在运行时读取仓库 `posts/` 目录下的 `index.json` 与文章 HTML 文件。

> 仅供学习交流。

## 技术栈

- Vue 3（`<script setup>` 单文件组件）
- Vue Router 5（history 模式，构建时生成 `404.html` 兜底 GitHub Pages）
- Vite 8（构建、开发服务器）
- Quill 1.3.7（文章管理器富文本编辑器，npm 依赖）
- markdown-it 15 + KaTeX 0.19（Markdown 与 LaTeX 公式混排渲染）
- 浏览器原生 File System Access API / GitHub Contents API（文章管理器仓库直存，不依赖 localStorage）

## 快速开始

要求 Node.js ≥ 20.19（推荐 22）。

```bash
npm install        # 安装依赖
npm run dev        # 本地开发：http://localhost:5173
npm run build      # 生产构建，输出到 dist/
npm run preview    # 本地预览构建产物：http://localhost:4173
```

## 页面与地址

| 页面 | 地址 | 说明 |
| --- | --- | --- |
| 首页 | `/` | 读取 `posts/index.json` 展示公开文章，支持按分类筛选 |
| 关于 | `/about`（兼容 `/about.html`） | 联系方式与 QQ 交流群 |
| 文章管理器 | `/article-manager`（兼容 `/article-manager.html`） | 仓库直存的文章编辑器：富文本 / Markdown + LaTeX、图片写入仓库、批量管理 |
| 文章详情 | `/posts/<分类>/<文章>.html` | 仓库中的静态 HTML 文件，由 GitHub Pages 直接提供 |

## 目录结构

```text
.
├── index.html                  # Vite 入口（Vue 应用挂载点）
├── vite.config.js              # 构建配置：复制仓库静态目录/KaTeX 资源、生成 404.html、开发期样式直出
├── package.json
├── .github/workflows/deploy.yml# GitHub Pages 自动构建部署
├── src/
│   ├── main.js / App.vue       # 应用入口与公共布局
│   ├── router/index.js         # 路由表（保留旧 .html 地址别名）
│   ├── views/                  # Home / About / ArticleManager / NotFound
│   ├── components/
│   │   ├── layout/             # SiteHeader、SiteFooter
│   │   ├── home/               # HeroBanner、CategoryFilter、PostCard
│   │   └── manager/            # ManagerConnect、ArticleSidebar、ArticleForm、RichTextEditor、ArticlePreview
│   ├── services/
│   │   ├── postIndex.js        # 首页读取 posts/index.json
│   │   ├── wallpaper.js        # 包装 js/bing-wallpaper.js
│   │   └── storage/            # localFolderStorage（本地目录）、githubRepoStorage（GitHub API）
│   ├── utils/
│   │   ├── articleDocument.js  # 文章 HTML/index 生成与解析（含 Markdown 源码存储）
│   │   ├── contentImages.js    # 正文仓库相对图片 ↔ 显示 URL 映射
│   │   ├── markdown.js         # markdown-it + KaTeX 渲染（$...$、$$...$$、\(...\)、\[...\]）
│   │   ├── smartPaste.js       # 识别图片链接文本
│   │   ├── image.js            # 图片压缩与文件名生成
│   │   ├── download.js / paths.js
│   └── styles/                 # app.css（复用 css/style.css + home/about）、manager.css、manager-shell.css
├── css/style.css               # 公共基础/布局/静态文章详情/KaTeX 公式样式（文章页直接引用）
├── js/bing-wallpaper.js        # 必应每日一图脚本（文章页与 Vue 应用共用）
├── posts/                      # 仓库文章内容目录（构建时原样复制到 dist/posts/）
├── public/.nojekyll            # 关闭 GitHub Pages 的 Jekyll 处理
├── docs/
│   ├── REFACTORING.md          # 重构说明（结构、改动、关键实现、部署、文章管理器 v2）
│   └── archive/                # 重构前的旧文档与旧数据（仅存档）
└── dist/                       # 构建产物（已 gitignore）
```

## 文章管理器使用方式（不依赖 localStorage）

打开 `/article-manager` 后选择存储方式，二选一：

1. **本地仓库目录（推荐，配合 GitHub Desktop 提交）**
   - 点击「选择仓库根目录」，选择包含 `posts/index.json` 的仓库文件夹（需要 Chrome / Edge）。
   - 列表读取 `posts/index.json`，选中文章时读取对应 HTML；编辑停止 2 秒后自动写入磁盘文件；保存会更新文章 HTML、`posts/index.json`，并在改名时删除旧文章 HTML。
2. **GitHub 仓库**
   - 填写仓库所有者、仓库名、分支与 Fine-grained PAT（仅需该仓库 **Contents: Read and write** 权限）。
   - 点击「保存并提交」后，通过 GitHub Contents API 依次提交图片、文章 HTML 和 `posts/index.json`；Token 只保存在当前页面内存中，不写入 localStorage / sessionStorage，刷新页面后需重新输入。

两种模式下文章数据都以仓库文件为唯一来源，不使用 localStorage。

### 编辑格式

- **富文本**：Quill 所见即所得编辑器，支持标题、加粗/斜体/下划线/删除线、颜色、列表、引用、代码块、链接、图片。
- **Markdown + LaTeX**：纯文本编辑 + 实时预览，支持常见 Markdown 元素与公式混排：
  - 行内公式：`$E = mc^2$`、`\(a^2 + b^2 = c^2\)`
  - 块级公式：`$$...$$`、`\[...\]`（支持多行与 `aligned` 等环境）
  - 保存时把渲染结果写入静态文章 `.post-content`，并把 Markdown 源码保存在隐藏的 `.post-markdown-source` 中，再次编辑时自动还原为 Markdown 模式。
  - 生成的静态文章 HTML 会引入 `../../css/katex/katex.min.css`（构建时自动从 `node_modules/katex/dist` 复制样式与字体到 `dist/css/katex/`）。

### 图片插入与存储

- 正文图片不再以 Base64 塞进正文或 localStorage，而是作为二进制文件写入 `/posts/<分类>/images/`，正文只保存相对路径 `images/xxx.jpg`。
- 支持：Quill 工具栏上传、Markdown 模式「上传图片」、粘贴截图、拖拽图片、插入网络图片 URL、智能识别粘贴的图片链接文本。
- 大于 500KB 的图片会在浏览器端缩放到最大宽 1200 并转 JPEG(0.8) 后再写入；GIF/SVG 保留原文件。
- 封面图同样可上传到仓库或使用 URL；仓库内封面在首页与文章页均可正常解析。

### 旧版发布流程

之前通过下载 `index.json` 与文章 HTML 手动放入 `posts/` 的方式仍保留为辅助能力：「下载 HTML」和「导出 index.json（备份）」按钮可随时下载当前文章/索引；但日常发布直接保存到仓库即可，无需手动覆盖文件。

## GitHub Pages 部署配置

1. 在仓库 **Settings → Pages → Build and deployment** 中，将 **Source** 选择为 **GitHub Actions**。
2. 推送到 `main` 后，`.github/workflows/deploy.yml` 会自动执行 `npm ci && npm run build`，并把 `dist/` 发布为 GitHub Pages。

站点默认部署在域名根路径 `/`。若以后部署到子路径（例如 `https://user.github.io/repo/`），构建时设置环境变量：

```bash
VITE_BASE=/repo/ npm run build
```

## 更多说明

- 重构详情、关键实现与改动清单见 [docs/REFACTORING.md](docs/REFACTORING.md)。
- 旧版使用指南与调试文档已归档到 `docs/archive/`，仅作参考。
