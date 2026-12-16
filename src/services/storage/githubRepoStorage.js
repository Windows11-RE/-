/**
 * GitHub 仓库存储（Contents API）
 * 读写仓库中的 posts/index.json、posts/<分类>/<文章>.html 以及 posts/<分类>/images/*。
 * Token 只保存在当前页面实例内存中，不写入 localStorage / sessionStorage。
 */
function encodeRepoPath(path = '') {
  return String(path)
    .replace(/^\/+/, '')
    .split('/')
    .filter(Boolean)
    .map((segment) => encodeURIComponent(segment))
    .join('/')
}

function bytesToBase64(bytes) {
  let binary = ''
  const chunkSize = 0x8000
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize))
  }
  return btoa(binary)
}

function base64ToText(base64 = '') {
  const binary = atob(base64.replace(/\s/g, ''))
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i)
  }
  return new TextDecoder('utf-8').decode(bytes)
}

export class GitHubRepoStorage {
  constructor({ owner, repo, branch = 'main', token }) {
    this.kind = 'github'
    this.supportsAutoSave = false
    this.owner = (owner || '').trim()
    this.repo = (repo || '').trim()
    this.branch = (branch || 'main').trim() || 'main'
    this.token = (token || '').trim()
    if (!this.owner || !this.repo || !this.token) {
      throw new Error('请填写仓库所有者、仓库名和访问令牌')
    }
  }

  get label() {
    return `GitHub：${this.owner}/${this.repo}@${this.branch}`
  }

  _headers(withBody = false) {
    const headers = {
      Authorization: `Bearer ${this.token}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28'
    }
    if (withBody) headers['Content-Type'] = 'application/json'
    return headers
  }

  _contentsUrl(path) {
    return `https://api.github.com/repos/${encodeURIComponent(this.owner)}/${encodeURIComponent(
      this.repo
    )}/contents/${encodeRepoPath(path)}`
  }

  async _request(url, options = {}) {
    let response
    try {
      response = await fetch(url, options)
    } catch (error) {
      throw new Error('无法连接 GitHub API，请检查网络：' + error.message)
    }

    if (response.ok) {
      return response.json()
    }

    let apiMessage = ''
    try {
      const data = await response.json()
      apiMessage = data.message || ''
    } catch {
      // 忽略非 JSON 错误体
    }

    if (response.status === 401) {
      throw new Error('GitHub Token 无效或已过期（HTTP 401）')
    }
    if (response.status === 403) {
      throw new Error(
        `GitHub 拒绝访问（HTTP 403）：${apiMessage || 'Token 可能缺少 Contents 读写权限，或触发了 API 频率限制'}`
      )
    }
    if (response.status === 404) {
      throw new Error(`GitHub 仓库或文件不存在（HTTP 404）：${apiMessage || '请检查仓库名、分支和 Token 权限'}`)
    }
    throw new Error(`GitHub API 错误 (${response.status})：${apiMessage || response.statusText}`)
  }

  async _getMeta(path) {
    const url = `${this._contentsUrl(path)}?ref=${encodeURIComponent(this.branch)}`
    try {
      const data = await this._request(url, { headers: this._headers() })
      if (Array.isArray(data)) {
        throw new Error(`路径是目录而不是文件：${path}`)
      }
      return data
    } catch (error) {
      if (/HTTP 404/.test(error.message) || /不存在/.test(error.message)) return null
      throw error
    }
  }

  async exists(path) {
    return (await this._getMeta(path)) !== null
  }

  async readText(path) {
    const meta = await this._getMeta(path)
    if (!meta) throw new Error(`仓库中不存在文件：${path}`)
    return base64ToText(meta.content || '')
  }

  async _putBytes(path, bytes, message) {
    const meta = await this._getMeta(path)
    const body = {
      message: message || `Update ${path}`,
      content: bytesToBase64(bytes),
      branch: this.branch
    }
    if (meta && meta.sha) body.sha = meta.sha

    await this._request(this._contentsUrl(path), {
      method: 'PUT',
      headers: this._headers(true),
      body: JSON.stringify(body)
    })
  }

  async writeText(path, text, message) {
    await this._putBytes(path, new TextEncoder().encode(text), message)
  }

  async writeBinary(path, blob, message) {
    const bytes = new Uint8Array(await blob.arrayBuffer())
    await this._putBytes(path, bytes, message)
  }

  async deleteFile(path, message) {
    const meta = await this._getMeta(path)
    if (!meta) return
    await this._request(this._contentsUrl(path), {
      method: 'DELETE',
      headers: this._headers(true),
      body: JSON.stringify({
        message: message || `Delete ${path}`,
        sha: meta.sha,
        branch: this.branch
      })
    })
  }

  /**
   * 预览用的图片地址：使用 raw.githubusercontent.com，提交后无需等待 Pages 重新构建即可访问。
   * 私有仓库图片需 Token 才能访问，预览可能无法显示，但提交后的文件本身正常。
   */
  async resolveAssetUrl(repoPath) {
    return `https://raw.githubusercontent.com/${encodeURIComponent(this.owner)}/${encodeURIComponent(
      this.repo
    )}/${encodeURIComponent(this.branch)}/${encodeRepoPath(repoPath)}`
  }

  disconnect() {
    this.token = ''
  }
}
