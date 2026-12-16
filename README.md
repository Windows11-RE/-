# Firefly_Win11RE 的个人网站

一个基于 **Vue 3 + Vite** 重构的个人网站，部署在 GitHub Pages。网站保留了原有的静态文章体系：首页与文章管理器在运行时读取仓库 `posts/` 目录下的 `index.json` 与文章 HTML 文件。

> 仅供学习交流。

## 技术栈

- Vue 3（`<script setup>` 单文件组件）
- Vue Router 5（history 模式，构建时生成 `404.html` 兜底 GitHub Pages）
- Vite 8（构建、开发服务器）
- Quill 1.3.7（文章管理器富文本编辑器，已改为 npm 依赖，不再依赖 CDN）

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
| 文章管理器 | `/article-manager`（兼容 `/article-manager.html`） | 新建/编辑/批量管理文章，生成静态 HTML 与 `index.json`，支持从仓库导入 |
| 文章详情 | `/posts/<分类>/<文章>.html` | 仓库中的静态 HTML 文件，由 GitHub Pages 直接提供 |

## 目录结构

```text
.
├── index.html                  # Vite 入口（Vue 应用挂载点）
├── vite.config.js              # 构建配置：复制仓库静态目录、生成 404.html、开发期样式直出
├── package.json
├── .github/workflows/deploy.yml# GitHub Pages 自动构建部署
├── src/
│   ├── main.js                 # 应用入口
│   ├── App.vue                 # 根布局：公共页壳 + 管理器独立布局 + 壁纸初始化
│   ├── router/index.js         # 路由表（保留旧 .html 地址别名）
│   ├── views/                  # 页面级组件：Home / About / ArticleManager / NotFound
│   ├── components/
│   │   ├── layout/             # SiteHeader、SiteFooter
│   │   ├── home/               # HeroBanner、CategoryFilter、PostCard
│   │   └── manager/            # ArticleSidebar、ArticleForm、RichTextEditor、ArticlePreview、ImportDialog
│   ├── services/               # postIndex（读取仓库索引）、wallpaper、articleStorage
│   ├── utils/                  # paths、smartPaste、image、articleExporter
│   └── styles/                 # app.css（复用 css/style.css + home/about）、manager.css
├── css/style.css               # 公共基础/布局/静态文章详情样式（文章页直接引用，路径保持兼容）
├── js/bing-wallpaper.js        # 必应每日一图脚本（文章页与 Vue 应用共用，路径保持兼容）
├── posts/                      # 仓库文章内容目录（构建时原样复制到 dist/posts/）
│   ├── index.json              # 文章索引
│   ├── welcome/welcome.html
│   └── review/Data-Structures-review.html
├── public/.nojekyll            # 关闭 GitHub Pages 的 Jekyll 处理
├── docs/
│   ├── REFACTORING.md          # 重构说明（结构、改动、关键实现、部署）
│   └── archive/                # 重构前的旧文档与旧数据（仅存档）
└── dist/                       # 构建产物（已 gitignore）
```

## 发布文章流程（与原流程一致）

1. 打开 `/article-manager`，新建或编辑文章，点击「保存」（停止输入 2 秒也会自动保存到浏览器 `localStorage` 的 `articles` 键）。
2. 点击「生成 HTML」，下载 `<分类>-<文件名>.html`，重命名为 `<文件名>.html` 后放入仓库 `posts/<分类>/` 目录。
3. 点击「导出 index.json」，替换仓库根目录的 `posts/index.json`。
4. 提交并推送到 `main`，等待 GitHub Actions 构建部署完成。

> `posts/`、`css/`、`js/` 始终保留在仓库根目录；构建时由 `vite.config.js` 中的插件原样复制到 `dist/` 对应路径，因此站点在运行时仍按 `posts/index.json → posts/<分类>/<文章>.html` 的原路径读取仓库内容。

## GitHub Pages 部署配置

1. 在仓库 **Settings → Pages → Build and deployment** 中，将 **Source** 选择为 **GitHub Actions**。
2. 推送到 `main` 后，`.github/workflows/deploy.yml` 会自动执行 `npm ci && npm run build`，并把 `dist/` 发布为 GitHub Pages。

站点默认部署在域名根路径 `/`。若以后部署到子路径（例如 `https://user.github.io/repo/`），构建时设置环境变量：

```bash
VITE_BASE=/repo/ npm run build
```

## 更多说明

- 重构详情、关键实现与改动清单见 [docs/REFACTORING.md](docs/REFACTORING.md)。
- 旧版使用指南与调试文档已归档到 `docs/archive/`，其中的旧工具路径（如 `generate-static-posts.html`、`admin.html`）已被历史版本移除，仅作参考。
