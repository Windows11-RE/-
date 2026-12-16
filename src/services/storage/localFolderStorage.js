/**
 * 本地仓库目录存储（File System Access API）
 * 直接读写用户选择的仓库根目录：posts/index.json、posts/<分类>/<文章>.html、posts/<分类>/images/*
 * 不使用 localStorage，也不保存任何目录句柄到浏览器存储；每次会话由用户授权选择目录。
 */
function splitRepoPath(path = '') {
  const parts = String(path).replace(/^\/+/, '').split('/').filter(Boolean)
  if (parts.some((part) => part === '..' || part === '.')) {
    throw new Error('非法的仓库路径：' + path)
  }
  return parts
}

export class LocalFolderStorage {
  constructor() {
    this.kind = 'local'
    this.supportsAutoSave = true
    this.rootHandle = null
    this.repoName = ''
    this.objectUrls = new Map()
  }

  static isSupported() {
    return typeof window !== 'undefined' && typeof window.showDirectoryPicker === 'function'
  }

  get label() {
    return `本地仓库：${this.repoName}`
  }

  async connect() {
    if (!LocalFolderStorage.isSupported()) {
      throw new Error(
        '当前浏览器不支持本地文件夹读写（需要 Chrome / Edge 等 Chromium 浏览器），请改用 GitHub 仓库模式。'
      )
    }

    let handle
    try {
      handle = await window.showDirectoryPicker({ id: 'firefly-win11re-repo', mode: 'readwrite' })
    } catch (error) {
      if (error && error.name === 'AbortError') {
        throw new Error('已取消选择文件夹')
      }
      throw error
    }

    // 校验选择的确实是网站仓库根目录
    try {
      const postsDir = await handle.getDirectoryHandle('posts')
      await postsDir.getFileHandle('index.json')
    } catch {
      throw new Error('所选文件夹不是网站仓库根目录：未找到 posts/index.json')
    }

    if (typeof handle.requestPermission === 'function') {
      const permission = await handle.requestPermission({ mode: 'readwrite' })
      if (permission !== 'granted') {
        throw new Error('没有获得该文件夹的读写权限')
      }
    }

    this.rootHandle = handle
    this.repoName = handle.name || '仓库文件夹'
    return { name: this.repoName }
  }

  async _getDir(parts, create = false) {
    let dir = this.rootHandle
    for (const part of parts) {
      dir = await dir.getDirectoryHandle(part, { create })
    }
    return dir
  }

  async _getFileHandle(path, create = false) {
    const parts = splitRepoPath(path)
    const dir = await this._getDir(parts.slice(0, -1), create)
    return dir.getFileHandle(parts[parts.length - 1], { create })
  }

  async exists(path) {
    try {
      await this._getFileHandle(path, false)
      return true
    } catch {
      return false
    }
  }

  async readText(path) {
    const fileHandle = await this._getFileHandle(path, false)
    const file = await fileHandle.getFile()
    return file.text()
  }

  async writeText(path, text) {
    const fileHandle = await this._getFileHandle(path, true)
    const writable = await fileHandle.createWritable()
    await writable.write(text)
    await writable.close()
  }

  async writeBinary(path, blob) {
    const fileHandle = await this._getFileHandle(path, true)
    const writable = await fileHandle.createWritable()
    await writable.write(blob)
    await writable.close()
  }

  async deleteFile(path) {
    const parts = splitRepoPath(path)
    const dir = await this._getDir(parts.slice(0, -1), false)
    await dir.removeEntry(parts[parts.length - 1])
  }

  async resolveAssetUrl(repoPath) {
    if (this.objectUrls.has(repoPath)) {
      return this.objectUrls.get(repoPath)
    }
    const fileHandle = await this._getFileHandle(repoPath, false)
    const file = await fileHandle.getFile()
    const url = URL.createObjectURL(file)
    this.objectUrls.set(repoPath, url)
    return url
  }

  disconnect() {
    for (const url of this.objectUrls.values()) {
      URL.revokeObjectURL(url)
    }
    this.objectUrls.clear()
    this.rootHandle = null
    this.repoName = ''
  }
}
