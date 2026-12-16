<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import Quill from 'quill'
import 'quill/dist/quill.snow.css'
import { formatSizeMB, prepareImageFile } from '@/utils/image'
import { extractImageLinks } from '@/utils/smartPaste'
import { fromDisplayHtml, toDisplayHtml } from '@/utils/contentImages'

// Quill 1.3.7 默认把 blob: 图片地址清洗成 //:0（只允许 http/https/data）。
// 管理器用 blob URL 在编辑器内预览刚插入的本地图片，提交前会还原为仓库相对路径，因此放行 blob:。
const ImageFormat = Quill.import('formats/image')
const originalImageSanitize = ImageFormat.sanitize.bind(ImageFormat)
const originalImageMatch = ImageFormat.match.bind(ImageFormat)
ImageFormat.sanitize = (url) => {
  if (typeof url === 'string' && url.startsWith('blob:')) return url
  return originalImageSanitize(url)
}
ImageFormat.match = (url) => /^blob:/i.test(url) || originalImageMatch(url)

const props = defineProps({
  /** 仓库形态的文章正文（仓库内图片使用 images/xxx.png 相对路径） */
  modelValue: {
    type: String,
    default: ''
  },
  /** 正文图片 src → 可显示 URL 的映射（blob URL / raw URL / 站点 URL） */
  assetUrls: {
    type: Object,
    default: () => ({})
  }
})

const emit = defineEmits(['update:modelValue', 'status', 'image-upload'])

const editorEl = ref(null)
let quill = null
let pasteHandler = null
let dropHandler = null
let dragOverHandler = null
let suppressInitialChange = true

function emitStoredValue() {
  if (!quill || suppressInitialChange) return
  const stored = fromDisplayHtml(quill.root.innerHTML, props.assetUrls)
  if (stored === (props.modelValue || '')) return
  emit('update:modelValue', stored)
}

function insertImageAtSelection(displayUrl) {
  if (!quill) return
  const range = quill.getSelection(true)
  const index = range ? range.index : quill.getLength()
  quill.insertEmbed(index, 'image', displayUrl)
  quill.setSelection(index + 1)
}

/** 拖拽/粘贴/上传共用：压缩后通知父组件暂存文件并插入 blob URL */
async function handleImageFile(file) {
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

    const range = quill ? quill.getSelection(true) : null
    const insertAt = range ? range.index : quill ? quill.getLength() : 0

    emit('image-upload', {
      file: prepared.blob,
      filename: prepared.filename,
      compressed: prepared.compressed,
      size: prepared.size,
      insert: (displayUrl) => {
        if (!quill) return
        quill.insertEmbed(insertAt, 'image', displayUrl)
        quill.setSelection(insertAt + 1)
      }
    })
  } catch (error) {
    console.error('图片处理失败：', error)
    emit('status', { text: '图片处理失败', type: 'error' })
    alert('图片处理失败：' + error.message)
  }
}

// 工具栏图片按钮：选择本地图片
function handleImagePicker() {
  const input = document.createElement('input')
  input.setAttribute('type', 'file')
  input.setAttribute('accept', 'image/*')
  input.click()
  input.onchange = () => {
    const file = input.files?.[0]
    if (file) handleImageFile(file)
  }
}

// 智能粘贴：优先识别剪贴板里的图片文件（截图），其次识别图片链接文本
function setupPasteAndDrop() {
  pasteHandler = (event) => {
    const files = [...(event.clipboardData?.items || [])]
      .filter((item) => item.kind === 'file' && item.type.startsWith('image/'))
      .map((item) => item.getAsFile())
      .filter(Boolean)

    if (files.length > 0) {
      event.preventDefault()
      files.forEach((file) => handleImageFile(file))
      return
    }

    const text = event.clipboardData?.getData('text/plain')
    if (!text) return

    const imagesToInsert = extractImageLinks(text)
    if (imagesToInsert.length === 0) return

    event.preventDefault()
    const range = quill.getSelection(true)
    let index = range ? range.index : quill.getLength()

    imagesToInsert.forEach((image, i) => {
      quill.insertEmbed(index, 'image', image.url)
      index++
      if (i < imagesToInsert.length - 1) {
        quill.insertText(index, '\n')
        index++
      }
    })
    quill.setSelection(index)
    emit('status', { text: `✅ 已插入 ${imagesToInsert.length} 张图片（外链）`, type: 'success' })
  }

  dragOverHandler = (event) => {
    if (event.dataTransfer?.types?.includes('Files')) {
      event.preventDefault()
    }
  }

  dropHandler = (event) => {
    const files = [...(event.dataTransfer?.files || [])].filter((file) =>
      file.type.startsWith('image/')
    )
    if (files.length === 0) return
    event.preventDefault()
    files.forEach((file) => handleImageFile(file))
  }

  quill.root.addEventListener('paste', pasteHandler)
  quill.root.addEventListener('dragover', dragOverHandler)
  quill.root.addEventListener('drop', dropHandler)
}

function insertImageUrl(url) {
  if (!quill || !url) return
  const trimmed = String(url).trim()
  if (!trimmed) return
  insertImageAtSelection(trimmed)
  emit('status', { text: '已插入网络图片', type: 'success' })
}

defineExpose({ insertImageUrl, insertImageFile: handleImageFile })

onMounted(() => {
  quill = new Quill(editorEl.value, {
    theme: 'snow',
    modules: {
      toolbar: {
        container: [
          [{ header: [1, 2, 3, false] }],
          ['bold', 'italic', 'underline', 'strike'],
          [{ color: [] }, { background: [] }],
          [{ list: 'ordered' }, { list: 'bullet' }],
          ['blockquote', 'code-block'],
          ['link', 'image'],
          ['clean']
        ],
        handlers: {
          image: handleImagePicker
        }
      }
    },
    placeholder: '开始编写文章内容...'
  })

  if (props.modelValue) {
    quill.root.innerHTML = toDisplayHtml(props.modelValue, props.assetUrls)
  }

  quill.on('text-change', () => {
    emitStoredValue()
  })

  // 初始化写入 innerHTML 会触发 Quill 的 MutationObserver（异步 text-change），
  // 跳过这次初始事件，避免只是打开文章就被标记为「已修改」。
  setTimeout(() => {
    suppressInitialChange = false
  }, 0)

  setupPasteAndDrop()
})

watch(
  () => props.modelValue,
  (value) => {
    if (!quill) return
    const currentStored = fromDisplayHtml(quill.root.innerHTML, props.assetUrls)
    if ((value || '') !== currentStored) {
      quill.root.innerHTML = toDisplayHtml(value || '', props.assetUrls)
    }
  }
)

onBeforeUnmount(() => {
  if (quill) {
    if (pasteHandler) quill.root.removeEventListener('paste', pasteHandler)
    if (dropHandler) quill.root.removeEventListener('drop', dropHandler)
    if (dragOverHandler) quill.root.removeEventListener('dragover', dragOverHandler)
  }
  quill = null
  pasteHandler = null
  dropHandler = null
  dragOverHandler = null
})
</script>

<template>
  <div class="am-editor-wrap">
    <div ref="editorEl" class="am-editor-host"></div>
  </div>
</template>
