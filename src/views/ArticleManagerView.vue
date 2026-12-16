<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import ArticleSidebar from '@/components/manager/ArticleSidebar.vue'
import ArticleForm from '@/components/manager/ArticleForm.vue'
import ArticlePreview from '@/components/manager/ArticlePreview.vue'
import ImportDialog from '@/components/manager/ImportDialog.vue'
import {
  createArticleDefaults,
  getStorageUsage,
  loadArticles,
  saveArticlesToStorage
} from '@/services/articleStorage'
import {
  downloadArticleHTML,
  downloadIndexJSON
} from '@/utils/articleExporter'
import { withBase } from '@/utils/paths'
import '@/styles/manager.css'

const articles = ref(loadArticles())
const currentId = ref(null)
const batchMode = ref(false)
const selectedIds = ref([])
const previewVisible = ref(true)
const status = ref({ text: '就绪', type: '' })
const importDialogVisible = ref(false)
const importCandidates = ref([])
const storageWarning = ref(null)

let autoSaveTimer = null
let statusResetTimer = null
let storageWarningTimer = null

const currentArticle = computed(
  () => articles.value.find((article) => article.id === currentId.value) || null
)
const articleCount = computed(() => articles.value.length)
const editorTitle = computed(() => {
  if (!currentArticle.value) return '选择或创建一篇文章'
  return currentArticle.value.title || '编辑文章'
})
const statusClass = computed(() => {
  const type = status.value.type
  return type === 'saved' || type === 'unsaved' ? `am-status-${type}` : ''
})

function updateStatus(text, type = '') {
  status.value = { text, type }
}

function persistArticles() {
  const result = saveArticlesToStorage(articles.value)
  if (!result.ok) {
    alert(result.message)
    return false
  }
  return true
}

function handleEditorStatus(payload) {
  if (!payload) return
  updateStatus(payload.text, payload.type)
}

/**
 * 自动保存：与原实现一致，编辑停止 2 秒后写入 localStorage（键名 articles）。
 */
function handleArticleChange() {
  clearTimeout(autoSaveTimer)
  updateStatus('✏️ 编辑中...', 'unsaved')
  autoSaveTimer = setTimeout(() => {
    saveCurrentArticle(true)
  }, 2000)
}

function saveCurrentArticle(isAutoSave = false) {
  if (!currentArticle.value) {
    if (!isAutoSave) {
      alert('请先选择或创建一篇文章')
    }
    return false
  }

  if (!persistArticles()) {
    updateStatus('❌ 保存失败', 'unsaved')
    return false
  }

  if (!isAutoSave) {
    updateStatus('✅ 已保存', 'saved')
    clearTimeout(statusResetTimer)
    statusResetTimer = setTimeout(() => {
      if (status.value.text === '✅ 已保存') {
        updateStatus('就绪')
      }
    }, 2000)
  } else {
    updateStatus('💾 自动保存', 'saved')
  }
  return true
}

function createNewArticle() {
  const article = createArticleDefaults()
  articles.value.unshift(article)
  if (!persistArticles()) {
    articles.value.shift()
    return
  }
  currentId.value = article.id
}

function selectArticle(article) {
  if (batchMode.value) {
    toggleArticleSelection(article.id)
    return
  }
  currentId.value = article.id
}

function toggleArticleSelection(id) {
  const index = selectedIds.value.indexOf(id)
  if (index >= 0) {
    selectedIds.value.splice(index, 1)
  } else {
    selectedIds.value.push(id)
  }
}

function toggleBatchMode() {
  batchMode.value = !batchMode.value
  if (!batchMode.value) {
    selectedIds.value = []
  }
}

function selectAllArticles() {
  selectedIds.value = articles.value.map((article) => article.id)
}

function deselectAllArticles() {
  selectedIds.value = []
}

function deleteSelectedArticles() {
  if (selectedIds.value.length === 0) {
    alert('请先选择要删除的文章')
    return
  }

  if (!confirm(`确定要删除选中的 ${selectedIds.value.length} 篇文章吗？\n\n此操作不可恢复！`)) {
    return
  }

  const deleteCount = selectedIds.value.length
  const ids = new Set(selectedIds.value)
  articles.value = articles.value.filter((article) => !ids.has(article.id))

  if (currentId.value && ids.has(currentId.value)) {
    currentId.value = null
  }

  selectedIds.value = []
  persistArticles()
  updateStatus(`已删除 ${deleteCount} 篇文章`, 'saved')
}

function generateCurrentHTML() {
  if (!currentArticle.value) {
    alert('请先选择一篇文章')
    return
  }

  saveCurrentArticle()
  const { filename } = downloadArticleHTML(currentArticle.value)
  updateStatus('HTML 已生成：' + filename, 'saved')
}

function generateAllHTML() {
  if (articles.value.length === 0) {
    alert('没有文章可生成')
    return
  }

  if (!confirm(`确定要生成 ${articles.value.length} 篇文章的 HTML 文件吗？`)) {
    return
  }

  updateStatus('正在生成...', 'unsaved')
  const total = articles.value.length
  articles.value.forEach((article, index) => {
    setTimeout(() => {
      downloadArticleHTML(article)
      if (index === total - 1) {
        updateStatus('所有文章已生成', 'saved')
      }
    }, index * 500)
  })
}

function exportIndexJSON() {
  if (articles.value.length === 0) {
    alert('没有文章可导出')
    return
  }

  downloadIndexJSON(articles.value)
  updateStatus('index.json 已导出', 'saved')
}

function togglePreview() {
  previewVisible.value = !previewVisible.value
}

/**
 * 从仓库读取 posts/index.json 与对应文章 HTML 文件，解析 .post-content 后导入本地草稿。
 * 读取路径保持仓库相对路径（通过 withBase 兼容子路径部署）。
 */
async function importFromRepository() {
  try {
    updateStatus('正在从仓库读取文章...', 'unsaved')

    const response = await fetch(withBase('posts/index.json'))
    if (!response.ok) {
      throw new Error('无法读取 posts/index.json')
    }

    const data = await response.json()
    const posts = (Array.isArray(data.posts) ? data.posts : []).filter(
      (post) => post && post.title && post.url
    )

    if (posts.length === 0) {
      alert('仓库中没有找到文章')
      updateStatus('就绪')
      return
    }

    importCandidates.value = posts
    importDialogVisible.value = true
  } catch (error) {
    console.error('导入失败:', error)
    alert(
      '从仓库导入失败：' + error.message +
        '\n\n请确保：\n1. posts/index.json 文件存在\n2. 文件格式正确\n3. 在 Web 服务器环境下运行'
    )
    updateStatus('导入失败', 'unsaved')
  }
}

async function confirmImport(selectedPosts) {
  if (!selectedPosts.length) {
    alert('请至少选择一篇文章')
    return
  }

  updateStatus('正在导入文章...', 'unsaved')

  let successCount = 0
  let failCount = 0

  for (const post of selectedPosts) {
    try {
      const response = await fetch(withBase(post.url))
      if (!response.ok) {
        throw new Error('无法读取文章文件')
      }

      const html = await response.text()
      const doc = new DOMParser().parseFromString(html, 'text/html')
      const contentEl = doc.querySelector('.post-content')
      const content = contentEl ? contentEl.innerHTML : ''

      const record = {
        id: post.id,
        title: post.title,
        category: post.category,
        author: post.author,
        date: post.date,
        excerpt: post.excerpt,
        coverImage: post.coverImage,
        content,
        visibility: post.visibility || 'public'
      }

      const existingIndex = articles.value.findIndex((article) => article.id === post.id)
      if (existingIndex >= 0) {
        articles.value[existingIndex] = record
      } else {
        articles.value.push(record)
      }
      successCount++
    } catch (error) {
      console.error('导入文章失败:', post.title, error)
      failCount++
    }
  }

  const saved = persistArticles()
  importDialogVisible.value = false
  alert(`导入完成！\n\n成功：${successCount} 篇\n失败：${failCount} 篇`)
  if (saved) {
    updateStatus(`已导入 ${successCount} 篇文章`, 'saved')
  }
}

function closeImportDialog() {
  importDialogVisible.value = false
  updateStatus('就绪')
}

function testSave() {
  console.log('=== 保存功能测试 ===')
  console.log('当前文章:', currentArticle.value)
  console.log('文章数组:', articles.value)

  if (!currentArticle.value) {
    alert('❌ 没有选中的文章')
    return
  }

  try {
    const ok = saveCurrentArticle(false)
    if (!ok) {
      alert('❌ 保存测试失败')
      return
    }
    console.log('localStorage 中的数据:', localStorage.getItem('articles'))
    alert('✅ 保存测试完成！\n\n请查看浏览器控制台了解详细信息。')
  } catch (error) {
    console.error('保存测试失败:', error)
    alert('❌ 保存测试失败：' + error.message)
  }
}

onMounted(() => {
  const usage = getStorageUsage()
  if (Number(usage.usagePercent) > 70) {
    storageWarning.value = usage
    storageWarningTimer = setTimeout(() => {
      storageWarning.value = null
    }, 5000)
  }
})

onBeforeUnmount(() => {
  clearTimeout(autoSaveTimer)
  clearTimeout(statusResetTimer)
  clearTimeout(storageWarningTimer)
})
</script>

<template>
  <div class="article-manager">
    <div class="am-layout">
      <ArticleSidebar
        :articles="articles"
        :current-id="currentId"
        :batch-mode="batchMode"
        :selected-ids="selectedIds"
        @toggle-batch="toggleBatchMode"
        @select-article="selectArticle"
        @toggle-select="toggleArticleSelection"
        @select-all="selectAllArticles"
        @deselect-all="deselectAllArticles"
        @delete-selected="deleteSelectedArticles"
        @create="createNewArticle"
        @import="importFromRepository"
        @generate-all="generateAllHTML"
        @export-index="exportIndexJSON"
      />

      <section class="am-editor-area">
        <div class="am-editor-header">
          <div class="am-editor-title">{{ editorTitle }}</div>
          <div class="am-editor-actions">
            <button class="am-btn am-btn-secondary" @click="togglePreview">👁️ 预览</button>
            <button class="am-btn" @click="saveCurrentArticle(false)">💾 保存</button>
            <button class="am-btn am-btn-success" @click="generateCurrentHTML">📄 生成 HTML</button>
          </div>
        </div>

        <div class="am-editor-content">
          <ArticleForm
            v-if="currentArticle"
            :key="currentArticle.id"
            :article="currentArticle"
            @change="handleArticleChange"
            @status="handleEditorStatus"
          />
          <div v-else class="am-empty-state">
            <div class="icon">📝</div>
            <p>选择一篇文章开始编辑，或创建新文章</p>
          </div>
        </div>

        <div class="am-status-bar">
          <span :class="statusClass">{{ status.text }}</span>
          <span>共 {{ articleCount }} 篇文章</span>
          <button class="am-test-save" @click="testSave">🧪 测试保存</button>
        </div>
      </section>

      <aside v-show="previewVisible" class="am-preview-area">
        <div class="am-preview-header">
          <h2>📱 实时预览</h2>
        </div>
        <ArticlePreview :article="currentArticle" />
      </aside>
    </div>

    <ImportDialog
      v-if="importDialogVisible"
      :posts="importCandidates"
      @confirm="confirmImport"
      @cancel="closeImportDialog"
    />

    <div v-if="storageWarning" class="am-storage-warning">
      <strong>⚠️ 存储空间警告</strong><br>
      已使用 {{ storageWarning.usagePercent }}% ({{ storageWarning.totalMB }} MB / {{ storageWarning.limitMB }} MB)<br>
      <small>建议使用图床服务存储图片</small>
    </div>
  </div>
</template>
