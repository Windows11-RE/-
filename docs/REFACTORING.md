# 个人网站 Vue 3 重构说明

本文档记录本次重构后的项目结构、核心文件改动、关键页面/组件实现、UI 更新以及构建与部署配置调整。

## 1. 重构目标与结果

- 原站点由 `index.html`、`about.html`、`article-manager.html`（1796 行、内联 CSS/JS 混写）和 `css/style.css`（2608 行，含大量已删除页面的样式）构成，逻辑分散、重复严重。
- 重构后使用 **Vue 3 + Vue Router + Vite**，按「页面（views）—组件（components）—服务（services）—工具（utils）—样式（styles）」拆分。
- **根据后续要求更换了新 UI**：极光玻璃 / 现代浅色主题（深色 Hero 面板 + 渐变强调色 + 玻璃质感卡片 + 深色侧栏文章管理器），内容与交互功能保持一致。
- **保留并继续使用仓库静态内容读取能力**：`posts/` 仍在仓库根目录，站点在运行时继续通过 `posts/index.json` 与 `posts/<分类>/<文章>.html` 读取文章；静态文章页引用的 `../../css/style.css`、`../../js/bing-wallpaper.js` 路径保持不变。
- 清理了已失效的旧后台脚本（`auth.js`、`admin.js`、`editor.js`、`analytics.js`、`backup.js`、`github-config.js`、`github-storage.js`、`static-loader.js`）与旧文档（移入 `docs/archive/`）。

## 2. 重构后的项目结构

```text
windows11-re.github.io/
├── index.html                       # Vite 入口（仅挂载 #app + 引入 /src/main.js）
├── vite.config.js                   # Vite 配置 + 两个自定义插件
├── package.json / package-lock.json # 依赖与脚本（dev / build / preview）
├── .github/workflows/deploy.yml     # GitHub Pages 自动构建部署
├── public/
│   └── .nojekyll                    # 关闭 Jekyll 处理
├── posts/                           # 仓库文章目录（保持原位，原样复制到 dist/posts/）
│   ├── index.json                   # 文章索引（清理了 1 条损坏的空对象条目）
│   ├── welcome/welcome.html         # 静态文章页（内容与资源路径均未改动）
│   └── review/Data-Structures-review.html
├── css/style.css                    # 公共基础/布局/静态文章详情样式（文章页直接引用）
├── js/bing-wallpaper.js             # 必应每日一图（文章页经典脚本 + Vue 复用）
├── src/
│   ├── main.js                      # createApp + router + 全局样式
│   ├── App.vue                      # 根布局：公共页壳 / 管理器布局、壁纸初始化
│   ├── router/index.js              # 路由表（history 模式，保留旧 .html 别名）
│   ├── views/
│   │   ├── HomeView.vue             # 首页：读取索引、分类筛选、文章网格
│   │   ├── AboutView.vue            # 关于页：个人名片 + 联系方式/交流群
│   │   ├── ArticleManagerView.vue   # 文章管理器：三栏状态编排
│   │   └── NotFoundView.vue         # 404
│   ├── components/
│   │   ├── layout/SiteHeader.vue
│   │   ├── layout/SiteFooter.vue
│   │   ├── home/HeroBanner.vue
│   │   ├── home/CategoryFilter.vue
│   │   ├── home/PostCard.vue
│   │   └── manager/
│   │       ├── ArticleSidebar.vue   # 左侧列表、批量选择、导入/导出入口
│   │       ├── ArticleForm.vue      # 标题/分类/封面/摘要等表单
│   │       ├── RichTextEditor.vue   # Quill 封装（图片压缩、智能粘贴）
│   │       ├── ArticlePreview.vue   # 实时预览
│   │       └── ImportDialog.vue     # 从仓库导入对话框
│   ├── services/
│   │   ├── postIndex.js             # 读取 posts/index.json
│   │   ├── wallpaper.js             # 包装 js/bing-wallpaper.js
│   │   └── articleStorage.js        # localStorage('articles') 与容量提示
│   ├── utils/
│   │   ├── paths.js                 # withBase：仓库相对路径 → 站点地址
│   │   ├── smartPaste.js            # 识别 Markdown/HTML/BBCode/URL 图片链接
│   │   ├── image.js                 # canvas 压缩、FileReader 封装
│   │   └── articleExporter.js       # 生成静态文章 HTML / index.json / 下载
│   └── styles/
│       ├── app.css                  # @import css/style.css + home.css + about.css
│       ├── home.css                 # 首页样式
│       ├── about.css                # 关于页样式
│       └── manager.css              # 文章管理器样式（.am- 前缀）
└── docs/
    ├── REFACTORING.md               # 本文件
    └── archive/                     # 旧版指南、调试记录、旧 analytics.json
```

## 3. 核心文件改动说明

| 文件 | 改动 |
| --- | --- |
| `index.html` | 从手写首页改为 Vite 单页入口，只保留页面标题、`#app` 与 `/src/main.js` |
| `about.html`、`article-manager.html` | 删除原独立页面，由 Vue 路由 `/about`、`/article-manager` 接管；旧 `.html` 地址通过路由 alias + 404 兜底继续可用 |
| `css/style.css` | 2608 行 → 约 500 行：去除旧评论、Markdown 预览、旧后台/编辑器、Quill 等失效样式；保留并重构公共基础、站点骨架、壁纸与静态文章详情样式，适配新 UI |
| `js/bing-wallpaper.js` | 保留类与全局 API（`applyBingWallpaperToBody` / `applyBingWallpaperToElement`、缓存键、API 地址），精简内部逻辑并避免重复插入遮罩；新增 `window` 显式挂载供 Vue 侧引入 |
| 旧 `js/*.js` | 删除 `admin.js`、`analytics.js`、`auth.js`、`backup.js`、`editor.js`、`github-config.js`、`github-storage.js`、`static-loader.js`（对应页面 `admin.html` / `editor.html` / `login.html` / `github-config.html` 已在历史版本中被删除，均为不可达代码） |
| `posts/index.json` | 清理一个只有 `{ }` 的损坏条目，仅保留有效文章；索引结构、字段与相对 `url` 不变 |
| `posts/welcome/welcome.html`、`posts/review/Data-Structures-review.html` | 内容与引用路径未改动 |
| `posts/`、`css/`、`js/` 之外的原根目录杂项文档 | 移至 `docs/archive/` 存档，`analytics.json` 一并归档；根目录保留 `README.md` 与新文档 |
| `vite.config.js` | 新增：构建后将 `posts/`、`css/`、`js/` 原样复制到 `dist/`；复制 `index.html` 为 `404.html`；开发模式对 `/css/style.css` 直出 `text/css`（避免 Vite 将 `<link>` 请求转换为 JS 导致文章页开发期无样式）；`base` 支持 `VITE_BASE` |
| `.gitignore` | 整理为依赖/构建产物、环境变量、临时文件等规则，移除已失效的旧文件名条目 |
| `package.json` | 新增 `dev` / `build` / `preview` 脚本；依赖 `vue 3.5.x`、`vue-router 5.7.x`、`quill 1.3.7`、`vite 8.4.x`、`@vitejs/plugin-vue 6.1.x` |
| `.github/workflows/deploy.yml` | 新增 GitHub Actions：Node 22 → `npm ci` → `npm run build` → 上传 `dist/` 并部署到 GitHub Pages |

## 4. 关键页面与组件实现

### 4.1 路由与整体布局

- `src/router/index.js` 使用 `createWebHistory(import.meta.env.BASE_URL)`，路由：
  - `/` → `HomeView`（同步加载）
  - `/about`，alias `/about.html` → `AboutView`（懒加载）
  - `/article-manager`，alias `/article-manager.html` → `ArticleManagerView`（懒加载，`meta.layout = 'manager'`）
  - 其余 → `NotFoundView`
- `App.vue` 根据 `route.meta.layout` 决定布局：公共页渲染 `SiteHeader + main.container > router-view + SiteFooter`；管理器页只渲染全屏 `router-view`，并切换 `body.manager-mode`（锁定滚动）。首次进入公共页时调用 `applyBingWallpaperToBody({ overlay: true, overlayColor: 'rgba(255,255,255,0.1)' })` 并添加 `has-wallpaper`，与原行为一致。

### 4.2 首页 `HomeView.vue`

```js
const loading = ref(true)
const posts = ref([])
const activeCategory = ref('all')

const categories = computed(() => {
  const names = [...new Set(posts.value.map((p) => p.category).filter(Boolean))]
  return names.sort((a, b) => a.localeCompare(b, 'zh-CN'))
})

const visiblePosts = computed(() => {
  const publicPosts = posts.value.filter((p) => p.visibility !== 'private')
  return activeCategory.value === 'all'
    ? publicPosts
    : publicPosts.filter((p) => p.category === activeCategory.value)
})

onMounted(async () => {
  posts.value = await fetchPosts()   // 读取 posts/index.json
  loading.value = false
})
```

- `HeroBanner.vue`：新 UI 的深色极光 Hero（保留「欢迎来到SYSTEM_Win11_RE的个人网站」「本网站仅供学习交流」文案），包含「浏览文章」锚点与「关于我」路由按钮，以及装饰终端。
- `CategoryFilter.vue`：`v-model` 控制当前分类，渲染「全部」+ 去重排序后的分类胶囊按钮。
- `PostCard.vue`：`<a class="post-card" :href="withBase(post.url)">`，整卡跳转到仓库中的静态文章 HTML，保留封面、分类标签、日期、摘要。

### 4.3 关于页 `AboutView.vue`

- 联系方式与 4 个 QQ 交流群文案与原页面逐字一致；结构修复了原 `about.html` 中缺失的 `</ul>` 闭合标签。
- 新 UI：渐变头像块 + 简介 + 双栏信息面板；联系方式/交流群由数组 `v-for` 渲染。

### 4.4 文章管理器 `ArticleManagerView.vue`

三栏结构（`ArticleSidebar` 300px、编辑区自适应、`ArticlePreview` 400px）与全部原有功能保留：

- **状态与来源**：`articles` 从 `localStorage['articles']` 加载（沿用原键名，已有草稿不丢失）；`currentArticle` 由 `currentId` 计算，表单直接双向绑定当前文章对象，列表/预览实时同步。
- **自动保存**：输入变化调用 `handleArticleChange()`，状态先显示「✏️ 编辑中...」，2 秒防抖后 `saveCurrentArticle(true)` 写入 localStorage 并显示「💾 自动保存」；空间不足时返回与原实现一致的提示文案。
- **`RichTextEditor.vue`**：用 npm 版 Quill（`quill/dist/quill.snow.css`）替代 CDN；通过 `key` 按文章 ID 重新挂载。
  - `handleImageUpload`：选图 → 大于 500KB 用 canvas 压缩到最大宽 1200 / JPEG 0.8 → 压缩后仍超 2MB 二次确认 → 插入编辑器，并保留大小提示。
  - `setupSmartPaste`：监听 `quill.root` 的 `paste`，调用 `extractImageLinks()` 识别 Markdown / HTML `<img>` / BBCode / 纯图片 URL，阻止默认粘贴并批量 `insertEmbed`。
- **`ArticleForm.vue`**：标题、分类、作者、日期、可见性、摘要、封面（本地图片→Base64 / URL / 清除 / 预览），校验文案与原实现一致（图片类型、5MB 上限、500KB 确认）。
- **`ArticleSidebar.vue`**：文章列表（标题兜底「无标题」、分类兜底「未分类」）、批量模式复选框、全选/取消/删除（修复了原实现删除后提示数量恒为 0 的问题）、新建/从仓库导入、生成所有 HTML、导出 index.json。
- **`ImportDialog.vue` + `confirmImport`**：`fetch(withBase('posts/index.json'))` 读取索引并过滤空条目；逐篇 `fetch(withBase(post.url))` 读取仓库文章 HTML，`DOMParser` 解析 `.post-content` 后按 `id` upsert 到本地草稿。
- **`ArticlePreview.vue`**：标题/日期/作者/分类/封面/正文实时预览，空状态与占位文案保持原样。
- **`articleExporter.js`**：`generateFilename()` 规则不变；生成的静态 HTML 继续使用 `../../css/style.css`、`../../js/bing-wallpaper.js`，保留 `.post-content` 结构以支持反向导入；补充了标题/摘要/属性的 HTML 转义，并将生成模板中的站点名统一为 `SYSTEM_Win11_RE的个人网站`；`buildIndexData()` 输出的 `url` 仍为 `posts/<分类>/<文件名>.html`。
- 底部「🧪 测试保存」与超过 70% 的 localStorage 空间警告浮层一并保留。

### 4.5 壁纸服务复用

- `src/services/wallpaper.js` 仅做副作用引入与转发：

```js
import '../../js/bing-wallpaper.js'

export async function applyBingWallpaperToBody(options = {}) {
  return window.applyBingWallpaperToBody(options)
}
```

这样 Vue 应用与静态文章页共用仓库根目录同一份 `js/bing-wallpaper.js`，缓存键 `bingWallpaperCache`、API 地址不变；获取失败时回退为与新 UI 匹配的浅色渐变。

## 5. 仓库目录/文件读取能力的保留说明

这是本次重构的硬约束，具体保障点如下：

1. **源目录位置不变**：`posts/`（含 `index.json` 与按分类存放的静态文章 HTML）、`css/`、`js/` 仍在仓库根目录，原有发布流程（导出 HTML 放进 `posts/<分类>/`、替换 `posts/index.json`、推送）不需要改动。
2. **运行时读取路径不变**：
   - 首页通过 `fetch(withBase('posts/index.json'))` 读取文章索引；
   - 文章卡片仍指向 `posts/<分类>/<文章>.html` 真实静态文件（不在 Vue 内伪造文章数据）；
   - 文章管理器「从仓库导入」仍读取 `posts/index.json` 后逐篇 `fetch` 对应 HTML 文件并解析 `.post-content`；
   - `withBase()` 在根路径部署时等价于原相对路径 `posts/...`，同时兼容 `VITE_BASE` 子路径部署。
3. **静态文章页路径解析不变**：文章 HTML 中的 `../../css/style.css`、`../../js/bing-wallpaper.js`、`../../index.html`、`../../about.html` 均未改动；`vite.config.js` 在构建时把 `css/`、`js/`、`posts/` 原样复制到 `dist/` 对应路径，并生成 `404.html` 兜底 SPA 路由。
4. **开发期读取可用**：Vite 开发服务器直接服务根目录的 `posts/`；自定义中间件对 `css/style.css` 按原始 `text/css` 返回，解决了 Vite 将 `<link>` 请求的 CSS 转换为 JS 模块的问题。
5. **访问控制不变**：现有公开页面（首页、关于、静态文章、文章管理器）原本均无访问拦截，文章管理器保持直接可访问；原 `auth.js` 仅服务于历史版本中已被删除的 `login.html` / `admin.html`，不参与现有页面的仓库内容读取，故随死代码一并清理（仍可在 git 历史中找回）。

## 6. 构建与部署配置调整

- **本地**：`npm install` → `npm run dev`（5173）或 `npm run build && npm run preview`（4173）。
- **构建产物 `dist/`**：

```text
dist/
├── index.html            # Vue 应用
├── 404.html              # 与 index.html 相同，GitHub Pages SPA 兜底
├── .nojekyll
├── assets/               # 带 hash 的 JS/CSS（管理器与 Quill 单独分包懒加载）
├── css/style.css         # 静态文章页引用
├── js/bing-wallpaper.js  # 静态文章页引用
└── posts/                # 文章索引与全部文章 HTML
```

- **GitHub Pages**：部署方式由「直接发布仓库根目录静态文件」调整为「GitHub Actions 构建后发布 `dist/`」。需要在仓库 **Settings → Pages → Build and deployment → Source** 选择 **GitHub Actions**；之后推送到 `main` 即由 `.github/workflows/deploy.yml` 自动构建部署。
- **子路径部署**：默认 `base: '/'`（适配 `windows11-re.github.io` 用户站点）；若部署到项目子路径，构建时设置 `VITE_BASE=/仓库名/`。

## 7. 验证记录

已执行 `npm run build`，并用无头 Chrome 对 `npm run preview` 与 `npm run dev` 做了端到端检查：

- 首页：标题、Hero 文案、分类按钮、文章卡片（链接 `/posts/welcome/welcome.html`）、页脚与壁纸 `has-wallpaper` 均正常；分类筛选生效。
- 关于页：`/about` 与旧地址 `/about.html` 均可访问，联系方式与交流群完整，导航高亮正确。
- 静态文章页：`/posts/welcome/welcome.html` 样式加载正常（`post-detail` 内边距 48px、半透明卡片背景、sticky 头部），正文与 2 张图片存在；`/posts/review/Data-Structures-review.html` 返回 200。
- 文章管理器（`/article-manager.html`）：新建文章、Quill 输入、实时预览、2 秒自动保存（状态「💾 自动保存」）、手动保存、生成单篇 HTML（引用 `../../css/style.css`、`../../js/bing-wallpaper.js` 且包含 `.post-content`）、导出 `index.json`、从仓库导入并从 `.post-content` 还原正文、批量选择全选/取消、预览开关均通过。
- 控制台仅有本地预览中必应壁纸接口的 CORS 失败（原实现同样会因跨域失败回退渐变背景）与浏览器自动请求 `favicon.ico` 的 404，不影响页面功能。
