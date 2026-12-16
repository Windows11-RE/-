import { createRouter, createWebHistory } from 'vue-router'
import HomeView from '@/views/HomeView.vue'

const SITE_NAME = 'SYSTEM_Win11_RE的个人网站'

/**
 * 路由使用 history 模式，部署在 GitHub Pages 时由构建产物中的 404.html 兜底。
 * 保留旧的 .html 地址作为 alias，使已有的 /about.html、/article-manager.html 链接继续可用；
 * 文章详情页仍然是仓库 posts/ 目录下的真实静态 HTML 文件，不经过此路由。
 */
const routes = [
  {
    path: '/',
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
