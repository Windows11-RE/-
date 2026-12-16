<script setup>
defineProps({
  articles: {
    type: Array,
    default: () => []
  },
  currentId: {
    type: [Number, String],
    default: null
  },
  batchMode: {
    type: Boolean,
    default: false
  },
  selectedIds: {
    type: Array,
    default: () => []
  }
})

const emit = defineEmits([
  'toggle-batch',
  'select-article',
  'toggle-select',
  'select-all',
  'deselect-all',
  'delete-selected',
  'create',
  'import',
  'generate-all',
  'export-index'
])
</script>

<template>
  <aside class="am-sidebar">
    <div class="am-sidebar-header">
      <h1>📝 文章管理器</h1>
      <label class="am-batch-mode-toggle">
        <input type="checkbox" :checked="batchMode" @change="emit('toggle-batch')">
        <span>批量选择</span>
      </label>
      <button class="am-btn" @click="emit('create')">+ 新建文章</button>
      <button class="am-btn am-btn-secondary am-mt-10" @click="emit('import')">📥 从仓库导入</button>
    </div>

    <div class="am-article-list" :class="{ 'am-batch-mode': batchMode }">
      <div v-if="articles.length === 0" class="am-empty-state">
        <div class="icon">📭</div>
        <p>还没有文章</p>
      </div>
      <template v-else>
        <div
          v-for="article in articles"
          :key="article.id"
          class="am-article-item"
          :class="{
            active: currentId === article.id,
            selected: selectedIds.includes(article.id)
          }"
          @click="emit('select-article', article)"
        >
          <input
            type="checkbox"
            class="am-article-checkbox"
            :checked="selectedIds.includes(article.id)"
            @click.stop="emit('toggle-select', article)"
          >
          <div class="am-article-info">
            <h3>{{ article.title || '无标题' }}</h3>
            <div class="am-meta">
              <span class="am-category">{{ article.category || '未分类' }}</span>
              <span>{{ article.date || '' }}</span>
            </div>
          </div>
        </div>
      </template>
    </div>

    <div class="am-batch-actions" :class="{ active: batchMode }">
      <div class="am-batch-actions-info">
        已选择 <span>{{ selectedIds.length }}</span> 篇文章
      </div>
      <div class="am-batch-actions-buttons">
        <button class="am-btn am-btn-secondary" @click="emit('select-all')">全选</button>
        <button class="am-btn am-btn-secondary" @click="emit('deselect-all')">取消</button>
        <button class="am-btn am-btn-danger" @click="emit('delete-selected')">🗑️ 删除</button>
      </div>
    </div>

    <div class="am-sidebar-footer">
      <button class="am-btn am-btn-success" @click="emit('generate-all')">📦 生成所有 HTML</button>
      <button class="am-btn am-btn-secondary am-mt-10" @click="emit('export-index')">📄 导出 index.json</button>
    </div>
  </aside>
</template>
