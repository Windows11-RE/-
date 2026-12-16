import { withBase } from '@/utils/paths'

/**
 * 读取仓库中的文章索引 posts/index.json。
 * 首页展示与「从仓库导入」都依赖这一读取能力，路径与失败兜底保持原有行为。
 */
const POST_INDEX_PATH = 'posts/index.json'

function isValidPost(post) {
  return (
    post &&
    typeof post === 'object' &&
    typeof post.title === 'string' &&
    post.title.trim() !== '' &&
    typeof post.url === 'string' &&
    post.url.trim() !== ''
  )
}

export async function fetchPosts() {
  try {
    const response = await fetch(withBase(POST_INDEX_PATH))
    if (!response.ok) {
      console.warn('posts/index.json 不存在，返回空列表')
      return []
    }
    const data = await response.json()
    const posts = Array.isArray(data.posts) ? data.posts : []
    // 过滤索引中的空白/损坏条目，避免渲染出无标题、无链接的卡片
    return posts.filter(isValidPost)
  } catch (error) {
    console.error('加载文章列表失败:', error)
    return []
  }
}
