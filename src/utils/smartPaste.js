/**
 * 从粘贴文本中识别图片链接（用于文章编辑器的「智能粘贴」）。
 * 支持 Markdown、HTML <img>、BBCode 以及纯图片 URL，识别顺序与原实现一致。
 */
export function extractImageLinks(text) {
  if (!text) return []

  const patterns = {
    markdown: /!\[([^\]]*)\]\(([^)]+)\)/g,
    html: /<img[^>]+src=["']([^"']+)["'][^>]*>/gi,
    bbcode: /\[img\]([^\[]+)\[\/img\]/gi,
    url: /https?:\/\/[^\s]+\.(?:jpg|jpeg|png|gif|webp|svg|bmp)(?:\?[^\s]*)?/gi
  }

  const images = []
  let match

  while ((match = patterns.markdown.exec(text)) !== null) {
    images.push({ url: match[2], alt: match[1] || '图片' })
  }

  while ((match = patterns.html.exec(text)) !== null) {
    const altMatch = match[0].match(/alt=["']([^"']+)["']/i)
    images.push({ url: match[1], alt: altMatch ? altMatch[1] : '图片' })
  }

  while ((match = patterns.bbcode.exec(text)) !== null) {
    images.push({ url: match[1], alt: '图片' })
  }

  // 纯 URL 只在其他格式都没有匹配时作为兜底
  if (images.length === 0) {
    while ((match = patterns.url.exec(text)) !== null) {
      images.push({ url: match[0], alt: '图片' })
    }
  }

  return images
}
