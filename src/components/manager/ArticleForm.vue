<script setup>
import { computed, nextTick, ref } from 'vue'
import RichTextEditor from './RichTextEditor.vue'
import { formatSizeMB, prepareImageFile } from '@/utils/image'

const props = defineProps({
  article: {
    type: Object,
    required: true
  },
  assetUrls: {
    type: Object,
    default: () => ({})
  }
})

const emit = defineEmits([
  'change',
  'status',
  'image-upload',
  'cover-upload',
  'cover-change',
  'format-change'
])

const coverFileInput = ref(null)
const editorRef = ref(null)
const markdownImageInput = ref(null)
const markdownTextarea = ref(null)

const isMarkdown = computed(() => props.article.format === 'markdown')

const coverPreviewSrc = computed(() => {
  const cover = props.article.coverImage
  if (!cover) return ''
  return props.assetUrls[cover] || cover
})

function switchFormat(nextFormat) {
  if ((props.article.format || 'html') === nextFormat) return
  emit('format-change', nextFormat)
}

function onContentUpdate(value) {
  props.article.content = value
  emit('change')
}

// ---------------------------------------------------------------------------
// 富文本模式：网络图片
// ---------------------------------------------------------------------------
function insertNetworkImage() {
  const url = prompt('请输入图片 URL（图床 / 公网地址）:', 'https://')
  if (!url || url.trim() === '' || url.trim() === 'https://') return
  editorRef.value?.insertImageUrl(url.trim())
}

// ---------------------------------------------------------------------------
// Markdown 模式：文本插入、图片上传与拖拽
// ---------------------------------------------------------------------------
function insertMarkdownAtCursor(text) {
  const el = markdownTextarea.value
  const source = props.article.markdown || ''
  const start = el ? el.selectionStart : source.length
  const end = el ? el.selectionEnd : source.length
  props.article.markdown = source.slice(0, start) + text + source.slice(end)
  emit('change')
  nextTick(() => {
    if (!el) return
    el.focus()
    const pos = start + text.length
    el.setSelectionRange(pos, pos)
  })
}

async function emitMarkdownImageUpload(file) {
  if (!file) return
  if (!file.type.startsWith('image/')) {
    alert('请选择图片文件！')
    return
  }
  emit('status', { text: '正在处理图片...', type: 'info' })
  try {
    const prepared = await prepareImageFile(file)
    if (prepared.size > 2 * 1024 * 1024) {
      const sizeMB = formatSizeMB(prepared.size)
      const useAnyway = confirm(
        `图片处理后仍然较大（${sizeMB} MB）\n\n` +
          `建议使用图床链接，或先缩小图片后再插入。\n\n是否仍要插入此图片？`
      )
      if (!useAnyway) {
        emit('status', { text: '已取消插入图片', type: 'info' })
        return
      }
    }
    emit('image-upload', {
      file: prepared.blob,
      filename: prepared.filename,
      compressed: prepared.compressed,
      size: prepared.size,
      insert: () => insertMarkdownAtCursor(`![图片](images/${prepared.filename})`)
    })
  } catch (error) {
    console.error('图片处理失败：', error)
    emit('status', { text: '图片处理失败', type: 'error' })
    alert('图片处理失败：' + error.message)
  }
}

function chooseMarkdownImage() {
  markdownImageInput.value?.click()
}

function handleMarkdownImageSelect(event) {
  const input = event.target
  const file = input.files?.[0]
  input.value = ''
  if (file) emitMarkdownImageUpload(file)
}

function insertMarkdownNetworkImage() {
  const url = prompt('请输入图片 URL（图床 / 公网地址）:', 'https://')
  if (!url || url.trim() === '' || url.trim() === 'https://') return
  insertMarkdownAtCursor(`![图片](${url.trim()})`)
}

function handleMarkdownDragOver(event) {
  if (event.dataTransfer?.types?.includes('Files')) {
    event.preventDefault()
  }
}

function handleMarkdownDrop(event) {
  const files = [...(event.dataTransfer?.files || [])].filter((file) =>
    file.type.startsWith('image/')
  )
  if (files.length === 0) return
  event.preventDefault()
  files.forEach((file) => emitMarkdownImageUpload(file))
}

// ---------------------------------------------------------------------------
// 封面图片
// ---------------------------------------------------------------------------
function chooseCoverFile() {
  coverFileInput.value?.click()
}

function handleCoverSelect(event) {
  const input = event.target
  const file = input.files?.[0]
  if (!file) return
  if (!file.type.startsWith('image/')) {
    alert('请选择图片文件！')
    input.value = ''
    return
  }
  if (file.size > 5 * 1024 * 1024) {
    alert('图片大小不能超过 5MB！')
    input.value = ''
    return
  }
  emit('cover-upload', { file })
  input.value = ''
}

function inputCoverURL() {
  const url = prompt('请输入图片 URL:', 'https://')
  if (url && url !== 'https://') {
    emit('cover-change', url.trim())
  }
}

function clearCoverImage() {
  if (coverFileInput.value) coverFileInput.value.value = ''
  emit('cover-change', '')
}
</script>

<template>
  <div class="am-post-editor-form">
    <div class="am-format-row">
      <span class="am-format-label">编辑格式</span>
      <div class="am-format-switch" role="group" aria-label="编辑格式">
        <button
          type="button"
          class="am-format-btn"
          :class="{ active: !isMarkdown }"
          @click="switchFormat('html')"
        >
          富文本
        </button>
        <button
          type="button"
          class="am-format-btn"
          :class="{ active: isMarkdown }"
          @click="switchFormat('markdown')"
        >
          Markdown + LaTeX
        </button>
      </div>
      <span class="am-format-hint">
        {{ isMarkdown ? 'Markdown 与 $...$ / $$...$$ / \\(...\\) / \\[...\\] 公式混排' : '所见即所得富文本编辑器（Quill）' }}
      </span>
    </div>

    <div class="am-form-group">
      <label>文章标题 *</label>
      <input v-model="article.title" type="text" placeholder="输入文章标题" @input="emit('change')">
    </div>

    <div class="am-form-row">
      <div class="am-form-group">
        <label>分类 *</label>
        <input v-model="article.category" type="text" placeholder="技术/教程/随笔" @input="emit('change')">
      </div>
      <div class="am-form-group">
        <label>作者</label>
        <input v-model="article.author" type="text" placeholder="作者名称" @input="emit('change')">
      </div>
    </div>

    <div class="am-form-row">
      <div class="am-form-group">
        <label>日期</label>
        <input v-model="article.date" type="text" placeholder="YYYY-MM-DD" @input="emit('change')">
      </div>
      <div class="am-form-group">
        <label>是否显示在前端</label>
        <select v-model="article.visibility" @change="emit('change')">
          <option value="public">公开</option>
          <option value="private">私密</option>
        </select>
      </div>
    </div>

    <div class="am-form-group">
      <label>摘要 *</label>
      <textarea v-model="article.excerpt" rows="2" placeholder="文章摘要" @input="emit('change')"></textarea>
    </div>

    <div class="am-form-group">
      <label>封面图片</label>
      <div class="am-cover-actions">
        <button type="button" class="am-btn am-cover-btn" @click="chooseCoverFile">📁 上传到仓库</button>
        <button type="button" class="am-btn am-btn-secondary am-cover-btn" @click="inputCoverURL">🔗 输入 URL</button>
        <button type="button" class="am-btn am-btn-secondary am-cover-clear" @click="clearCoverImage">✕ 清除</button>
      </div>
      <input
        ref="coverFileInput"
        type="file"
        accept="image/*"
        class="am-hidden-input"
        @change="handleCoverSelect"
      >
      <div v-if="coverPreviewSrc" class="am-cover-preview">
        <img :src="coverPreviewSrc" alt="封面预览">
      </div>
    </div>

    <div class="am-form-group">
      <label>文章内容 *</label>

      <template v-if="isMarkdown">
        <div class="am-editor-extra-tools">
          <button type="button" class="am-tool-btn" @click="chooseMarkdownImage">🖼️ 上传图片</button>
          <button type="button" class="am-tool-btn" @click="insertMarkdownNetworkImage">🔗 插入网络图片</button>
          <span class="am-editor-hint">
            支持 Markdown 与 LaTeX 混排：行内 $x^2$ 或 \(x^2\)，块级 $$...$$ 或 \[...\]；图片保存到 posts/&lt;分类&gt;/images/
          </span>
        </div>
        <input
          ref="markdownImageInput"
          type="file"
          accept="image/*"
          class="am-hidden-input"
          @change="handleMarkdownImageSelect"
        >
        <textarea
          ref="markdownTextarea"
          v-model="article.markdown"
          class="am-markdown-editor"
          spellcheck="false"
          placeholder="在这里输入 Markdown + LaTeX 内容，例如：&#10;&#10;# 标题&#10;&#10;行内公式 $E = mc^2$，块级公式：&#10;&#10;$$&#10;\\int_0^1 x^2 \\, dx = \\frac{1}{3}&#10;$$"
          @input="emit('change')"
          @dragover="handleMarkdownDragOver"
          @drop="handleMarkdownDrop"
        ></textarea>
      </template>

      <template v-else>
        <div class="am-editor-extra-tools">
          <button type="button" class="am-tool-btn" @click="insertNetworkImage">🔗 插入网络图片</button>
          <span class="am-editor-hint">支持工具栏上传、直接粘贴截图、拖拽图片；图片保存到 posts/&lt;分类&gt;/images/</span>
        </div>
        <RichTextEditor
          ref="editorRef"
          :model-value="article.content"
          :asset-urls="assetUrls"
          @update:model-value="onContentUpdate"
          @status="emit('status', $event)"
          @image-upload="emit('image-upload', $event)"
        />
      </template>
    </div>
  </div>
</template>
