/**
 * 文章文档格式：在「内存文章对象」与「仓库静态文件」之间互转。
 * 生成的 HTML 仍放在 posts/<分类>/<文件名>.html，继续引用 ../../css/style.css 与
 * ../../js/bing-wallpaper.js，并保留 .post-content 结构供读取端解析。
 */

import { renderMarkdown } from './markdown.js'

const SITE_NAME = 'Firefly_Win11RE的个人网站'
const COPYRIGHT = '&copy; 2025-2026 Firefly_Win11RE. 保留所有权利.'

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

export function getCategoryDir(article) {
  const category = (article.category || '').trim() || '未分类'
  return `posts/${category}`
}

export function getArticleRepoPath(article) {
  return `${getCategoryDir(article)}/${generateFilename(article.title || '无标题')}`
}

/**
 * 封面图在仓库根目录时（posts/...），文章页位于 posts/<分类>/ 下，需要回退两级引用。
 * 网络图片 / data URL 保持原样。
 */
function resolveCoverForArticle(coverImage) {
  if (!coverImage) return ''
  if (/^(?:[a-z][a-z0-9+.-]*:)?\/\//i.test(coverImage) || coverImage.startsWith('data:')) {
    return coverImage
  }
  if (coverImage.startsWith('posts/')) {
    return '../../' + coverImage
  }
  return coverImage
}

export function buildArticleHTML(article) {
  const category = (article.category || '').trim() || '未分类'
  const title = article.title || '无标题'
  const author = article.author || ''
  const date = article.date || ''
  const coverImageHTML = article.coverImage
    ? `<img src="${escapeHtml(resolveCoverForArticle(article.coverImage))}" alt="${escapeHtml(title)}" class="post-cover">`
    : ''
  const isMarkdown = article.format === 'markdown'
  const bodyHtml = isMarkdown ? renderMarkdown(article.markdown || '') : (article.content || '')
  const needsKatexCss = isMarkdown || bodyHtml.includes('class="katex')
  const markdownSource = isMarkdown
    ? `\n            <textarea class="post-markdown-source" hidden aria-hidden="true">${escapeHtml(article.markdown || '')}</textarea>`
    : ''

  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${escapeHtml(title)} - ${SITE_NAME}</title>
    <link rel="stylesheet" href="../../css/style.css">${needsKatexCss ? '\n    <link rel="stylesheet" href="../../css/katex/katex.min.css">' : ''}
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
                ${bodyHtml}
            </div>${markdownSource}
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

/**
 * 从已有文章 HTML 读取内容：
 * - 普通文章：返回 .post-content 内部 HTML（format: 'html'）；
 * - Markdown 文章：读取隐藏的 .post-markdown-source 源码（format: 'markdown'），并重新渲染正文。
 */
export function parseArticleDocument(html) {
  try {
    const doc = new DOMParser().parseFromString(html, 'text/html')
    const contentEl = doc.querySelector('.post-content')
    const sourceEl = doc.querySelector('.post-markdown-source')
    if (sourceEl) {
      const markdown = sourceEl.textContent || ''
      return { format: 'markdown', markdown, content: renderMarkdown(markdown) }
    }
    return {
      format: 'html',
      markdown: '',
      content: contentEl ? contentEl.innerHTML : ''
    }
  } catch (error) {
    console.error('解析文章 HTML 失败:', error)
    return { format: 'html', markdown: '', content: '' }
  }
}

/** 单篇文章对应的 index.json 条目（结构与原实现一致） */
export function buildIndexEntry(article) {
  const category = (article.category || '').trim() || '未分类'
  return {
    id: article.id,
    title: article.title || '',
    date: article.date || '',
    author: article.author || '',
    category,
    excerpt: article.excerpt || '',
    coverImage: article.coverImage || '',
    url: article.repoPath || getArticleRepoPath({ ...article, category }),
    visibility: article.visibility || 'public'
  }
}

export function buildIndexText(articles) {
  return JSON.stringify({ posts: articles.map(buildIndexEntry) }, null, 2) + '\n'
}
