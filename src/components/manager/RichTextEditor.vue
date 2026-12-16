<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import Quill from 'quill'
import 'quill/dist/quill.snow.css'
import { compressImage, formatSizeMB, readFileAsDataURL } from '@/utils/image'
import { extractImageLinks } from '@/utils/smartPaste'

const props = defineProps({
  modelValue: {
    type: String,
    default: ''
  }
})

const emit = defineEmits(['update:modelValue', 'status'])

const editorEl = ref(null)
let quill = null
let pasteHandler = null

// 正文图片：选择文件 → 大于 500KB 自动压缩 → 仍超过 2MB 时二次确认 → 插入编辑器
function handleImageUpload() {
  const input = document.createElement('input')
  input.setAttribute('type', 'file')
  input.setAttribute('accept', 'image/*')
  input.click()

  input.onchange = async () => {
    const file = input.files?.[0]
    if (!file) return

    if (!file.type.startsWith('image/')) {
      alert('请选择图片文件！')
      return
    }

    emit('status', { text: '正在处理图片...', type: 'info' })

    let base64Image
    try {
      base64Image = await readFileAsDataURL(file)
    } catch (error) {
      console.error('图片读取失败：', error)
      emit('status', { text: '图片读取失败', type: 'error' })
      alert('图片读取失败：' + error.message)
      return
    }

    try {
      const originalSize = formatSizeMB(base64Image)

      if (base64Image.length > 500 * 1024) {
        emit('status', { text: '图片较大，正在压缩...', type: 'info' })
        base64Image = await compressImage(base64Image, 1200, 0.8)

        if (base64Image.length > 2 * 1024 * 1024) {
          const compressedSize = formatSizeMB(base64Image)
          const useAnyway = confirm(
            `图片压缩后仍然较大（${compressedSize} MB）\n\n` +
              `建议使用图床服务（如 sm.ms）上传图片，然后插入链接。\n\n` +
              `是否仍要插入此图片？\n` +
              `（可能导致保存失败）`
          )
          if (!useAnyway) {
            emit('status', { text: '已取消插入图片', type: 'info' })
            return
          }
        }
      }

      if (!quill) return

      const range = quill.getSelection(true)
      quill.insertEmbed(range.index, 'image', base64Image)
      quill.setSelection(range.index + 1)

      emit('status', { text: '图片已插入', type: 'success' })

      if (Number(originalSize) > 0.5) {
        setTimeout(() => {
          alert(
            `图片已插入！\n原始大小：${originalSize} MB\n当前大小：${formatSizeMB(base64Image)} MB\n\n💡 建议：使用图床服务可以避免存储空间限制`
          )
        }, 100)
      }
    } catch (error) {
      console.error('图片处理失败：', error)
      emit('status', { text: '图片处理失败', type: 'error' })
      alert('图片处理失败：' + error.message)
    }
  }
}

// 智能粘贴：识别 Markdown / HTML / BBCode / 纯图片链接，直接转为图片嵌入
function setupSmartPaste() {
  pasteHandler = (event) => {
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
    emit('status', { text: `✅ 已插入 ${imagesToInsert.length} 张图片`, type: 'success' })
  }

  quill.root.addEventListener('paste', pasteHandler)
}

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
          image: handleImageUpload
        }
      }
    },
    placeholder: '开始编写文章内容...'
  })

  if (props.modelValue) {
    quill.root.innerHTML = props.modelValue
  }

  quill.on('text-change', () => {
    if (!quill) return
    emit('update:modelValue', quill.root.innerHTML)
  })

  setupSmartPaste()
})

watch(
  () => props.modelValue,
  (value) => {
    if (quill && value !== quill.root.innerHTML) {
      quill.root.innerHTML = value || ''
    }
  }
)

onBeforeUnmount(() => {
  if (quill && pasteHandler) {
    quill.root.removeEventListener('paste', pasteHandler)
  }
  quill = null
  pasteHandler = null
})
</script>

<template>
  <div class="am-editor-wrap">
    <div ref="editorEl" class="am-editor-host"></div>
  </div>
</template>
