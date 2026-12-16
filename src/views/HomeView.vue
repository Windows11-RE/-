<script setup>
import { computed, onMounted, ref } from 'vue'
import HeroBanner from '@/components/home/HeroBanner.vue'
import CategoryFilter from '@/components/home/CategoryFilter.vue'
import PostCard from '@/components/home/PostCard.vue'
import { fetchPosts } from '@/services/postIndex'
import { withBase } from '@/utils/paths'

const loading = ref(true)
const posts = ref([])
const activeCategory = ref('all')

// 从仓库 posts/index.json 读取的文章中提取去重后的分类，按中文排序
const categories = computed(() => {
  const names = [...new Set(posts.value.map((post) => post.category).filter(Boolean))]
  return names.sort((a, b) => a.localeCompare(b, 'zh-CN'))
})

const visiblePosts = computed(() => {
  const publicPosts = posts.value.filter((post) => post.visibility !== 'private')
  if (activeCategory.value === 'all') return publicPosts
  return publicPosts.filter((post) => post.category === activeCategory.value)
})

onMounted(async () => {
  posts.value = await fetchPosts()
  loading.value = false
})
</script>

<template>
  <HeroBanner />

  <section id="posts" class="posts-section">
    <div class="section-head">
      <div>
        <span class="section-kicker">Blog · 文章</span>
        <h3 class="section-title">最新文章</h3>
      </div>
      <span v-if="!loading" class="section-count">{{ visiblePosts.length }} 篇公开文章</span>
    </div>

    <CategoryFilter v-model="activeCategory" :categories="categories" />

    <section id="posts-container" class="posts">
      <p v-if="loading" class="empty-message">正在加载文章...</p>
      <p v-else-if="visiblePosts.length === 0" class="empty-message">暂无文章</p>
      <template v-else>
        <PostCard
          v-for="post in visiblePosts"
          :key="post.id ?? post.url"
          :post="post"
          :href="withBase(post.url)"
        />
      </template>
    </section>
  </section>
</template>
