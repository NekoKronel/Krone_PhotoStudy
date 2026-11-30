import { useEffect, useRef, useState } from 'react'
import { getImage } from '../lib/imageStore'

const W = 900, H = 600 // 3:2
const tones = [['#111111', '黒'], ['#555555', '暗い灰'], ['#999999', '明るい灰'], ['#ffffff', '白（消しゴム）']] as const

/** サムネイル（ラフ）用の簡易キャンバス。明暗3〜4階調で描く想定 */
export function SketchCanvas({ initial, onSave, onCancel }: { initial?: string; onSave: (dataUrl: string) => void; onCancel: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const [color, setColor] = useState<string>(tones[0][0])
  const [size, setSize] = useState(10)
  const [grid, setGrid] = useState(true)
  const [fill, setFill] = useState(false)
  const history = useRef<ImageData[]>([])
  const drawing = useRef<{ x: number; y: number } | null>(null)

  useEffect(() => {
    const ctx = ref.current!.getContext('2d')!
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, W, H)
    if (initial) getImage(initial).then((src) => { if (!src) return; const img = new Image(); img.onload = () => ctx.drawImage(img, 0, 0, W, H); img.src = src })
  }, [initial])

  const pos = (e: React.PointerEvent) => { const r = ref.current!.getBoundingClientRect(); return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H } }
  const snapshot = () => { const ctx = ref.current!.getContext('2d')!; history.current.push(ctx.getImageData(0, 0, W, H)); if (history.current.length > 25) history.current.shift() }

  return (
    <div className="sketch">
      <div className="sketch-tools">
        {tones.map(([c, l]) => <button key={c} type="button" className={`swatch ${color === c ? 'on' : ''}`} style={{ background: c, border: '1px solid #888' }} aria-label={l} title={l} onClick={() => setColor(c)} />)}
        <label className="ctrl" style={{ minWidth: 120 }}><span className="ctrl-row small"><span>太さ</span><span>{size}</span></span><input type="range" min={2} max={80} value={size} onChange={(e) => setSize(+e.target.value)} /></label>
        <label className="check"><input type="checkbox" checked={fill} onChange={(e) => setFill(e.target.checked)} /> 面で塗る（範囲を囲む）</label>
        <label className="check"><input type="checkbox" checked={grid} onChange={(e) => setGrid(e.target.checked)} /> 三分割グリッド</label>
      </div>
      <div className="stage sketch-stage">
        <canvas ref={ref} width={W} height={H} aria-label="ラフスケッチ用キャンバス"
          onPointerDown={(e) => { snapshot(); (e.target as Element).setPointerCapture(e.pointerId); const p = pos(e); drawing.current = p; const ctx = ref.current!.getContext('2d')!; ctx.beginPath(); ctx.moveTo(p.x, p.y); if (!fill) { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(p.x, p.y, size / 2, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.moveTo(p.x, p.y) } }}
          onPointerMove={(e) => { if (!drawing.current) return; const p = pos(e); const ctx = ref.current!.getContext('2d')!; if (fill) { ctx.lineTo(p.x, p.y) } else { ctx.strokeStyle = color; ctx.lineWidth = size; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.lineTo(p.x, p.y); ctx.stroke(); ctx.beginPath(); ctx.moveTo(p.x, p.y) } }}
          onPointerUp={() => { if (fill && drawing.current) { const ctx = ref.current!.getContext('2d')!; ctx.closePath(); ctx.fillStyle = color; ctx.fill() } drawing.current = null }}
        />
        {grid && <svg viewBox="0 0 3 3" preserveAspectRatio="none" className="sketch-grid" aria-hidden><path d="M1,0V3M2,0V3M0,1H3M0,2H3" stroke="#e05050" strokeWidth={0.008} fill="none" /></svg>}
      </div>
      <div className="btn-row">
        <button type="button" className="btn ghost small" onClick={() => { const h = history.current.pop(); if (h) ref.current!.getContext('2d')!.putImageData(h, 0, 0) }}>元に戻す</button>
        <button type="button" className="btn ghost small" onClick={() => { snapshot(); const ctx = ref.current!.getContext('2d')!; ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H) }}>全部消す</button>
        <span style={{ flex: 1 }} />
        <button type="button" className="btn ghost small" onClick={onCancel}>キャンセル</button>
        <button type="button" className="btn small" onClick={() => onSave(ref.current!.toDataURL('image/png'))}>スケッチを保存</button>
      </div>
      <p className="muted small">コツ：まず「面で塗る」で大きな明暗の塊（空・地面・主役）を3〜4階調で置き、細部は描かない。小さく素早く、何案も描くのがサムネイルの基本です。</p>
    </div>
  )
}
