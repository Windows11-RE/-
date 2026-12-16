/**
 * Markdown + LaTeX/KaTeX 渲染器
 * ----------------------------------------------------------------------------
 * 基于 markdown-it 扩展数学语法，支持 Markdown 与公式混排：
 * - 行内公式：$...$ 与 \(...\)
 * - 块级公式：$$...$$ 与 \[...\]
 * - 常见 Markdown 元素：标题、粗体/斜体/删除线、列表、引用、表格、链接、图片、
 *   行内代码、围栏代码块、分割线等（markdown-it 默认能力）
 * 公式通过 KaTeX 输出 HTML + MathML；非法公式不会抛错中断整篇渲染，而是显示 KaTeX 错误标记。
 */
import MarkdownIt from 'markdown-it'
import katex from 'katex'
import 'katex/dist/katex.min.css'

function escapeHtml(value = '') {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function renderKatex(tex, displayMode) {
  try {
    return katex.renderToString(tex, {
      displayMode,
      throwOnError: false,
      strict: 'ignore',
      output: 'htmlAndMathml',
      errorColor: '#cc0000'
    })
  } catch (error) {
    console.error('KaTeX 渲染失败:', error)
    return `<code class="math-error">${escapeHtml(tex)}</code>`
  }
}

/** 查找行内公式 $...$ 的结束位置；跳过转义 \$，排除价格为 $5 and $10 这类误判 */
function findInlineDollarClose(src, start) {
  for (let i = start; i < src.length; i++) {
    const ch = src[i]
    if (ch === '\n') return -1
    if (ch === '$') {
      // 转义的 \$ 不作为结束符
      if (src[i - 1] === '\\' && src[i - 2] !== '\\') continue
      const prev = src[i - 1]
      const next = src[i + 1]
      if (prev === undefined || /\s/.test(prev)) continue
      if (next !== undefined && /[0-9]/.test(next)) continue
      return i
    }
  }
  return -1
}

function mathInlineRule(state, silent) {
  const src = state.src
  const pos = state.pos
  const marker = src[pos]

  // $$...$$ 行内块级公式（display 样式）
  if (marker === '$' && src[pos + 1] === '$') {
    const end = src.indexOf('$$', pos + 2)
    if (end === -1) return false
    const content = src.slice(pos + 2, end)
    if (!content.trim() || content.includes('\n\n')) return false
    if (!silent) {
      const token = state.push('math_inline_display', 'math', 0)
      token.content = content.trim()
      token.markup = '$$'
    }
    state.pos = end + 2
    return true
  }

  // $...$ 行内公式
  if (marker === '$') {
    const nextChar = src[pos + 1]
    if (nextChar === undefined || /\s/.test(nextChar) || nextChar === '$') return false
    const end = findInlineDollarClose(src, pos + 1)
    if (end === -1) return false
    const content = src.slice(pos + 1, end)
    if (!content.trim()) return false
    if (!silent) {
      const token = state.push('math_inline', 'math', 0)
      token.content = content
      token.markup = '$'
    }
    state.pos = end + 1
    return true
  }

  // \(...\) 行内公式
  if (marker === '\\' && src[pos + 1] === '(') {
    const end = src.indexOf('\\)', pos + 2)
    if (end === -1) return false
    const content = src.slice(pos + 2, end)
    if (!content.trim() || content.includes('\n\n')) return false
    if (!silent) {
      const token = state.push('math_inline', 'math', 0)
      token.content = content
      token.markup = '\\('
    }
    state.pos = end + 2
    return true
  }

  return false
}

function mathBlockRule(state, startLine, endLine, silent) {
  if (state.sCount[startLine] - state.blkIndent >= 4) return false // 缩进代码块

  const firstPos = state.bMarks[startLine] + state.tShift[startLine]
  const firstMax = state.eMarks[startLine]
  const firstLine = state.src.slice(firstPos, firstMax)

  let open
  let close
  if (firstLine.startsWith('$$')) {
    open = '$$'
    close = '$$'
  } else if (firstLine.startsWith('\\[')) {
    open = '\\['
    close = '\\]'
  } else {
    return false
  }

  const rest = firstLine.slice(open.length)
  let content = ''
  let nextLine = startLine + 1

  const closeOnFirst = rest.indexOf(close)
  if (closeOnFirst !== -1) {
    const after = rest.slice(closeOnFirst + close.length)
    // 同一行闭合后还有正文时交给段落/行内规则处理（例如 $$x$$ 后面接文字）
    if (after.trim() !== '') return false
    content = rest.slice(0, closeOnFirst)
  } else {
    const lines = [rest]
    let found = false
    for (let lineNo = startLine + 1; lineNo < endLine; lineNo++) {
      const pos = state.bMarks[lineNo] + state.tShift[lineNo]
      const max = state.eMarks[lineNo]
      const text = state.src.slice(pos, max)
      const closeIdx = text.indexOf(close)
      if (closeIdx !== -1) {
        if (text.slice(closeIdx + close.length).trim() !== '') return false
        lines.push(text.slice(0, closeIdx))
        found = true
        nextLine = lineNo + 1
        break
      }
      lines.push(text)
    }
    if (!found) return false
    content = lines.join('\n')
  }

  if (!content.trim()) return false
  if (silent) return true

  const token = state.push('math_block', 'math', 0)
  token.block = true
  token.content = content.trim()
  token.markup = open
  token.map = [startLine, nextLine]
  state.line = nextLine
  return true
}

function createMarkdownRenderer() {
  const md = new MarkdownIt({
    html: true, // 允许内嵌 HTML，便于与既有内容格式混排
    linkify: true,
    breaks: true, // 单个换行即换行，更符合中文写作习惯
    typographer: false
  })

  md.inline.ruler.before('escape', 'math_inline', mathInlineRule)
  md.block.ruler.before('fence', 'math_block', mathBlockRule, {
    alt: ['paragraph', 'reference', 'blockquote', 'list']
  })

  md.renderer.rules.math_inline = (tokens, idx) => renderKatex(tokens[idx].content, false)
  md.renderer.rules.math_inline_display = (tokens, idx) => renderKatex(tokens[idx].content, true)
  md.renderer.rules.math_block = (tokens, idx) =>
    `<div class="math-block">${renderKatex(tokens[idx].content, true)}</div>\n`

  return md
}

const md = createMarkdownRenderer()

/**
 * 将 Markdown + LaTeX 源文本渲染为 HTML。
 * 行内公式 $...$ / \(...\) 使用行内样式，$$...$$ / \[...\] 使用独立块级样式。
 */
export function renderMarkdown(source = '') {
  if (!source || !String(source).trim()) return ''
  return md.render(String(source))
}

export default md
