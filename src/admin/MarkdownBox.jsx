import { useRef } from 'react'
import { Bold, Code, Heading2, Italic, Link2, List, ListOrdered } from 'lucide-react'

const TOOLS = [
  ['Bold', Bold, '**', '**'], ['Italic', Italic, '_', '_'], ['Heading', Heading2, '## ', ''], ['Link', Link2, '[', '](https://)'],
  ['Code', Code, '`', '`'], ['Bulleted list', List, '- ', ''], ['Numbered list', ListOrdered, '1. ', ''],
]

/** A large text field with buttons that wrap the selection in Markdown. */
export default function MarkdownBox({ label, value, onChange }) {
  const box = useRef(null)
  const wrap = (before, after) => {
    const { selectionStart: from, selectionEnd: to } = box.current
    onChange(value.slice(0, from) + before + value.slice(from, to) + after + value.slice(to))
    requestAnimationFrame(() => {
      box.current?.focus()
      box.current?.setSelectionRange(from + before.length, to + before.length)
    })
  }
  return (
    <div className="field wide">
      <span id="markdown-label">{label}</span>
      <div className="md-tools" role="group" aria-label="Formatting">
        {TOOLS.map(([name, Icon, before, after]) => <button key={name} type="button" className="icon-btn" aria-label={name} title={name} onClick={() => wrap(before, after)}><Icon /></button>)}
      </div>
      <textarea ref={box} rows={18} aria-labelledby="markdown-label" value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  )
}
