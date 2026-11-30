import { useRef, type PointerEvent as RPointerEvent } from 'react'

/** SVG上のドラッグ（マウス・タッチ・ペン共通）。viewBox座標で値を返す */
export function useSvgDrag(onMove: (x: number, y: number) => void, vbW: number, vbH: number) {
  const dragging = useRef(false)
  const toLocal = (e: RPointerEvent<SVGElement>) => {
    const svg = (e.currentTarget as SVGElement).ownerSVGElement ?? (e.currentTarget as SVGSVGElement)
    const r = svg.getBoundingClientRect()
    return [((e.clientX - r.left) / r.width) * vbW, ((e.clientY - r.top) / r.height) * vbH] as const
  }
  return {
    onPointerDown: (e: RPointerEvent<SVGElement>) => {
      dragging.current = true
      ;(e.currentTarget as Element).setPointerCapture(e.pointerId)
      const [x, y] = toLocal(e)
      onMove(x, y)
    },
    onPointerMove: (e: RPointerEvent<SVGElement>) => {
      if (!dragging.current) return
      const [x, y] = toLocal(e)
      onMove(x, y)
    },
    onPointerUp: () => { dragging.current = false },
    onPointerCancel: () => { dragging.current = false },
  }
}
