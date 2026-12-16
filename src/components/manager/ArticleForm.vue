<script setup>
import { ref } from 'vue'
import RichTextEditor from './RichTextEditor.vue'

const props = defineProps({
  article: {
    type: Object,
    required: true
  }
})

const emit = defineEmits(['change', 'status'])

const coverFileInput = ref(null)

function onContentUpdate(value) {
  props.article.content = value
  emit('change')
}

function chooseCoverFile() {
  coverFileInput.value?.click()
}

function handleCoverUpload(event) {
  const input = event.target
  const file = input.files?.[0]
  if (!file) return

  if (!file.type.startsWith('image/')) {
    alert('请选择图片文件！')
    input.value = ''
    return
  }

  if (file.size > 5 * 1024 * 1024) {
    alert('图片大小不能超过 5MB！建议使用图床服务。')
    input.value = ''
    return
  }

  if (file.size > 500 * 1024) {
    const confirmed = confirm(
      '图片大小超过 500KB，建议压缩后上传或使用图床服务。\n\n大图片会导致：\n- 文件体积大\n- 加载速度慢\n- 占用存储空间\n\n是否继续？'
    )
    if (!confirmed) {
      input.value = ''
      return
    }
  }

  const reader = new FileReader()
  reader.onload = (e) => {
    props.article.coverImage = e.target.result
    emit('change')
  }
  reader.readAsDataURL(file)
}

function inputCoverURL() {
  const url = prompt('请输入图片 URL:', 'https://')
  if (url && url !== 'https://') {
    props.article.coverImage = url
    emit('change')
  }
}

function clearCoverImage() {
  props.article.coverImage = ''
  if (coverFileInput.value) {
    coverFileInput.value.value = ''
  }
  emit('change')
}
</script>

<template>
  <div class="am-post-editor-form">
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
        <label>可见性</label>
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
        <button type="button" class="am-btn am-cover-btn" @click="chooseCoverFile">📁 上传本地图片</button>
        <button type="button" class="am-btn am-btn-secondary am-cover-btn" @click="inputCoverURL">🔗 输入 URL</button>
        <button type="button" class="am-btn am-btn-secondary am-cover-clear" @click="clearCoverImage">✕ 清除</button>
      </div>
      <input
        ref="coverFileInput"
        type="file"
        accept="image/*"
        class="am-hidden-input"
        @change="handleCoverUpload"
      >
      <div v-if="article.coverImage" class="am-cover-preview">
        <img :src="article.coverImage" alt="封面预览">
      </div>
    </div>

    <div class="am-form-group">
      <label>文章内容 *</label>
      <RichTextEditor
        :model-value="article.content"
        @update:model-value="onContentUpdate"
        @status="emit('status', $event)"
      />
    </div>
  </div>
</template>
