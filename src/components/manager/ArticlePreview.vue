<script setup>
defineProps({
  article: {
    type: Object,
    default: null
  },
  /** 已把仓库相对图片替换为可显示 URL 的正文 HTML */
  bodyHtml: {
    type: String,
    default: ''
  },
  /** 已解析的封面图地址 */
  coverSrc: {
    type: String,
    default: ''
  }
})
</script>

<template>
  <div class="am-preview-content">
    <div v-if="!article" class="am-empty-state">
      <div class="icon">👀</div>
      <p>开始编辑或选择左侧文章查看预览</p>
    </div>
    <div v-else class="am-preview-article">
      <h1>{{ article.title || '无标题' }}</h1>
      <div class="am-meta">
        📅 {{ article.date }} | ✍️ {{ article.author }} | 📁 {{ article.category || '未分类' }}
      </div>
      <img v-if="coverSrc" :src="coverSrc" alt="封面" class="am-preview-cover">
      <div class="am-preview-body">
        <div v-if="bodyHtml" v-html="bodyHtml"></div>
        <p v-else class="am-preview-placeholder">开始编写内容...</p>
      </div>
    </div>
  </div>
</template>
