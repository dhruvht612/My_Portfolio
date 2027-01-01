import { useRef, useState } from 'react'
import { GripVertical } from 'lucide-react'

/** Reorder by dragging a handle with mouse or touch, or with the arrow keys while it is focused. */
export function useReorder(count, onMove) {
  const root = useRef(null)
  const [drag, setDrag] = useState(null)
  const indexAt = (e) => {
    let el = document.elementFromPoint(e.clientX, e.clientY)
    /* Up to this list's own item: an item can hold a list that reorders too. */
    while (el && el.parentElement !== root.current) el = el.parentElement
    return el?.dataset.i ? Number(el.dataset.i) : null
  }
  const item = (i) => ({ 'data-i': i, 'data-dragging': drag?.from === i || undefined, 'data-target': (drag && drag.over === i && drag.from !== i) || undefined })
  const grip = (i, name, content = <GripVertical />) => (
    <button
      type="button"
      className="icon-btn grip"
      aria-label={`Move ${name || 'item'}, position ${i + 1} of ${count}. Use the arrow keys.`}
      onPointerDown={(e) => { if (e.button) return; e.currentTarget.setPointerCapture(e.pointerId); setDrag({ from: i, over: i }) }}
      onPointerMove={(e) => { if (!drag) return; const over = indexAt(e); if (over !== null && over !== drag.over) setDrag({ ...drag, over }) }}
      onPointerUp={() => { if (drag && drag.over !== drag.from) onMove(drag.from, drag.over); setDrag(null) }}
      onPointerCancel={() => setDrag(null)}
      onKeyDown={(e) => {
        const to = i + ({ ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 }[e.key] ?? 0)
        if (to === i) return
        e.preventDefault()
        if (to < 0 || to >= count) return
        onMove(i, to)
        requestAnimationFrame(() => root.current?.querySelector(`:scope > [data-i="${to}"] .grip`)?.focus())
      }}
    >{content}</button>
  )
  return { root, item, grip }
}
