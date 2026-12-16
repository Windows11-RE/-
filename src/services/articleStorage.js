/**
 * 文章管理器本地草稿存储
 * 继续使用原有 localStorage 键名 articles，升级页面后浏览器里已有的文章不会丢失。
 */
export const ARTICLES_STORAGE_KEY = 'articles'
const STORAGE_LIMIT_MB = 5

export function loadArticles() {
  try {
    const saved = localStorage.getItem(ARTICLES_STORAGE_KEY)
    const parsed = saved ? JSON.parse(saved) : []
    return Array.isArray(parsed) ? parsed : []
  } catch (error) {
    console.error('读取本地文章失败:', error)
    return []
  }
}

export function createArticleDefaults() {
  return {
    id: Date.now(),
    title: '',
    category: '',
    author: '博主',
    date: new Date().toLocaleDateString('zh-CN').replace(/\//g, '-'),
    excerpt: '',
    coverImage: '',
    content: '',
    visibility: 'public'
  }
}

function getUsedBytes() {
  let totalSize = 0
  for (const key in localStorage) {
    if (Object.prototype.hasOwnProperty.call(localStorage, key)) {
      totalSize += localStorage[key].length + key.length
    }
  }
  return totalSize
}

/**
 * 保存文章到 localStorage；写入失败时返回原有文案的提示信息，由页面负责 alert。
 */
export function saveArticlesToStorage(articles) {
  const dataToSave = JSON.stringify(articles)
  try {
    localStorage.setItem(ARTICLES_STORAGE_KEY, dataToSave)
    return { ok: true }
  } catch (error) {
    console.error('保存失败：', error)
    if (error && error.name === 'QuotaExceededError') {
      const usedMB = (getUsedBytes() / 1024 / 1024).toFixed(2)
      const dataSize = (dataToSave.length / 1024 / 1024).toFixed(2)
      return {
        ok: false,
        message: `存储空间不足！\n\n当前已使用：${usedMB} MB\n本次保存需要：${dataSize} MB\n\n建议：\n1. 压缩或删除文章中的大图片\n2. 使用图床服务（如 sm.ms）\n3. 删除一些旧文章`
      }
    }
    return { ok: false, message: '保存失败：' + (error?.message || '未知错误') }
  }
}

/**
 * 估算 localStorage 使用情况，供编辑器在占用超过 70% 时给出提醒。
 */
export function getStorageUsage() {
  const totalSize = getUsedBytes()
  const articlesRaw = localStorage.getItem(ARTICLES_STORAGE_KEY) || ''
  const articlesSize = articlesRaw.length + ARTICLES_STORAGE_KEY.length
  const totalMB = (totalSize / 1024 / 1024).toFixed(2)
  const articlesMB = (articlesSize / 1024 / 1024).toFixed(2)
  const usagePercent = ((totalSize / (STORAGE_LIMIT_MB * 1024 * 1024)) * 100).toFixed(1)
  return { totalMB, articlesMB, usagePercent, limitMB: STORAGE_LIMIT_MB }
}
