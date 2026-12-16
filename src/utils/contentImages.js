/**
 * 正文图片路径解析：
 * - 仓库内图片在正文中保存为相对文章 HTML 的路径（如 images/123-cover.png）；
 * - 管理器编辑/预览时通过 assetUrls（正文 src → 可显示 URL）映射为 blob URL 或 raw 地址；
 * - 输出 HTML 时再映射回仓库相对路径，保证静态文章页部署后可直接加载。
 */

export function isExternalImageSrc(src = '') {
  return /^(?:[a-z][a-z0-9+.-]*:)?\/\//i.test(src) || /^(?:data|blob):/i.test(src)
}

function splitPath(path = '') {
  return String(path)
    .replace(/^\/+/, '')
    .split('/')
    .filter((segment) => segment && segment !== '.')
}

/** 相对于仓库根目录解析 baseFile 中的相对路径，处理 ../ */
export function resolveRepoPath(baseFile, relative) {
  const cleanRelative = String(relative || '').replace(/^\/+/, '')
  if (cleanRelative.startsWith('posts/')) return cleanRelative

  const baseParts = splitPath(baseFile)
  baseParts.pop() // 去掉文件名，保留所在目录

  for (const segment of cleanRelative.split('/')) {
    if (!segment || segment === '.') continue
    if (segment === '..') baseParts.pop()
    else baseParts.push(segment)
  }
  return baseParts.join('/')
}

/** 计算 targetPath 相对于 fromFile 的路径（用于把仓库路径写回正文） */
export function toRelativePath(fromFile, targetPath) {
  const fromDir = splitPath(fromFile).slice(0, -1)
  const target = splitPath(targetPath)
  let common = 0
  while (common < fromDir.length && common < target.length && fromDir[common] === target[common]) {
    common++
  }
  const ups = Array.from({ length: fromDir.length - common }, () => '..')
  return [...ups, ...target.slice(common)].join('/')
}

/** 把正文中仓库相对图片替换为可显示的 URL（用于预览与编辑器初始化） */
export function toDisplayHtml(html = '', assetUrls = {}) {
  if (!html || !html.includes('<img')) return html || ''
  const tpl = document.createElement('template')
  tpl.innerHTML = html
  tpl.content.querySelectorAll('img').forEach((img) => {
    const src = img.getAttribute('src')
    if (src && assetUrls[src]) {
      img.setAttribute('src', assetUrls[src])
    }
  })
  return tpl.innerHTML
}

/**
 * 把编辑器 DOM 中显示的图片 URL 还原为仓库相对路径。
 * 只处理 assetUrls 中映射过的图片，外链 / data URL 保持不变。
 */
export function fromDisplayHtml(html = '', assetUrls = {}) {
  if (!html || !html.includes('<img')) return html || ''
  const reverse = new Map()
  for (const [storedSrc, displayUrl] of Object.entries(assetUrls)) {
    if (displayUrl && storedSrc) reverse.set(displayUrl, storedSrc)
  }
  if (reverse.size === 0) return html

  const tpl = document.createElement('template')
  tpl.innerHTML = html
  tpl.content.querySelectorAll('img').forEach((img) => {
    const src = img.getAttribute('src')
    if (src && reverse.has(src)) {
      img.setAttribute('src', reverse.get(src))
    }
  })
  return tpl.innerHTML
}

/** 收集正文中需要解析的仓库相对图片 src */
export function collectRelativeImageSrcs(html = '') {
  if (!html || !html.includes('<img')) return []
  const tpl = document.createElement('template')
  tpl.innerHTML = html
  const sources = new Set()
  tpl.content.querySelectorAll('img').forEach((img) => {
    const src = img.getAttribute('src')
    if (src && !isExternalImageSrc(src)) {
      sources.add(src)
    }
  })
  return [...sources]
}
