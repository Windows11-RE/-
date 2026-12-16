<script setup>
import { reactive } from 'vue'

const props = defineProps({
  connecting: {
    type: Boolean,
    default: false
  },
  error: {
    type: String,
    default: ''
  },
  localSupported: {
    type: Boolean,
    default: false
  }
})

const emit = defineEmits(['connect-local', 'connect-github'])

const github = reactive({
  owner: 'Windows11-RE',
  repo: 'windows11-re.github.io',
  branch: 'main',
  token: ''
})

function submitGithub() {
  if (props.connecting) return
  emit('connect-github', {
    owner: github.owner.trim(),
    repo: github.repo.trim(),
    branch: github.branch.trim() || 'main',
    token: github.token.trim()
  })
}
</script>

<template>
  <div class="am-connect-page">
    <div class="am-connect-card">
      <div class="am-connect-head">
        <div class="am-connect-logo">W</div>
        <div>
          <h1>文章管理器</h1>
          <p>直接读写仓库中的文章与图片文件，不再依赖 localStorage。</p>
        </div>
      </div>

      <div v-if="error" class="am-connect-error">⚠️ {{ error }}</div>

      <div class="am-connect-grid">
        <section class="am-connect-option">
          <div class="am-option-head">
            <h2>📁 本地仓库目录</h2>
            <span class="am-option-tag">推荐 · 配合 GitHub Desktop</span>
          </div>
          <p class="am-option-desc">
            选择你电脑上的网站仓库根目录（包含 <code>posts/index.json</code>），文章、索引和图片会直接写入磁盘。
          </p>
          <ul class="am-option-list">
            <li>直接读写 <code>posts/</code> 下的文章 HTML 与 <code>index.json</code></li>
            <li>图片保存到 <code>posts/&lt;分类&gt;/images/</code>，不再塞进正文 Base64</li>
            <li>编辑停止 2 秒后自动保存到本地文件</li>
            <li>需要 Chrome / Edge 等支持 File System Access 的浏览器</li>
          </ul>
          <button class="am-btn" :disabled="connecting || !localSupported" @click="emit('connect-local')">
            {{ connecting ? '连接中...' : '选择仓库根目录' }}
          </button>
          <p v-if="!localSupported" class="am-option-warning">
            当前浏览器不支持本地目录读写，请使用 Chrome / Edge 或选择右侧 GitHub 仓库模式。
          </p>
        </section>

        <section class="am-connect-option">
          <div class="am-option-head">
            <h2>🐙 GitHub 仓库</h2>
            <span class="am-option-tag is-github">在线直连</span>
          </div>
          <p class="am-option-desc">
            通过 GitHub Contents API 直接读写仓库，保存即提交到指定分支并触发 Pages 部署。
          </p>
          <form class="am-connect-form" @submit.prevent="submitGithub">
            <div class="am-form-row">
              <div class="am-form-group">
                <label>仓库所有者</label>
                <input v-model="github.owner" type="text" placeholder="Windows11-RE" autocomplete="off">
              </div>
              <div class="am-form-group">
                <label>仓库名</label>
                <input v-model="github.repo" type="text" placeholder="windows11-re.github.io" autocomplete="off">
              </div>
            </div>
            <div class="am-form-row">
              <div class="am-form-group">
                <label>分支</label>
                <input v-model="github.branch" type="text" placeholder="main" autocomplete="off">
              </div>
              <div class="am-form-group">
                <label>访问令牌（PAT）</label>
                <input
                  v-model="github.token"
                  type="password"
                  placeholder="github_pat_... 或 ghp_..."
                  autocomplete="off"
                >
              </div>
            </div>
            <p class="am-option-note">
              建议使用 Fine-grained Personal Access Token，仅授予该仓库 <strong>Contents: Read and write</strong> 权限。
              令牌只保留在当前页面内存中，不写入 localStorage / sessionStorage，刷新页面后需重新输入。
            </p>
            <button class="am-btn" type="submit" :disabled="connecting">
              {{ connecting ? '连接中...' : '连接 GitHub 仓库' }}
            </button>
          </form>
        </section>
      </div>

      <p class="am-connect-foot">
        两种模式都不会把文章写入浏览器存储：所有内容以仓库中的 <code>posts/index.json</code>、
        文章 HTML 和图片文件为准。关闭页面即结束本次会话。
      </p>
    </div>
  </div>
</template>
