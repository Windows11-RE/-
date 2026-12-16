<script setup>
import { computed, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'
import ArticleSidebar from '@/components/manager/ArticleSidebar.vue'
import ArticleForm from '@/components/manager/ArticleForm.vue'
import ArticlePreview from '@/components/manager/ArticlePreview.vue'
import ManagerConnect from '@/components/manager/ManagerConnect.vue'
import { LocalFolderStorage } from '@/services/storage/localFolderStorage'
import { GitHubRepoStorage } from '@/services/storage/githubRepoStorage'
import {
  buildArticleHTML,
  buildIndexEntry,
  generateFilename,
  getArticleRepoPath,
  parseArticleDocument
} from '@/utils/articleDocument'
import { renderMarkdown } from '@/utils/markdown'
import {
  collectRelativeImageSrcs,
  isExternalImageSrc,
  resolveRepoPath,
  toDisplayHtml
} from '@/utils/contentImages'
import { prepareImageFile } from '@/utils/image'
import { downloadText } from '@/utils/download'
import { withBase } from '@/utils/paths'
import '@/styles/manager.css'
import '@/styles/manager-shell.css'

const localSupported = LocalFolderStorage.isSupported()

const storage = shallowRef(null)
const connected = ref(false)
const connecting = ref(false)
const connectError = ref('')

const articles = ref([])
const currentId = ref(null)
const batchMode = ref(false)
const selectedIds = ref([])
const dirtyIds = ref([])
const previewVisible = ref(true)
const saving = ref(false)
const status = ref({ text: '就绪', type: '' })
const assetUrls = ref({})

// 待写入仓库的图片 / 封面（仅内存暂存，保存时写入 posts/<分类>/images/）
const pendingImages = new Map() // article.id -> [{ storedSrc, filename, blob, blobUrl }]
const pendingCovers = new Map() // article.id -> { filename, blob, blobUrl }

let autoSaveTimer = null
let statusResetTimer = null

const storageLabel = computed(() => storage.value?.label || '')
const storageKind = computed(() => storage.value?.kind || '')
const saveButtonText = computed(() => {
  if (saving.value) return '保存中...'
  return storage.value?.supportsAutoSave ? '💾 保存' : '💾 保存并提交'
})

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
const previewBodyHtml = computed(() => {
  if (!currentArticle.value) return ''
  const article = currentArticle.value
  const rawHtml =
    article.format === 'markdown'
      ? renderMarkdown(article.markdown || '')
      : article.content || ''
  return toDisplayHtml(rawHtml, assetUrls.value)
})
const previewCoverSrc = computed(() => {
  const cover = currentArticle.value?.coverImage
  if (!cover) return ''
  return assetUrls.value[cover] || (isExternalImageSrc(cover) ? cover : withBase(cover))
})
const statusPath = computed(() => {
  if (!currentArticle.value) return ''
  return currentArticle.value.repoPath || '未保存的新文章'
})

function updateStatus(text, type = '') {
  status.value = { text, type }
}

function createArticleDefaults() {
  return {
    id: Date.now(),
    title: '',
    category: '',
    author: '博主',
    date: new Date().toLocaleDateString('zh-CN').replace(/\//g, '-'),
    excerpt: '',
    coverImage: '',
    content: '',
    visibility: 'public',
    format: 'html',
    markdown: '',
    repoPath: '',
    url: '',
    _loaded: true
  }
}

function isValidIndexPost(post) {
  return (
    post &&
    typeof post === 'object' &&
    typeof post.title === 'string' &&
    post.title.trim() !== '' &&
    typeof post.url === 'string' &&
    post.url.trim() !== ''
  )
}

function clearTimers() {
  clearTimeout(autoSaveTimer)
  clearTimeout(statusResetTimer)
  autoSaveTimer = null
  statusResetTimer = null
}

function cleanupPendingAssets() {
  for (const list of pendingImages.values()) {
    list.forEach((item) => URL.revokeObjectURL(item.blobUrl))
  }
  pendingImages.clear()
  for (const cover of pendingCovers.values()) {
    URL.revokeObjectURL(cover.blobUrl)
  }
  pendingCovers.clear()
}

function markDirty(article) {
  if (article && !dirtyIds.value.includes(article.id)) {
    dirtyIds.value.push(article.id)
  }
}

function resetEditorState() {
  clearTimers()
  currentId.value = null
  batchMode.value = false
  selectedIds.value = []
  dirtyIds.value = []
  assetUrls.value = {}
  cleanupPendingAssets()
}

/** 连接成功后从仓库读取 posts/index.json，文章正文在选中时再按需读取对应 HTML */
async function activateStorage(adapter) {
  const indexText = await adapter.readText('posts/index.json')
  let data
  try {
    data = JSON.parse(indexText)
  } catch {
    throw new Error('posts/index.json 格式错误，无法解析')
  }

  if (storage.value && storage.value !== adapter && typeof storage.value.disconnect === 'function') {
    storage.value.disconnect()
  }

  const posts = (Array.isArray(data.posts) ? data.posts : []).filter(isValidIndexPost)
  storage.value = adapter
  articles.value = posts.map((post) => ({
    ...post,
    repoPath: post.url,
    content: '',
    format: 'html',
    markdown: '',
    _loaded: false,
    _originalTitle: post.title,
    _originalCategory: (post.category || '').trim() || '未分类'
  }))
  resetEditorState()
  connected.value = true
  connectError.value = ''
  updateStatus(adapter.supportsAutoSave ? '已连接本地仓库目录' : '已连接 GitHub 仓库', 'saved')
}

async function connectLocal() {
  if (connecting.value) return
  connectError.value = ''
  connecting.value = true
  try {
    const adapter = new LocalFolderStorage()
    await adapter.connect()
    await activateStorage(adapter)
  } catch (error) {
    console.error('连接本地仓库失败:', error)
    connectError.value = error.message || '连接本地仓库失败'
  } finally {
    connecting.value = false
  }
}

async function connectGithub(config) {
  if (connecting.value) return
  connectError.value = ''
  connecting.value = true
  try {
    const adapter = new GitHubRepoStorage(config)
    await activateStorage(adapter)
  } catch (error) {
    console.error('连接 GitHub 仓库失败:', error)
    connectError.value = error.message || '连接 GitHub 仓库失败'
  } finally {
    connecting.value = false
  }
}

function switchStorage() {
  if (saving.value) return
  if (dirtyIds.value.length > 0 && !confirm('当前有未保存的更改，切换存储方式会丢弃这些更改，确定继续吗？')) {
    return
  }
  clearTimers()
  if (storage.value && typeof storage.value.disconnect === 'function') {
    storage.value.disconnect()
  }
  storage.value = null
  connected.value = false
  articles.value = []
  resetEditorState()
  connectError.value = ''
  updateStatus('就绪')
}

async function refreshFromRepo() {
  if (!storage.value || connecting.value || saving.value) return
  if (dirtyIds.value.length > 0 && !confirm('当前有未保存的更改，刷新会丢失这些更改，确定继续吗？')) {
    return
  }
  connecting.value = true
  updateStatus('正在刷新仓库...', 'info')
  try {
    await activateStorage(storage.value)
  } catch (error) {
    console.error('刷新仓库失败:', error)
    alert('刷新失败：' + error.message)
    updateStatus('❌ 刷新失败', 'unsaved')
  } finally {
    connecting.value = false
  }
}

/** 选中文章时读取仓库里的 HTML 文件，并为正文中的仓库相对图片准备可显示 URL */
async function prepareAssetUrls(article) {
  const next = {}
  const articlePath = article.repoPath || getArticleRepoPath(article)
  const adapter = storage.value

  for (const src of collectRelativeImageSrcs(article.content || '')) {
    const repoPath = resolveRepoPath(articlePath, src)
    try {
      next[src] = await adapter.resolveAssetUrl(repoPath)
    } catch (error) {
      console.warn('图片解析失败:', repoPath, error)
      next[src] = withBase(repoPath)
    }
  }

  if (article.coverImage && !isExternalImageSrc(article.coverImage)) {
    const coverPath = article.coverImage.startsWith('posts/')
      ? article.coverImage
      : resolveRepoPath(articlePath, article.coverImage)
    try {
      next[article.coverImage] = await adapter.resolveAssetUrl(coverPath)
    } catch (error) {
      console.warn('封面解析失败:', coverPath, error)
      next[article.coverImage] = withBase(coverPath)
    }
  }

  for (const pending of pendingImages.get(article.id) || []) {
    next[pending.storedSrc] = pending.blobUrl
  }
  const pendingCover = pendingCovers.get(article.id)
  if (pendingCover) {
    next[article.coverImage] = pendingCover.blobUrl
  }

  assetUrls.value = next
}

async function selectArticle(article) {
  if (batchMode.value) {
    toggleSelect(article.id)
    return
  }
  if (currentId.value === article.id) return

  if (!article._loaded) {
    updateStatus('正在读取文章文件...', 'info')
    try {
      const html = await storage.value.readText(article.repoPath || article.url)
      const parsed = parseArticleDocument(html)
      article.format = parsed.format
      article.markdown = parsed.markdown
      article.content = parsed.content
      article._loaded = true
    } catch (error) {
      console.error('读取文章失败:', error)
      alert('读取文章失败：' + error.message)
      updateStatus('❌ 读取失败', 'unsaved')
      return
    }
  }

  currentId.value = article.id
  await prepareAssetUrls(article)
  updateStatus('就绪')
}

function createNewArticle() {
  if (!connected.value) return
  const article = createArticleDefaults()
  articles.value.unshift(article)
  currentId.value = article.id
  assetUrls.value = {}
  markDirty(article)
  updateStatus('已新建文章草稿，填写后保存到仓库', 'unsaved')
}

/**
 * 编辑变化：本地目录模式 2 秒后自动写入文件；GitHub 模式标记为未保存，由用户点击保存提交。
 */
function handleArticleChange() {
  const article = currentArticle.value
  if (!article) return
  markDirty(article)
  clearTimeout(autoSaveTimer)

  if (storage.value?.supportsAutoSave) {
    updateStatus('✏️ 编辑中...', 'unsaved')
    autoSaveTimer = setTimeout(() => {
      saveCurrentArticle(true)
    }, 2000)
  } else {
    updateStatus('✏️ 有未保存更改（点击保存提交到 GitHub）', 'unsaved')
  }
}

function toggleSelect(id) {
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

/**
 * 保存当前文章：图片 → 文章 HTML →（改名时删除旧文件）→ posts/index.json
 * 所有内容直接写入仓库，不使用 localStorage。
 */
async function saveCurrentArticle(isAutoSave = false) {
  if (!connected.value || !storage.value) return false
  const article = currentArticle.value
  if (!article) {
    if (!isAutoSave) alert('请先选择或创建一篇文章')
    return false
  }
  if (saving.value) return false

  const title = (article.title || '').trim()
  if (!title) {
    if (!isAutoSave) alert('请填写文章标题后再保存')
    updateStatus('请先填写文章标题', 'unsaved')
    return false
  }
  if (isAutoSave && !storage.value.supportsAutoSave) return false

  const adapter = storage.value
  clearTimeout(autoSaveTimer)
  saving.value = true
  try {
    const category = (article.category || '').trim() || '未分类'

    // 未改动标题/分类时保留仓库中的既有文件路径（例如旧的 welcome.html 不会被改名）；
    // 只有新建文章或标题/分类变化时才按 slug 规则生成新路径。
    const slugPath = `posts/${category}/${generateFilename(title)}`
    const metaChanged =
      !article.repoPath ||
      article._originalTitle !== title ||
      article._originalCategory !== category
    const articlePath = metaChanged ? slugPath : article.repoPath
    const articleDir = articlePath.slice(0, articlePath.lastIndexOf('/'))

    // 1. 写入待保存的正文图片
    const images = pendingImages.get(article.id) || []
    for (const pending of images) {
      await adapter.writeBinary(
        `${articleDir}/${pending.storedSrc}`,
        pending.blob,
        `${isAutoSave ? 'Auto save' : 'Add'} image ${pending.filename} for ${title}`
      )
    }

    // 2. 写入待保存的封面图，并把封面字段规范为仓库根相对路径
    const cover = pendingCovers.get(article.id)
    let coverPath = article.coverImage
    if (cover) {
      coverPath = `${articleDir}/images/${cover.filename}`
      await adapter.writeBinary(
        coverPath,
        cover.blob,
        `${isAutoSave ? 'Auto save' : 'Add'} cover ${cover.filename} for ${title}`
      )
    }

    article.category = category
    article.title = title
    if (cover) article.coverImage = coverPath
    if (article.format === 'markdown') {
      // 将 Markdown + LaTeX 渲染结果写入静态 HTML 正文，同时保留源码供再次编辑
      article.content = renderMarkdown(article.markdown || '')
    }

    // 3. 写入文章 HTML
    await adapter.writeText(
      articlePath,
      buildArticleHTML(article),
      `${isAutoSave ? 'Auto save' : 'Update'} ${articlePath}`
    )

    // 4. 分类或标题变化导致路径变化时删除旧文件
    const oldPath = article.repoPath
    if (oldPath && oldPath !== articlePath) {
      try {
        await adapter.deleteFile(oldPath, `Remove old file ${oldPath}`)
      } catch (error) {
        console.warn('旧文章文件删除失败:', error)
      }
    }

    article.repoPath = articlePath
    article.url = articlePath
    article._originalTitle = title
    article._originalCategory = category
    pendingImages.delete(article.id)
    pendingCovers.delete(article.id)
    if (cover?.blobUrl) {
      assetUrls.value[coverPath] = cover.blobUrl
    }

    // 5. 更新文章索引
    const savedArticles = articles.value.filter((item) => item.repoPath)
    const indexText = JSON.stringify({ posts: savedArticles.map(buildIndexEntry) }, null, 2) + '\n'
    await adapter.writeText(
      'posts/index.json',
      indexText,
      isAutoSave ? 'Auto save posts/index.json' : 'Update posts/index.json'
    )

    dirtyIds.value = dirtyIds.value.filter((id) => id !== article.id)

    if (!isAutoSave) {
      updateStatus(adapter.kind === 'github' ? '✅ 已提交到 GitHub 仓库' : '✅ 已保存到本地仓库目录', 'saved')
      clearTimeout(statusResetTimer)
      statusResetTimer = setTimeout(() => {
        if (status.value.text.startsWith('✅ 已保存') || status.value.text.startsWith('✅ 已提交')) {
          updateStatus('就绪')
        }
      }, 2500)
    } else {
      updateStatus('💾 已自动保存到仓库', 'saved')
    }
    return true
  } catch (error) {
    console.error('保存失败:', error)
    if (!isAutoSave) alert('保存失败：' + error.message)
    updateStatus(isAutoSave ? '❌ 自动保存失败（点击保存重试）' : '❌ 保存失败', 'unsaved')
    return false
  } finally {
    saving.value = false
  }
}

/** 工具栏/粘贴/拖拽选择的图片：仅暂存为 Blob 与相对路径，保存时写入 posts/<分类>/images/ */
function handleImageUpload({ file, filename, insert }) {
  const article = currentArticle.value
  if (!article) {
    alert('请先选择或创建一篇文章')
    return
  }

  const storedSrc = `images/${filename}`
  const blobUrl = URL.createObjectURL(file)
  assetUrls.value[storedSrc] = blobUrl

  const list = pendingImages.get(article.id) || []
  list.push({ storedSrc, filename, blob: file, blobUrl })
  pendingImages.set(article.id, list)

  insert(blobUrl)

  const categoryDir = `posts/${(article.category || '').trim() || '未分类'}`
  updateStatus(`🖼️ 图片已插入，保存时写入 ${categoryDir}/${storedSrc}`, 'info')
}

async function handleCoverUpload({ file }) {
  const article = currentArticle.value
  if (!article) return
  try {
    const prepared = await prepareImageFile(file)
    const oldPending = pendingCovers.get(article.id)
    if (oldPending) {
      URL.revokeObjectURL(oldPending.blobUrl)
      delete assetUrls.value[article.coverImage]
    }

    const category = (article.category || '').trim() || '未分类'
    const coverPath = `posts/${category}/images/${prepared.filename}`
    const blobUrl = URL.createObjectURL(prepared.blob)
    pendingCovers.set(article.id, { filename: prepared.filename, blob: prepared.blob, blobUrl })
    article.coverImage = coverPath
    assetUrls.value[coverPath] = blobUrl
    updateStatus('封面图片已暂存，保存时写入仓库', 'info')
    handleArticleChange()
  } catch (error) {
    console.error('封面图片处理失败:', error)
    alert('封面图片处理失败：' + error.message)
  }
}

function handleCoverChange(value) {
  const article = currentArticle.value
  if (!article) return
  const oldPending = pendingCovers.get(article.id)
  if (oldPending) {
    URL.revokeObjectURL(oldPending.blobUrl)
    delete assetUrls.value[article.coverImage]
    pendingCovers.delete(article.id)
  }
  article.coverImage = value || ''
  handleArticleChange()
}

async function deleteSelectedArticles() {
  if (selectedIds.value.length === 0) {
    alert('请先选择要删除的文章')
    return
  }
  if (!storage.value) return
  if (saving.value) {
    alert('正在保存中，请稍后再试')
    return
  }
  if (
    !confirm(
      `确定要删除选中的 ${selectedIds.value.length} 篇文章吗？\n\n将同时从仓库删除对应文章文件并更新 index.json，此操作不可恢复！`
    )
  ) {
    return
  }

  clearTimeout(autoSaveTimer)
  const ids = [...selectedIds.value]
  const adapter = storage.value
  saving.value = true
  try {
    for (const id of ids) {
      const article = articles.value.find((item) => item.id === id)
      if (!article) continue

      if (article.repoPath) {
        try {
          await adapter.deleteFile(article.repoPath, `Delete ${article.repoPath}`)
        } catch (error) {
          console.warn('删除文章文件失败:', article.repoPath, error)
        }
      }

      for (const pending of pendingImages.get(id) || []) {
        URL.revokeObjectURL(pending.blobUrl)
      }
      pendingImages.delete(id)
      const cover = pendingCovers.get(id)
      if (cover) {
        URL.revokeObjectURL(cover.blobUrl)
        pendingCovers.delete(id)
      }

      if (currentId.value === id) {
        currentId.value = null
        assetUrls.value = {}
      }
    }

    articles.value = articles.value.filter((article) => !ids.includes(article.id))
    selectedIds.value = []
    dirtyIds.value = dirtyIds.value.filter((id) => !ids.includes(id))

    const remaining = articles.value.filter((article) => article.repoPath)
    await adapter.writeText(
      'posts/index.json',
      JSON.stringify({ posts: remaining.map(buildIndexEntry) }, null, 2) + '\n',
      'Update posts/index.json'
    )
    updateStatus(`已删除 ${ids.length} 篇文章并更新 index.json`, 'saved')
  } catch (error) {
    console.error('删除失败:', error)
    alert('删除失败：' + error.message)
    updateStatus('❌ 删除失败', 'unsaved')
  } finally {
    saving.value = false
  }
}

function downloadCurrentHTML() {
  const article = currentArticle.value
  if (!article) {
    alert('请先选择一篇文章')
    return
  }
  const category = (article.category || '').trim() || '未分类'
  const filename = generateFilename(article.title || 'untitled')
  downloadText(`${category}-${filename}`, buildArticleHTML(article), 'text/html;charset=utf-8')
  updateStatus('已下载当前文章 HTML', 'saved')
}

function exportIndexJSON() {
  const savedArticles = articles.value.filter((article) => article.repoPath)
  if (savedArticles.length === 0) {
    alert('还没有已保存到仓库的文章可导出')
    return
  }
  downloadText(
    'index.json',
    JSON.stringify({ posts: savedArticles.map(buildIndexEntry) }, null, 2) + '\n',
    'application/json'
  )
  updateStatus('index.json 已导出', 'saved')
}

function handleFormatChange(nextFormat) {
  const article = currentArticle.value
  if (!article) return
  const current = article.format || 'html'
  if (current === nextFormat) return

  if (nextFormat === 'markdown') {
    if (
      !confirm(
        '切换为 Markdown + LaTeX 模式后，当前内容会作为 Markdown 源保留（兼容 HTML 标签），公式请使用 $...$、$$...$$、\\(...\\)、\\[...\\]。是否继续？'
      )
    ) {
      return
    }
    article.markdown = article.content || ''
    article.format = 'markdown'
  } else {
    if (
      !confirm(
        '切回富文本模式后，Markdown 会被渲染成普通 HTML，且不再保留 Markdown/公式源码，是否继续？'
      )
    ) {
      return
    }
    article.content = renderMarkdown(article.markdown || '')
    article.format = 'html'
  }
  handleArticleChange()
}

function togglePreview() {
  previewVisible.value = !previewVisible.value
}

function handleBeforeUnload(event) {
  if (connected.value && dirtyIds.value.length > 0) {
    event.preventDefault()
    event.returnValue = ''
  }
}

onMounted(() => {
  window.addEventListener('beforeunload', handleBeforeUnload)
})

onBeforeUnmount(() => {
  window.removeEventListener('beforeunload', handleBeforeUnload)
  clearTimers()
  cleanupPendingAssets()
  if (storage.value && typeof storage.value.disconnect === 'function') {
    storage.value.disconnect()
  }
})
</script>

<template>
  <div class="article-manager">
    <ManagerConnect
      v-if="!connected"
      :connecting="connecting"
      :error="connectError"
      :local-supported="localSupported"
      @connect-local="connectLocal"
      @connect-github="connectGithub"
    />

    <template v-else>
      <header class="am-topbar">
        <div class="am-topbar-brand">
          <span class="am-topbar-mark">W</span>
          <div class="am-topbar-titles">
            <strong>文章管理器</strong>
            <span class="am-storage-badge" :class="`is-${storageKind}`">{{ storageLabel }}</span>
          </div>
        </div>
        <div class="am-topbar-actions">
          <button class="am-topbar-btn" :disabled="connecting || saving" @click="refreshFromRepo">🔄 刷新</button>
          <button class="am-topbar-btn" :disabled="saving" @click="switchStorage">⇄ 切换存储</button>
        </div>
      </header>

      <div class="am-layout">
        <ArticleSidebar
          :articles="articles"
          :current-id="currentId"
          :batch-mode="batchMode"
          :selected-ids="selectedIds"
          :dirty-ids="dirtyIds"
          @toggle-batch="toggleBatchMode"
          @select-article="selectArticle"
          @toggle-select="toggleSelect"
          @select-all="selectAllArticles"
          @deselect-all="deselectAllArticles"
          @delete-selected="deleteSelectedArticles"
          @create="createNewArticle"
          @export-index="exportIndexJSON"
        />

        <section class="am-editor-area">
          <div class="am-editor-header">
            <div class="am-editor-title">{{ editorTitle }}</div>
            <div class="am-editor-actions">
              <button class="am-btn am-btn-secondary" @click="togglePreview">👁️ 预览</button>
              <button class="am-btn" :disabled="saving" @click="saveCurrentArticle(false)">
                {{ saveButtonText }}
              </button>
              <button class="am-btn am-btn-success" @click="downloadCurrentHTML">⬇️ 下载 HTML</button>
            </div>
          </div>

          <div class="am-editor-content">
            <ArticleForm
              v-if="currentArticle"
              :key="currentArticle.id"
              :article="currentArticle"
              :asset-urls="assetUrls"
              @change="handleArticleChange"
              @format-change="handleFormatChange"
              @status="updateStatus($event.text, $event.type)"
              @image-upload="handleImageUpload"
              @cover-upload="handleCoverUpload"
              @cover-change="handleCoverChange"
            />
            <div v-else class="am-empty-state">
              <div class="icon">📝</div>
              <p>选择左侧文章开始编辑，或点击「新建文章」</p>
            </div>
          </div>

          <div class="am-status-bar">
            <span :class="statusClass">{{ status.text }}</span>
            <span>共 {{ articleCount }} 篇文章</span>
            <span class="am-status-path" :title="statusPath">{{ statusPath }}</span>
          </div>
        </section>

        <aside v-show="previewVisible" class="am-preview-area">
          <div class="am-preview-header">
            <h2>📱 实时预览</h2>
          </div>
          <ArticlePreview
            :article="currentArticle"
            :body-html="previewBodyHtml"
            :cover-src="previewCoverSrc"
          />
        </aside>
      </div>
    </template>
  </div>
</template>
