import { useEffect, useMemo, useRef, useState, type PointerEvent as RPE } from 'react'
import { GH, GW } from '../../lib/analyze'
import type { Decomposition, Finding, Shape } from '../../lib/decompose'
import { layerById, type MapView } from '../../data/studio'

const VW = 1000

/** 分析用の背景画像（グレースケール・3階調・パレット・奥行き・視線ヒートマップなど）を作る */
export function renderMap(px: ImageData, map: MapView, d: Decomposition): ImageData {
  const out = new ImageData(new Uint8ClampedArray(px.data), px.width, px.height)
  const o = out.data, w = px.width, h = px.height
  const pal = d.palette.map((p) => p.rgb)
  const depthCol: [number, number, number][] = [[240, 150, 60], [80, 190, 110], [90, 140, 230]]
  for (let i = 0; i < o.length; i += 4) {
    const r = o[i], g = o[i + 1], b = o[i + 2], y = 0.2126 * r + 0.7152 * g + 0.0722 * b
    const p = i / 4, x = p % w, yy = Math.floor(p / w)
    const cell = Math.min(GH - 1, Math.floor((yy / h) * GH)) * GW + Math.min(GW - 1, Math.floor((x / w) * GW))
    if (map === 'gray') { o[i] = o[i + 1] = o[i + 2] = y }
    else if (map === 'tone3') { o[i] = o[i + 1] = o[i + 2] = y < 84 ? 28 : y < 168 ? 128 : 236 }
    else if (map === 'dim') { o[i] = r * 0.45 + y * 0.2; o[i + 1] = g * 0.45 + y * 0.2; o[i + 2] = b * 0.45 + y * 0.2 }
    else if (map === 'palette' && pal.length) {
      let bi = 0, bd = Infinity
      pal.forEach((c, k) => { const dd = (c[0] - r) ** 2 + (c[1] - g) ** 2 + (c[2] - b) ** 2; if (dd < bd) { bd = dd; bi = k } })
      o[i] = pal[bi][0]; o[i + 1] = pal[bi][1]; o[i + 2] = pal[bi][2]
    } else if (map === 'depth') {
      const c = depthCol[Number(d.depth[cell] ?? 1)]
      o[i] = y * 0.5 + c[0] * 0.5; o[i + 1] = y * 0.5 + c[1] * 0.5; o[i + 2] = y * 0.5 + c[2] * 0.5
    } else if (map === 'heat') {
      const v = d.saliency[cell] ?? 0
      o[i] = y * 0.45 + 255 * v * 0.55; o[i + 1] = y * 0.45 + (200 - 200 * v) * v * 0.55; o[i + 2] = y * 0.45
    }
  }
  return out
}

/** 黄金螺旋（近似）。矩形を 1/φ で分割しながら、各区画に四分円弧を描く */
function spiralPath(W: number, H: number, flip = 0) {
  const phi = 1.618
  let x = 0, y = 0, w = W, h = H
  let path = ''
  for (let k = 0; k < 9; k++) {
    const dir = k % 4
    if (dir === 0) { const s = w / phi; path += `${k ? 'L' : 'M'}${x},${y + h} A${s},${h} 0 0 1 ${x + s},${y}`; x += s; w -= s }
    else if (dir === 1) { const s = h / phi; path += ` A${w},${s} 0 0 1 ${x + w},${y + s}`; y += s; h -= s }
    else if (dir === 2) { const s = w / phi; path += ` A${s},${h} 0 0 1 ${x + w - s},${y + h}`; w -= s }
    else { const s = h / phi; path += ` A${w},${s} 0 0 1 ${x},${y + h - s}`; h -= s }
  }
  const sx = flip & 1 ? -1 : 1, sy = flip & 2 ? -1 : 1
  return { d: path, transform: `translate(${sx < 0 ? W : 0},${sy < 0 ? H : 0}) scale(${sx},${sy})` }
}

function Label({ x, y, text, color }: { x: number; y: number; text: string; color: string }) {
  return <text x={x} y={y} className="ov-label" fill="#fff" stroke={color}>{text}</text>
}

/** 所見の図形を SVG に描く（座標は 0..1 → viewBox） */
export function ShapeSvg({ s, H, color, depthLabels = false }: { s: Shape; H: number; color: string; depthLabels?: boolean }) {
  const X = (v: number) => v * VW, Y = (v: number) => v * H, m = Math.min(VW, H)
  switch (s.t) {
    case 'line': return <g><line x1={X(s.x1)} y1={Y(s.y1)} x2={X(s.x2)} y2={Y(s.y2)} stroke={color} strokeDasharray={s.dash ? '10 7' : undefined} className="ov-stroke" />{s.label && <Label x={X(s.x2) - 8} y={Y(s.y2) - 8} text={s.label} color={color} />}</g>
    case 'arrow': {
      const dx = X(s.x2) - X(s.x1), dy = Y(s.y2) - Y(s.y1), L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, a = 18
      const p1 = `${X(s.x2)},${Y(s.y2)} ${X(s.x2) - ux * a - uy * a * 0.55},${Y(s.y2) - uy * a + ux * a * 0.55} ${X(s.x2) - ux * a + uy * a * 0.55},${Y(s.y2) - uy * a - ux * a * 0.55}`
      return <g><line x1={X(s.x1)} y1={Y(s.y1)} x2={X(s.x2) - ux * a * 0.6} y2={Y(s.y2) - uy * a * 0.6} stroke={color} className="ov-stroke thick" /><polygon points={p1} fill={color} />{s.label && <Label x={X(s.x1) + 6} y={Y(s.y1) - 8} text={s.label} color={color} />}</g>
    }
    case 'circle': return <g><circle cx={X(s.x)} cy={Y(s.y)} r={s.r * m} fill="none" stroke={color} className="ov-stroke thick" />{s.label && <Label x={X(s.x) + s.r * m * 0.75} y={Y(s.y) - s.r * m * 0.75} text={s.label} color={color} />}</g>
    case 'rect': return <g><rect x={X(s.x)} y={Y(s.y)} width={X(s.w)} height={Y(s.h)} fill={color} fillOpacity={0.08} stroke={color} strokeDasharray="8 6" className="ov-stroke" />{s.label && <Label x={X(s.x) + 6} y={Y(s.y) + 24} text={s.label} color={color} />}</g>
    case 'poly': return <g><polygon points={s.pts.map(([x, y]) => `${X(x)},${Y(y)}`).join(' ')} fill={color} fillOpacity={0.1} stroke={color} className="ov-stroke thick" />{s.label && <Label x={X(s.pts[0][0]) + 8} y={Y(s.pts[0][1]) - 8} text={s.label} color={color} />}</g>
    case 'point': {
      const num = s.label && /^\d$/.test(s.label)
      return <g><circle cx={X(s.x)} cy={Y(s.y)} r={num ? 17 : 9} fill={color} stroke="#fff" strokeWidth={2.5} />{s.label && (num ? <text x={X(s.x)} y={Y(s.y) + 7} textAnchor="middle" className="ov-num">{s.label}</text> : <Label x={X(s.x) + 13} y={Y(s.y) - 10} text={s.label} color={color} />)}</g>
    }
    case 'swatch': return <rect x={X(s.x) - 15} y={Y(s.y) + 14} width={30} height={30} rx={5} fill={`rgb(${s.rgb.join(',')})`} stroke="#fff" strokeWidth={3} />
    case 'cells': {
      const cw = VW / GW, ch = H / GH
      const fill = depthLabels ? ({ 前景: '#f0963c', 中景: '#50be6e', 背景: '#5a8ce6' } as Record<string, string>)[s.label ?? ''] ?? color : color
      const rects: React.ReactNode[] = []
      for (let y = 0; y < GH; y++) {
        let x = 0
        while (x < GW) {
          if (s.mask[y * GW + x] !== '1') { x++; continue }
          let e = x; while (e < GW && s.mask[y * GW + e] === '1') e++
          rects.push(<rect key={`${y}-${x}`} x={x * cw} y={y * ch} width={(e - x) * cw} height={ch} />)
          x = e
        }
      }
      return <g fill={fill} fillOpacity={depthLabels ? 0.2 : 0.3}>{rects}</g>
    }
    case 'grid': {
      const g = s.kind, st = { stroke: color, className: 'ov-stroke', fill: 'none' }
      if (g === 'thirds') return <path d={`M${VW / 3},0V${H}M${(2 * VW) / 3},0V${H}M0,${H / 3}H${VW}M0,${(2 * H) / 3}H${VW}`} strokeDasharray="10 7" {...st} />
      if (g === 'golden') { const p = 0.382; return <path d={`M${VW * p},0V${H}M${VW * (1 - p)},0V${H}M0,${H * p}H${VW}M0,${H * (1 - p)}H${VW}`} strokeDasharray="4 6" {...st} /> }
      if (g === 'center') return <g {...st}><path d={`M${VW / 2},0V${H}M0,${H / 2}H${VW}`} strokeDasharray="10 7" /><circle cx={VW / 2} cy={H / 2} r={m * 0.12} /></g>
      if (g === 'diagonal') return <path d={`M0,0L${VW},${H}M${VW},0L0,${H}`} strokeDasharray="10 7" {...st} />
      const sp = spiralPath(VW, H, s.flip)
      return <path d={sp.d} transform={sp.transform} {...st} strokeOpacity={0.8} />
    }
  }
}

function distToShape(s: Shape, px: number, py: number, H: number) {
  const X = (v: number) => v * VW, Y = (v: number) => v * H
  const seg = (x1: number, y1: number, x2: number, y2: number) => { const dx = x2 - x1, dy = y2 - y1, L = dx * dx + dy * dy || 1; const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / L)); return Math.hypot(px - x1 - t * dx, py - y1 - t * dy) }
  switch (s.t) {
    case 'line': case 'arrow': return seg(X(s.x1), Y(s.y1), X(s.x2), Y(s.y2))
    case 'circle': return Math.abs(Math.hypot(px - X(s.x), py - Y(s.y)) - s.r * Math.min(VW, H)) * 0.8
    case 'point': case 'swatch': return Math.hypot(px - X(s.x), py - Y(s.y)) * 0.7
    case 'rect': return px >= X(s.x) && px <= X(s.x + s.w) && py >= Y(s.y) && py <= Y(s.y + s.h) ? 30 : Infinity
    case 'poly': return Math.min(...s.pts.map(([x, y], i) => { const [x2, y2] = s.pts[(i + 1) % s.pts.length]; return seg(X(x), Y(y), X(x2), Y(y2)) }))
    case 'cells': { const cx = Math.floor((px / VW) * GW), cy = Math.floor((py / H) * GH); return s.mask[cy * GW + cx] === '1' ? 45 : Infinity }
    default: return Infinity
  }
}

/** 画像上で、クリックした位置に最も近い所見 */
export function hitTest(findings: Finding[], x: number, y: number, H: number): Finding | undefined {
  let best: Finding | undefined, bd = 40
  for (const f of findings) for (const s of f.shapes) { const dd = distToShape(s, x, y, H); if (dd < bd) { bd = dd; best = f } }
  return best
}

interface Props {
  src: string
  pixels: ImageData | null
  result: Decomposition
  map: MapView
  findings: Finding[]
  selected?: string
  onSelect?: (id: string | undefined) => void
  showOverlay: boolean
  compare: boolean
  alt: string
  small?: boolean
}

/** 画像表示エリア：拡大・縮小・移動、分析レイヤーの重ね表示、元画像との比較 */
export function Viewer({ src, pixels, result, map, findings, selected, onSelect, showOverlay, compare, alt, small }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const box = useRef<HTMLDivElement>(null)
  const [z, setZ] = useState({ s: 1, x: 0, y: 0 })
  const [split, setSplit] = useState(50)
  const ptrs = useRef(new Map<number, { x: number; y: number }>())
  const drag = useRef<{ x: number; y: number; zx: number; zy: number; moved: boolean; pinch?: { d: number; s: number } } | null>(null)
  const H = (VW * result.h) / result.w

  useEffect(() => {
    const c = canvas.current
    if (!c || !pixels) return
    c.width = pixels.width; c.height = pixels.height
    c.getContext('2d')!.putImageData(map === 'photo' ? pixels : renderMap(pixels, map, result), 0, 0)
  }, [pixels, map, result])

  // 画像は欄の横幅いっぱい（倍率1＝幅に合わせる）で表示し、欄の高さ（画面に収まる高さ）からはみ出す分は
  // 欄の中で上下に動かして見る。縦長の画像を縮めすぎないため。
  const [bs, setBs] = useState({ w: 0, h: 0 })
  useEffect(() => {
    const el = box.current; if (!el) return
    const ro = new ResizeObserver(() => setBs({ w: el.clientWidth, h: el.clientHeight }))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const ratio = result.h / result.w
  const minScale = (W: number, Hh: number) => Math.min(1, Hh / Math.max(1, W * ratio)) // 画像全体が収まる倍率
  const clampZ = (s: number, x: number, y: number) => {
    const el = box.current; if (!el) return { s, x, y }
    const W = el.clientWidth, Hh = el.clientHeight
    s = Math.max(minScale(W, Hh), Math.min(6, s))
    const cw = W * s, ch = W * ratio * s
    return { s, x: cw <= W ? (W - cw) / 2 : Math.min(0, Math.max(W - cw, x)), y: ch <= Hh ? (Hh - ch) / 2 : Math.min(0, Math.max(Hh - ch, y)) }
  }
  useEffect(() => { setZ((p) => clampZ(p.s, p.x, p.y)) }, [bs.w, bs.h]) // eslint-disable-line react-hooks/exhaustive-deps
  // 最初の表示：PCは横幅に合わせる（大きく見せる）。スマホ・タブレットは欄が低いので画像全体が見える倍率にする
  const fitted = useRef<string>('')
  useEffect(() => {
    if (!bs.w || fitted.current === src) return
    fitted.current = src
    setZ(clampZ(window.matchMedia('(max-width: 1000px)').matches ? 0 : 1, 0, 0))
  }, [bs.w, src]) // eslint-disable-line react-hooks/exhaustive-deps
  const zoomAt = (factor: number, cx?: number, cy?: number) => setZ((p) => {
    const el = box.current; if (!el) return p
    const ox = cx ?? el.clientWidth / 2, oy = cy ?? el.clientHeight / 2
    const s = Math.max(minScale(el.clientWidth, el.clientHeight), Math.min(6, p.s * factor))
    return clampZ(s, ox - ((ox - p.x) * s) / p.s, oy - ((oy - p.y) * s) / p.s)
  })
  const zr = useRef(z); zr.current = z
  const pannable = bs.w > 0 && (bs.w * ratio * z.s > bs.h + 1 || z.s > 1.001)

  useEffect(() => {
    const el = box.current; if (!el) return
    const onWheel = (e: WheelEvent) => {
      const r = el.getBoundingClientRect()
      if (e.ctrlKey || e.metaKey) { e.preventDefault(); zoomAt(e.deltaY < 0 ? 1.15 : 1 / 1.15, e.clientX - r.left, e.clientY - r.top); return }
      // カーソルが画像の上にあるときは、ホイールで画像を動かす。端まで来たらページのスクロールに任せる
      const p = zr.current
      const dy = e.deltaMode === 1 ? e.deltaY * 32 : e.deltaY, dx = e.deltaMode === 1 ? e.deltaX * 32 : e.deltaX
      const n = clampZ(p.s, p.x - dx, p.y - dy)
      if (Math.abs(n.x - p.x) < 0.5 && Math.abs(n.y - p.y) < 0.5) return
      e.preventDefault()
      setZ(n)
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  })

  const down = (e: RPE) => {
    ptrs.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    const ps = [...ptrs.current.values()]
    drag.current = { x: e.clientX, y: e.clientY, zx: z.x, zy: z.y, moved: false, pinch: ps.length === 2 ? { d: Math.hypot(ps[0].x - ps[1].x, ps[0].y - ps[1].y), s: z.s } : undefined }
  }
  const move = (e: RPE) => {
    if (!ptrs.current.has(e.pointerId) || !drag.current) return
    ptrs.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    const d = drag.current, ps = [...ptrs.current.values()]
    if (ps.length === 2 && d.pinch) {
      const nd = Math.hypot(ps[0].x - ps[1].x, ps[0].y - ps[1].y), r = box.current!.getBoundingClientRect()
      const cx = (ps[0].x + ps[1].x) / 2 - r.left, cy = (ps[0].y + ps[1].y) / 2 - r.top
      setZ((p) => clampZ((d.pinch!.s * nd) / d.pinch!.d, cx - ((cx - p.x) * ((d.pinch!.s * nd) / d.pinch!.d)) / p.s, cy - ((cy - p.y) * ((d.pinch!.s * nd) / d.pinch!.d)) / p.s))
      d.moved = true
      return
    }
    const dx = e.clientX - d.x, dy = e.clientY - d.y
    if (Math.hypot(dx, dy) > 5) d.moved = true
    if (d.moved && pannable) setZ((p) => clampZ(p.s, d.zx + dx, d.zy + dy))
  }
  const up = (e: RPE) => {
    const d = drag.current
    ptrs.current.delete(e.pointerId)
    if (ptrs.current.size === 0) drag.current = null
    if (!d || d.moved || !onSelect || !showOverlay) return
    const r = box.current!.getBoundingClientRect()
    const fx = ((e.clientX - r.left - z.x) / z.s / r.width) * VW, fy = ((e.clientY - r.top - z.y) / z.s / (r.width * ratio)) * H
    onSelect(hitTest(findings, fx, fy, H)?.id)
  }
  const contentH = bs.w * ratio * z.s
  const overflowY = bs.h > 0 && contentH > bs.h + 1

  const drawn = useMemo(() => findings.map((f) => ({ f, color: layerById[f.layer].color })), [findings])
  const sel = drawn.filter((x) => x.f.id === selected)
  const rest = drawn.filter((x) => x.f.id !== selected)

  return (
    <div className={`viewer ${small ? 'small' : ''}`}>
      {/* 欄の高さは --viewer-max-h（画面に収まる高さ）まで。画像は横幅いっぱいに表示し、はみ出す分は欄の中で動かす */}
      <div className="viewer-stage">
      <div ref={box} className="viewer-box" style={{ aspectRatio: `${result.w} / ${result.h}`, maxHeight: 'var(--viewer-max-h, none)', cursor: pannable ? 'grab' : onSelect ? 'crosshair' : 'default' }}
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} role="img" aria-label={alt}>
        <div className="viewer-inner" style={{ aspectRatio: `${result.w} / ${result.h}`, transform: `translate(${z.x}px, ${z.y}px) scale(${z.s})` }}>
          <img src={src} alt="" draggable={false} referrerPolicy="no-referrer" />
          <div className="viewer-top" style={compare ? { clipPath: `inset(0 0 0 ${split}%)` } : undefined}>
            <canvas ref={canvas} />
            {showOverlay && (
              <svg viewBox={`0 0 ${VW} ${H}`} className="viewer-svg" aria-hidden>
                {/* 領域（セル）の塗りは画面を覆いやすいので、選んだ所見だけに表示する */}
                {rest.map(({ f, color }) => <g key={f.id} opacity={selected ? 0.22 : 0.9}>{f.shapes.filter((s) => s.t !== 'cells').map((s, i) => <ShapeSvg key={i} s={s} H={H} color={color} depthLabels={f.layer === 'depth'} />)}</g>)}
                {sel.map(({ f, color }) => <g key={f.id} className="ov-selected">{f.shapes.map((s, i) => <ShapeSvg key={i} s={s} H={H} color={color} depthLabels={f.layer === 'depth'} />)}</g>)}
              </svg>
            )}
          </div>
          {compare && <div className="viewer-split" style={{ left: `${split}%` }}><span>元画像｜分析</span></div>}
        </div>
      </div>
      {/* 拡大・縮小は画像の右上に重ね、スクロール位置に関係なく常に操作できるようにする */}
      {overflowY && (
        <>
          <div className="pan-bar" aria-hidden><span style={{ top: `${(-z.y / contentH) * 100}%`, height: `${(bs.h / contentH) * 100}%` }} /></div>
          {!small && <span className="pan-hint">ホイール・ドラッグで上下に移動</span>}
        </>
      )}
      {!small && (
        <div className="zoom-tools" role="group" aria-label="拡大・縮小">
          <button type="button" onClick={() => zoomAt(1 / 1.4)} disabled={z.s <= minScale(bs.w, bs.h) + 0.001} aria-label="縮小">－</button>
          <span aria-live="polite">{Math.round(z.s * 100)}%</span>
          <button type="button" onClick={() => zoomAt(1.4)} disabled={z.s >= 6} aria-label="拡大">＋</button>
          <button type="button" onClick={() => setZ(clampZ(1, 0, 0))} disabled={Math.abs(z.s - 1) < 0.001 && z.x === 0} aria-label="横幅に合わせる">幅</button>
          <button type="button" onClick={() => setZ(clampZ(0, 0, 0))} disabled={z.s <= minScale(bs.w, bs.h) + 0.001} aria-label="画像全体を表示">全体</button>
        </div>
      )}
      </div>
      <div className="viewer-tools">
        {compare && <label className="split-range small">比較位置 <input type="range" min={0} max={100} value={split} onChange={(e) => setSplit(Number(e.target.value))} aria-label="元画像と分析結果の境目" /></label>}
      </div>
    </div>
  )
}
