import { createRouter, createWebHistory } from 'vue-router'
import HomeView from '@/views/HomeView.vue'

const SITE_NAME = 'Firefly_Win11RE的个人网站'

/**
 * 路由使用 history 模式，部署在 GitHub Pages 时由构建产物中的 404.html 兜底。
 * 保留旧的 .html 地址作为 alias，使已有的 /about.html、/article-manager.html 链接继续可用；
 * 文章详情页仍然是仓库 posts/ 目录下的真实静态 HTML 文件，不经过此路由。
 */
const routes = [
  {
    path: '/',
    // 兼容直接访问 /index.html（旧静态文章页的「返回首页」链接会指向这里）：
    // GitHub Pages 会返回 SPA 的 index.html，若不设置别名，history 路由会把 /index.html 识别为 404。
    alias: ['/index.html'],
    name: 'home',
    component: HomeView,
    meta: { title: SITE_NAME }
  },
  {
    path: '/about',
    alias: ['/about.html'],
    name: 'about',
    component: () => import('@/views/AboutView.vue'),
    meta: { title: `关于 - ${SITE_NAME}` }
  },
  {
    path: '/article-manager',
    alias: ['/article-manager.html'],
    name: 'article-manager',
    component: () => import('@/views/ArticleManagerView.vue'),
    meta: { title: '文章管理器', layout: 'manager' }
  },
  {
    path: '/:pathMatch(.*)*',
    name: 'not-found',
    component: () => import('@/views/NotFoundView.vue'),
    meta: { title: `页面不存在 - ${SITE_NAME}` }
  }
]

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
  scrollBehavior() {
    return { top: 0 }
  }
})

router.afterEach((to) => {
  if (to.meta.title) {
    document.title = to.meta.title
  }
})

export default router
