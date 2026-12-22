// Fences nested in lists or JSX like <Step> can be indented by any amount
const FENCE_OPEN = /^\s*(?:(?:[-*+]|\d+[.)])\s+|>\s?)*(`{3,}(?!.*`)|~{3,})/
const FENCE_CLOSE = /^[\s>]*(`{3,}|~{3,})\s*$/
// Matches `/path` attribute values first, because those are links and not code
const INLINE_CODE = /\b(?:href|src|img|logo)=\{?\s*`[^`]*`|(?<![\\`])(`+)(?!`)[^\n]*?(?<!`)\1(?!`)/g

function outsideFences(content: string, fn: (text: string) => string): string {
  const out: string[] = []
  let buffer: string[] = []
  let fence: string | undefined
  const flush = () => {
    if (buffer.length) out.push(fn(buffer.join('\n')))
    buffer = []
  }
  for (const line of content.split('\n')) {
    const marker = (fence ? FENCE_CLOSE : FENCE_OPEN).exec(line)?.[1]
    if (fence) {
      out.push(line)
      if (marker && marker[0] === fence[0] && marker.length >= fence.length) fence = undefined
    } else if (marker) {
      flush()
      out.push(line)
      fence = marker
    } else {
      buffer.push(line)
    }
  }
  flush()
  return out.join('\n')
}

function outsideInlineCode(text: string, fn: (text: string) => string): string {
  const spans: string[] = []
  const masked = text.replace(INLINE_CODE, (match, ticks?: string) => (ticks ? `\0${spans.push(match) - 1}\0` : match))
  return fn(masked).replace(/\0(\d+)\0/g, (_, i) => spans[Number(i)]!)
}

export function rewriteLinks(content: string, dest: string, protectedRoots: string[]): string {
  const skip = new Set([...protectedRoots.map((r) => r.split('/')[0]), 'snippets'])
  const target = (path: string) => (skip.has(path.split(/[/#?]/)[0]!) ? `/${path}` : `/${dest}/${path}`)

  return outsideFences(content, (text) =>
    outsideInlineCode(text, (prose) =>
      prose
        .replace(/(\bfrom\s+|\bimport\s+)(["'])\/snippets\//g, `$1$2/snippets/${dest}/`)
        .replace(/(\]\(\s*<?)\/(?!\/)([^)\s>]*)/g, (_, pre, path) => `${pre}${target(path)}`)
        .replace(/^(\s{0,3}\[[^\]]+\]:\s*<?)\/(?!\/)(\S*)/gm, (_, pre, path) => `${pre}${target(path)}`)
        .replace(/(\b(?:href|src|img|logo)=\{?\s*)(["'`])\/(?!\/)([^"'`]*)\2/g, (_, pre, q, path) => `${pre}${q}${target(path)}${q}`),
    ),
  )
}
