/**
 * 必应每日一图背景
 * ----------------------------------------------------------------------------
 * 该文件同时服务两类页面：
 *   1. 静态文章页（posts/<分类>/<文章>.html）通过 <script src="../../js/bing-wallpaper.js">
 *      以经典脚本方式加载，依赖全局函数 applyBingWallpaperToBody / applyBingWallpaperToElement；
 *   2. Vue 应用通过 src/services/wallpaper.js 以副作用方式引入，并调用挂载到 window 上的同名函数。
 * 因此文件路径、全局函数名、缓存键（bingWallpaperCache）与 API 地址均需保持兼容。
 */

class BingWallpaper {
    constructor() {
        this.apiUrl = 'https://www.bing.com/HPImageArchive.aspx?format=js&idx=0&n=1&mkt=zh-CN';
        this.baseUrl = 'https://www.bing.com';
        this.cacheKey = 'bingWallpaperCache';
        this.cacheExpiry = 24 * 60 * 60 * 1000; // 24 小时
    }

    // 获取缓存的壁纸数据（过期或损坏时返回 null）
    getCachedWallpaper() {
        try {
            const cached = localStorage.getItem(this.cacheKey);
            if (!cached) return null;

            const data = JSON.parse(cached);
            if (Date.now() - data.timestamp > this.cacheExpiry) {
                localStorage.removeItem(this.cacheKey);
                return null;
            }
            return data;
        } catch (error) {
            console.error('读取壁纸缓存失败:', error);
            return null;
        }
    }

    // 缓存壁纸数据
    cacheWallpaper(data) {
        try {
            localStorage.setItem(this.cacheKey, JSON.stringify({ ...data, timestamp: Date.now() }));
        } catch (error) {
            console.error('缓存壁纸失败:', error);
        }
    }

    // 获取必应每日一图，失败时返回默认背景（url 为 null）
    async fetchWallpaper() {
        try {
            const cached = this.getCachedWallpaper();
            if (cached) {
                return cached;
            }

            const response = await fetch(this.apiUrl);
            if (!response.ok) {
                throw new Error('获取壁纸失败');
            }

            const data = await response.json();
            if (!data.images || data.images.length === 0) {
                throw new Error('没有可用的壁纸');
            }

            const image = data.images[0];
            const wallpaperData = {
                url: this.baseUrl + image.url,
                title: image.title,
                copyright: image.copyright,
                copyrightlink: image.copyrightlink
            };

            this.cacheWallpaper(wallpaperData);
            return wallpaperData;
        } catch (error) {
            console.error('获取必应壁纸失败:', error);
            return {
                url: null,
                title: '默认背景',
                copyright: '',
                copyrightlink: ''
            };
        }
    }

    // 应用壁纸到指定元素
    async applyWallpaper(selector, options = {}) {
        const {
            overlay = true,
            overlayColor = 'rgba(0, 0, 0, 0.3)',
            blur = false,
            blurAmount = '5px'
        } = options;

        const wallpaper = await this.fetchWallpaper();
        const element = document.querySelector(selector);

        if (!element) {
            console.error('找不到元素:', selector);
            return;
        }

        if (!wallpaper.url) {
            // 使用默认渐变背景
            element.style.background = 'linear-gradient(135deg, #eef2ff 0%, #e0f2fe 50%, #fae8ff 100%)';
            return;
        }

        element.style.backgroundImage = `url('${wallpaper.url}')`;
        element.style.backgroundSize = 'cover';
        element.style.backgroundPosition = 'center';
        element.style.backgroundRepeat = 'no-repeat';
        element.style.backgroundAttachment = 'fixed';

        if (blur) {
            element.style.filter = `blur(${blurAmount})`;
        }

        if (overlay && !document.querySelector('.bing-wallpaper-overlay')) {
            const overlayDiv = document.createElement('div');
            overlayDiv.className = 'bing-wallpaper-overlay';
            overlayDiv.style.cssText = `
                position: fixed;
                top: 0;
                left: 0;
                width: 100%;
                height: 100%;
                background: ${overlayColor};
                z-index: -1;
                pointer-events: none;
            `;
            document.body.appendChild(overlayDiv);
        }

        if (wallpaper.copyright) {
            this.addCopyrightInfo(wallpaper);
        }
    }

    // 添加版权信息（固定右下角）
    addCopyrightInfo(wallpaper) {
        if (document.querySelector('.bing-copyright')) return;

        const copyrightDiv = document.createElement('div');
        copyrightDiv.className = 'bing-copyright';
        copyrightDiv.innerHTML = wallpaper.copyrightlink
            ? `<a href="${wallpaper.copyrightlink}" target="_blank" rel="noopener">${wallpaper.copyright}</a>`
            : wallpaper.copyright;

        copyrightDiv.style.cssText = `
            position: fixed;
            bottom: 10px;
            right: 10px;
            background: rgba(0, 0, 0, 0.6);
            color: white;
            padding: 5px 10px;
            border-radius: 5px;
            font-size: 12px;
            z-index: 1000;
            backdrop-filter: blur(10px);
        `;

        copyrightDiv.querySelector('a')?.setAttribute('style', 'color: white; text-decoration: none;');
        document.body.appendChild(copyrightDiv);
    }

    // 预加载壁纸图片
    async preloadWallpaper() {
        const wallpaper = await this.fetchWallpaper();
        if (wallpaper.url) {
            const img = new Image();
            img.src = wallpaper.url;
        }
    }
}

// 全局实例
const bingWallpaper = new BingWallpaper();

// 便捷函数：应用到 body
async function applyBingWallpaperToBody(options = {}) {
    await bingWallpaper.applyWallpaper('body', options);
}

// 便捷函数：应用到特定元素
async function applyBingWallpaperToElement(selector, options = {}) {
    await bingWallpaper.applyWallpaper(selector, options);
}

// 经典脚本方式加载时函数声明会成为全局；以 ES 模块方式被打包时显式挂到 window 上。
if (typeof window !== 'undefined') {
    window.BingWallpaper = BingWallpaper;
    window.bingWallpaper = bingWallpaper;
    window.applyBingWallpaperToBody = applyBingWallpaperToBody;
    window.applyBingWallpaperToElement = applyBingWallpaperToElement;
}
