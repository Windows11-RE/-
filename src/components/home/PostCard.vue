<script setup>
defineProps({
  post: {
    type: Object,
    required: true
  },
  href: {
    type: String,
    required: true
  }
})
</script>

<template>
  <a class="post-card" :href="href">
    <img v-if="post.coverImage" :src="post.coverImage" :alt="post.title" class="post-card-cover">
    <div class="post-card-content">
      <span class="category-badge">{{ post.category || '未分类' }}</span>
      <h3>{{ post.title }}</h3>
      <div class="post-meta">📅 {{ post.date }}</div>
      <p class="post-excerpt">{{ post.excerpt }}</p>
      <span class="post-card-more">阅读全文 →</span>
    </div>
  </a>
</template>
