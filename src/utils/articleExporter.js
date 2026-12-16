/**
 * 文章导出：把编辑器中的文章还原为可独立部署的静态 HTML / index.json。
 * 生成的 HTML 仍放在 posts/<分类>/<文件名>.html，继续引用 ../../css/style.css 与
 * ../../js/bing-wallpaper.js，并保留 .post-content 结构供「从仓库导入」反向解析。
 */

const SITE_NAME = 'SYSTEM_Win11_RE的个人网站'
const COPYRIGHT = '&copy; 2025-2026 SYSTEM_Win11_RE. 保留所有权利.'

export function escapeHtml(value = '') {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

export function generateFilename(title = '') {
  return (
    title
      .toLowerCase()
      .replace(/[^\w\u4e00-\u9fa5]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .substring(0, 50) + '.html'
  )
}

export function buildArticleHTML(article) {
  const category = article.category || '未分类'
  const title = article.title || '无标题'
  const author = article.author || ''
  const date = article.date || ''
  const coverImageHTML = article.coverImage
    ? `<img src="${escapeHtml(article.coverImage)}" alt="${escapeHtml(title)}" class="post-cover">`
    : ''

  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${escapeHtml(title)} - ${SITE_NAME}</title>
    <link rel="stylesheet" href="../../css/style.css">
    <meta name="description" content="${escapeHtml(article.excerpt || '')}">
    <meta name="keywords" content="${escapeHtml(category)}, ${escapeHtml(title)}">
</head>
<body>
    <header>
        <nav class="container">
            <h1 class="logo">${SITE_NAME}</h1>
            <ul class="nav-links">
                <li><a href="../../index.html">首页</a></li>
                <li><a href="../../about.html">关于</a></li>
            </ul>
        </nav>
    </header>

    <main class="container">
        <article class="post-detail">
            <header class="post-header">
                <h1>${escapeHtml(title)}</h1>
                <div class="post-meta">
                    <span>📅 ${escapeHtml(date)}</span>
                    <span>✍️ ${escapeHtml(author)}</span>
                    <span>📁 ${escapeHtml(category)}</span>
                </div>
            </header>
            ${coverImageHTML}
            <div class="post-content">
                ${article.content || ''}
            </div>
        </article>

        <div class="post-navigation">
            <a href="../../index.html" class="back-link">← 返回首页</a>
        </div>
    </main>

    <footer>
        <div class="container">
            <p>${COPYRIGHT}</p>
        </div>
    </footer>

    <script src="../../js/bing-wallpaper.js"><\/script>
    <script>
        document.addEventListener('DOMContentLoaded', async () => {
            await applyBingWallpaperToBody({
                overlay: true,
                overlayColor: 'rgba(255, 255, 255, 0.1)'
            });
            document.body.classList.add('has-wallpaper');
        });
    <\/script>
</body>
</html>
`
}

export function buildIndexData(articles) {
  return {
    posts: articles.map((article) => {
      const category = article.category || '未分类'
      const filename = generateFilename(article.title)
      return {
        id: article.id,
        title: article.title,
        date: article.date,
        author: article.author,
        category,
        excerpt: article.excerpt,
        coverImage: article.coverImage || '',
        url: 'posts/' + category + '/' + filename,
        visibility: article.visibility || 'public'
      }
    })
  }
}

export function downloadText(filename, content, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}

export function downloadArticleHTML(article) {
  const category = article.category || '未分类'
  const filename = generateFilename(article.title)
  downloadText(category + '-' + filename, buildArticleHTML(article), 'text/html;charset=utf-8')
  return { filename, category }
}

export function downloadIndexJSON(articles) {
  downloadText('index.json', JSON.stringify(buildIndexData(articles), null, 2), 'application/json')
}
