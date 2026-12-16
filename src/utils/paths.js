/**
 * 将仓库相对路径（如 posts/index.json、posts/welcome/welcome.html）解析为站点可访问地址。
 * 保留原有的相对路径配置方式，同时兼容部署在域名根路径或子路径（VITE_BASE）。
 */
export function withBase(path = '') {
  if (!path) return import.meta.env.BASE_URL
  if (/^(?:[a-z]+:)?\/\//i.test(path) || path.startsWith('data:') || path.startsWith('mailto:')) {
    return path
  }
  return `${import.meta.env.BASE_URL}${String(path).replace(/^\//, '')}`
}
