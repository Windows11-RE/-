/**
 * 必应每日一图服务
 * 直接复用仓库根目录的 js/bing-wallpaper.js（静态文章页也加载同一文件），
 * 避免两处各自维护一份壁纸获取/缓存逻辑。
 */
import '../../js/bing-wallpaper.js'

export async function applyBingWallpaperToBody(options = {}) {
  return window.applyBingWallpaperToBody(options)
}

export async function applyBingWallpaperToElement(selector, options = {}) {
  return window.applyBingWallpaperToElement(selector, options)
}
