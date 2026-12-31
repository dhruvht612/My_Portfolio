import { useLayoutEffect, useRef, useState } from 'react'

/** [ref, width in pixels], kept up to date. */
export function useWidth() {
  const box = useRef(null)
  const [width, setWidth] = useState(0)
  useLayoutEffect(() => {
    const measure = () => setWidth(box.current.clientWidth)
    measure()
    const seen = new ResizeObserver(measure)
    seen.observe(box.current)
    return () => seen.disconnect()
  }, [])
  return [box, width]
}
