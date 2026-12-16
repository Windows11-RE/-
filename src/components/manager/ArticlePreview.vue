<script setup>
defineProps({
  article: {
    type: Object,
    default: null
  }
})
</script>

<template>
  <div class="am-preview-content">
    <div v-if="!article" class="am-empty-state">
      <div class="icon">👀</div>
      <p>开始编辑以查看预览</p>
    </div>
    <div v-else class="am-preview-article">
      <h1>{{ article.title || '无标题' }}</h1>
      <div class="am-meta">
        📅 {{ article.date }} | ✍️ {{ article.author }} | 📁 {{ article.category }}
      </div>
      <img v-if="article.coverImage" :src="article.coverImage" alt="封面" class="am-preview-cover">
      <div class="am-preview-body">
        <div v-if="article.content" v-html="article.content"></div>
        <p v-else class="am-preview-placeholder">开始编写内容...</p>
      </div>
    </div>
  </div>
</template>
