<script setup>
import { computed, watch } from 'vue'
import { useRoute } from 'vue-router'
import SiteHeader from '@/components/layout/SiteHeader.vue'
import SiteFooter from '@/components/layout/SiteFooter.vue'
import { applyBingWallpaperToBody } from '@/services/wallpaper'

const route = useRoute()
const isManager = computed(() => route.meta.layout === 'manager')

let wallpaperRequested = false

async function ensureWallpaper() {
  if (wallpaperRequested) return
  wallpaperRequested = true
  try {
    await applyBingWallpaperToBody({
      overlay: true,
      overlayColor: 'rgba(255, 255, 255, 0.1)'
    })
    document.body.classList.add('has-wallpaper')
  } catch (error) {
    console.error('背景图片加载失败:', error)
  }
}

// 文章管理器是独立的全屏工作台（原 article-manager.html 不带壁纸背景），其余页面沿用必应每日一图。
watch(
  isManager,
  (manager) => {
    document.body.classList.toggle('manager-mode', manager)
    if (!manager) {
      ensureWallpaper()
    }
  },
  { immediate: true }
)
</script>

<template>
  <template v-if="isManager">
    <router-view />
  </template>
  <template v-else>
    <SiteHeader />
    <main class="container">
      <router-view />
    </main>
    <SiteFooter />
  </template>
</template>
