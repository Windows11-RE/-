/**
 * 图片预处理：压缩大图并生成安全的文件名。
 * 文章管理器会把处理后的 Blob 直接写入仓库 posts/<分类>/images/，正文只保存相对路径。
 */
const COMPRESS_THRESHOLD = 500 * 1024

function loadImageFromUrl(url) {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('图片解码失败'))
    img.src = url
  })
}

async function canvasToBlob(img, maxWidth, quality) {
  const canvas = document.createElement('canvas')
  let width = img.width
  let height = img.height
  if (width > maxWidth) {
    height = (height * maxWidth) / width
    width = maxWidth
  }
  canvas.width = width
  canvas.height = height
  canvas.getContext('2d').drawImage(img, 0, 0, width, height)
  return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob), 'image/jpeg', quality))
}

function baseName(filename = 'image') {
  const noExt = String(filename).replace(/\.[^.]+$/, '')
  const safe = noExt
    .replace(/[^\w\u4e00-\u9fa5-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
  return safe || 'image'
}

function extensionOf(filename = '', fallback = 'png') {
  const match = String(filename).toLowerCase().match(/\.([a-z0-9]+)$/)
  const ext = match ? match[1] : fallback
  return ['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg', 'bmp', 'avif'].includes(ext) ? ext : fallback
}

/** 生成不重复的图片文件名（时间戳 + 随机后缀 + 安全原名） */
export function makeImageFileName(originalName = 'image') {
  const stamp = Date.now().toString(36)
  const random = Math.random().toString(36).slice(2, 6)
  return `${stamp}-${random}-${baseName(originalName)}.${extensionOf(originalName)}`
}

/**
 * 准备要写入仓库的图片：
 * - GIF / SVG 保留原文件（避免丢失动画或矢量）；
 * - 小于 500KB 原样使用；
 * - 大于 500KB 缩放到最大宽 1200 并转 JPEG(0.8)。
 * 返回的 filename 为处理后的安全文件名。
 */
export async function prepareImageFile(file, { maxWidth = 1200, quality = 0.8 } = {}) {
  if (!file || !file.type.startsWith('image/')) {
    throw new Error('请选择图片文件')
  }

  if (file.type === 'image/gif' || file.type === 'image/svg+xml' || file.size <= COMPRESS_THRESHOLD) {
    return {
      blob: file,
      filename: makeImageFileName(file.name || 'image'),
      compressed: false,
      size: file.size
    }
  }

  const objectUrl = URL.createObjectURL(file)
  try {
    const img = await loadImageFromUrl(objectUrl)
    const blob = await canvasToBlob(img, maxWidth, quality)
    if (!blob) throw new Error('图片压缩失败')
    return {
      blob,
      filename: makeImageFileName((file.name || 'image').replace(/\.[^.]+$/, '') + '.jpg'),
      compressed: true,
      size: blob.size
    }
  } finally {
    URL.revokeObjectURL(objectUrl)
  }
}

export function formatSizeMB(bytesOrText) {
  if (typeof bytesOrText === 'number') {
    return (bytesOrText / 1024 / 1024).toFixed(2)
  }
  return (String(bytesOrText || '').length / 1024 / 1024).toFixed(2)
}
