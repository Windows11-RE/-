import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const rootDir = path.dirname(fileURLToPath(import.meta.url))

/**
 * 仓库根目录下这三类目录属于「站点运行时直接读取的仓库内容」：
 * - posts/：文章索引 index.json 与按分类存放的静态文章 HTML（首页与文章管理器在运行时 fetch 读取）
 * - css/：静态文章页通过 ../../css/style.css 引用的样式
 * - js/：静态文章页通过 ../../js/bing-wallpaper.js 引用的脚本
 * 构建时原样复制到 dist 对应路径，保证原有相对路径解析与读取行为不变。
 */
const REPO_STATIC_DIRS = ['posts', 'css', 'js']

const base = process.env.VITE_BASE || '/'

function copyRepoStaticPlugin() {
  return {
    name: 'copy-repo-static',
    apply: 'build',
    closeBundle() {
      const outDir = path.resolve(rootDir, 'dist')

      for (const dir of REPO_STATIC_DIRS) {
        const from = path.resolve(rootDir, dir)
        if (!fs.existsSync(from)) continue
        fs.cpSync(from, path.join(outDir, dir), { recursive: true })
      }

      // 静态文章页的 KaTeX 样式与字体（Markdown + LaTeX 文章通过 ../../css/katex/katex.min.css 引用）
      const katexDist = path.resolve(rootDir, 'node_modules/katex/dist')
      if (fs.existsSync(katexDist)) {
        const katexOut = path.join(outDir, 'css', 'katex')
        fs.mkdirSync(katexOut, { recursive: true })
        const katexCss = path.join(katexDist, 'katex.min.css')
        if (fs.existsSync(katexCss)) {
          fs.copyFileSync(katexCss, path.join(katexOut, 'katex.min.css'))
        }
        const katexFonts = path.join(katexDist, 'fonts')
        if (fs.existsSync(katexFonts)) {
          fs.cpSync(katexFonts, path.join(katexOut, 'fonts'), { recursive: true })
        }
      }

      // GitHub Pages 没有服务端重写规则：用 404.html 兜底单页应用路由，
      // 使 /about、/about.html、/article-manager.html 等地址刷新或直达时仍能进入 Vue 应用。
      const indexFile = path.join(outDir, 'index.html')
      if (fs.existsSync(indexFile)) {
        fs.copyFileSync(indexFile, path.join(outDir, '404.html'))
      }
    }
  }
}

/**
 * 开发模式下 Vite 会把通过 URL 直接请求的 .css 当作模块转换成 JS。
 * 静态文章页用 <link href="../../css/style.css"> 直接引用该文件，
 * 因此这里在 Vite 内部中间件之前按原样返回样式表，保证 npm run dev 下文章页样式也正常。
 */
function serveRepoStaticInDevPlugin() {
  const basePrefix = base.replace(/\/$/, '')
  const cssUrl = `${basePrefix}/css/style.css`
  const katexUrlPrefix = `${basePrefix}/css/katex/`
  const katexDistDir = path.resolve(rootDir, 'node_modules/katex/dist')
  const mimeTypes = {
    '.css': 'text/css; charset=utf-8',
    '.woff2': 'font/woff2',
    '.woff': 'font/woff',
    '.ttf': 'font/ttf'
  }
  return {
    name: 'serve-repo-static-in-dev',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const [urlPath] = (req.url || '').split('?')
        if (urlPath === cssUrl) {
          res.setHeader('Content-Type', 'text/css; charset=utf-8')
          res.setHeader('Cache-Control', 'no-cache')
          res.end(fs.readFileSync(path.resolve(rootDir, 'css/style.css')))
          return
        }
        if (urlPath && urlPath.startsWith(katexUrlPrefix)) {
          const relative = decodeURIComponent(urlPath.slice(katexUrlPrefix.length))
          const filePath = path.resolve(katexDistDir, relative)
          if (
            !filePath.startsWith(katexDistDir + path.sep) ||
            !fs.existsSync(filePath) ||
            !fs.statSync(filePath).isFile()
          ) {
            res.statusCode = 404
            res.end('Not found')
            return
          }
          res.setHeader('Content-Type', mimeTypes[path.extname(filePath).toLowerCase()] || 'application/octet-stream')
          res.setHeader('Cache-Control', 'no-cache')
          res.end(fs.readFileSync(filePath))
          return
        }
        next()
      })
    }
  }
}

export default defineConfig({
  // 仓库是 windows11-re.github.io（用户主页站点，部署在域名根路径）。
  // 若以后部署到子路径，可在构建时设置环境变量 VITE_BASE=/仓库名/。
  base,
  plugins: [vue(), copyRepoStaticPlugin(), serveRepoStaticInDevPlugin()],
  resolve: {
    alias: {
      '@': path.resolve(rootDir, 'src')
    }
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true
  }
})
