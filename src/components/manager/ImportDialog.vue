<script setup>
import { ref } from 'vue'

const props = defineProps({
  posts: {
    type: Array,
    default: () => []
  }
})

const emit = defineEmits(['confirm', 'cancel'])

// 默认全部勾选，与原有导入对话框行为一致
const selected = ref(props.posts.map((_, index) => index))

function toggleAll(event) {
  selected.value = event.target.checked ? props.posts.map((_, index) => index) : []
}

function confirmImport() {
  emit(
    'confirm',
    selected.value.map((index) => props.posts[index])
  )
}
</script>

<template>
  <div class="am-import-overlay">
    <div class="am-import-dialog">
      <h2 class="am-import-title">📥 从仓库导入文章</h2>
      <p class="am-import-desc">找到 {{ posts.length }} 篇文章。选择要导入的文章：</p>

      <label class="am-import-select-all">
        <input type="checkbox" :checked="selected.length === posts.length" @change="toggleAll">
        <span>全选 / 取消全选</span>
      </label>

      <div class="am-import-list">
        <label v-for="(post, index) in posts" :key="post.id ?? post.url ?? index" class="am-import-item">
          <input v-model="selected" type="checkbox" :value="index">
          <div class="am-import-item-info">
            <div class="am-import-item-title">{{ post.title }}</div>
            <div class="am-import-item-meta">
              <span class="am-import-badge">{{ post.category }}</span>
              <span>{{ post.date }}</span>
            </div>
          </div>
        </label>
      </div>

      <div class="am-import-actions">
        <button class="am-btn" @click="confirmImport">✅ 导入选中的文章</button>
        <button class="am-btn am-btn-secondary" @click="emit('cancel')">❌ 取消</button>
      </div>
    </div>
  </div>
</template>
