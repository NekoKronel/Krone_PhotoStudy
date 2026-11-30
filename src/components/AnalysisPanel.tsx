import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { analyzePixels, autoChecks, GH, GW, loadImageData, type Analysis } from '../lib/analyze'
import { photoAdvice, type Advice } from '../lib/advice'
import { useImage } from '../lib/imageStore'
import type { ShootPlan } from '../lib/store'
import { techniqueById } from '../data'

type View = 'photo' | 'gray' | 'tone3' | 'heat'
const views: [View, string][] = [['photo', '写真'], ['gray', 'グレースケール'], ['tone3', '3階調'], ['heat', '視線ヒートマップ']]

export function AdviceList({ items }: { items: Advice[] }) {
  if (!items.length) return <p className="muted small">特に指摘はありません。</p>
  return (
    <ul className="advice">
      {items.map((a, i) => (
        <li key={i} className={a.level}>
          <span className="mark" aria-hidden>{a.level === 'good' ? '◯' : a.level === 'warn' ? '△' : '💡'}</span>
          <span>{a.text}{a.techniqueId && techniqueById[a.techniqueId] && <> <Link className="small" to={`/technique/${a.techniqueId}`}>→ {techniqueById[a.techniqueId].name}</Link></>}</span>
        </li>
      ))}
    </ul>
  )
}

export function AnalysisPanel({ imageRef, plan, onApply }: { imageRef?: string; plan?: ShootPlan; onApply?: (checks: Record<string, boolean>, reasons: Record<string, string>) => void }) {
  const src = useImage(imageRef)
  const [a, setA] = useState<Analysis | null>(null)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const [view, setView] = useState<View>('photo')
  const [grid, setGrid] = useState<'none' | 'thirds' | 'golden'>('thirds')
  const [applied, setApplied] = useState(false)
  const pix = useRef<ImageData | null>(null)
  const canvas = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    setA(null); setErr(''); setApplied(false)
    if (!src) return
    let live = true
    setBusy(true)
    // 描画をブロックしないよう、次のフレームで解析する
    const t = setTimeout(async () => {
      try { const d = await loadImageData(src); if (!live) return; pix.current = d; setA(analyzePixels(d)) } catch (e) { if (live) setErr((e as Error).message) }
      if (live) setBusy(false)
    }, 30)
    return () => { live = false; clearTimeout(t) }
  }, [src])

  useEffect(() => {
    const c = canvas.current, d = pix.current
    if (!c || !d || !a) return
    c.width = d.width; c.height = d.height
    const ctx = c.getContext('2d')!
    const out = new ImageData(new Uint8ClampedArray(d.data), d.width, d.height)
    if (view === 'gray' || view === 'tone3') {
      for (let i = 0; i < out.data.length; i += 4) {
        let y = 0.2126 * out.data[i] + 0.7152 * out.data[i + 1] + 0.0722 * out.data[i + 2]
        if (view === 'tone3') y = y < 85 ? 30 : y < 170 ? 128 : 235
        out.data[i] = out.data[i + 1] = out.data[i + 2] = y
      }
    }
    ctx.putImageData(out, 0, 0)
    if (view === 'heat') {
      const cw = d.width / GW, ch = d.height / GH
      a.saliencyGrid.forEach((v, i) => { ctx.fillStyle = `rgba(255,${Math.round(200 - v * 200)},0,${(v * 0.6).toFixed(3)})`; ctx.fillRect((i % GW) * cw, Math.floor(i / GW) * ch, cw + 0.5, ch + 0.5) })
    }
  }, [a, view])

  if (!imageRef) return null
  if (err) return <div className="card warn"><p>{err}</p></div>
  if (busy || !a) return <div className="card"><p className="muted">画像を分析しています…</p></div>

  const auto = autoChecks(a)
  const advice = photoAdvice(a, plan)
  const W = a.width, H = a.height, phi = 0.382

  return (
    <div className="analysis">
      <div className="analysis-view">
        <div className="seg" role="tablist" aria-label="表示">{views.map(([k, l]) => <button key={k} role="tab" aria-selected={view === k} className={view === k ? 'active' : ''} onClick={() => setView(k)}>{l}</button>)}</div>
        <div className="analysis-img">
          <canvas ref={canvas} aria-label="分析中の写真" />
          <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden>
            {grid === 'thirds' && <path d={`M${W / 3},0V${H}M${(2 * W) / 3},0V${H}M0,${H / 3}H${W}M0,${(2 * H) / 3}H${W}`} stroke="rgba(255,255,255,.8)" strokeDasharray="6 4" strokeWidth={Math.max(1, W / 400)} fill="none" />}
            {grid === 'golden' && <path d={`M${W * phi},0V${H}M${W * (1 - phi)},0V${H}M0,${H * phi}H${W}M0,${H * (1 - phi)}H${W}`} stroke="rgba(255,215,100,.9)" strokeDasharray="6 4" strokeWidth={Math.max(1, W / 400)} fill="none" />}
            <circle cx={a.focus.x * W} cy={a.focus.y * H} r={Math.min(W, H) * 0.06} fill="none" stroke="#ff3b3b" strokeWidth={Math.max(2, W / 200)} />
            <circle cx={a.focus.x * W} cy={a.focus.y * H} r={Math.max(2, W / 150)} fill="#ff3b3b" />
          </svg>
        </div>
        <div className="toggle-row small">
          <span className="muted">ガイド：</span>
          {([['none', 'なし'], ['thirds', '三分割'], ['golden', '黄金比']] as const).map(([k, l]) => <label key={k} className="check"><input type="radio" name="grid" checked={grid === k} onChange={() => setGrid(k)} /> {l}</label>)}
        </div>
        <p className="muted small">赤い円：明暗・色の差やエッジから推定した「視線が集まりやすい場所」（{a.focusZone}）。人物の顔を認識しているわけではありません。</p>
      </div>

      <div className="analysis-data">
        <section>
          <h3>明暗</h3>
          <svg viewBox="0 0 64 24" className="histo" preserveAspectRatio="none" aria-label="輝度ヒストグラム">
            {a.histogram.map((v, i) => <rect key={i} x={i} y={24 - v * 22} width={1} height={v * 22} fill={i < 2 && a.clipLow > 0.05 ? '#d9534f' : i > 61 && a.clipHigh > 0.01 ? '#d9534f' : 'var(--brand-2)'} />)}
          </svg>
          <ul className="metrics">
            <li><span>全体の明るさ</span><strong>{Math.round(a.meanLuma * 100)}（{a.key}）</strong></li>
            <li><span>コントラスト</span><strong>{Math.round(a.stdLuma * 100)}</strong></li>
            <li><span>白飛び／黒つぶれ</span><strong>{(a.clipHigh * 100).toFixed(1)}% ／ {(a.clipLow * 100).toFixed(1)}%</strong></li>
            <li><span>水平の傾き</span><strong>{a.tilt === null ? '判定できる直線なし' : Math.abs(a.tilt) < 0.75 ? `ほぼ水平（${a.tilt.toFixed(1)}°）` : `${Math.abs(a.tilt).toFixed(1)}° ${a.tilt > 0 ? '右下がり' : '右上がり'}`}</strong></li>
          </ul>
        </section>
        <section>
          <h3>色</h3>
          <div className="ratio-bar" aria-label="主要色の面積比">{a.clusters.map((c, i) => <span key={i} title={`${Math.round(c.share * 100)}%`} style={{ background: `rgb(${c.rgb.join(',')})`, flex: c.share }} />)}</div>
          <ul className="metrics">
            <li><span>色の系統</span><strong>約{a.colorGroups}系統（{a.harmony}）</strong></li>
            <li><span>暖色／寒色</span><strong>{Math.round(a.warmRatio * 100)}% ／ {Math.round(a.coolRatio * 100)}%</strong></li>
            <li><span>平均の彩度</span><strong>{Math.round(a.satMean * 100)}%</strong></li>
            <li><span>アクセントカラー</span><strong>{a.accent ? <span className="mini-sw" style={{ background: `rgb(${a.accent.rgb.join(',')})`, width: 16, height: 16 }} /> : 'なし'}</strong></li>
          </ul>
        </section>
        <section>
          <h3>撮影アドバイス</h3>
          <AdviceList items={advice} />
        </section>
        {onApply && (
          <section>
            <h3>チェックリストの自動判定（推定）</h3>
            <ul className="auto-list small">{Object.entries(auto).map(([k, v]) => <li key={k} className={v.v ? 'ok' : 'ng'}>{v.v ? '◯' : '△'} {v.why}</li>)}</ul>
            <button type="button" className="btn small" disabled={applied} onClick={() => { onApply(Object.fromEntries(Object.entries(auto).map(([k, v]) => [k, v.v])), Object.fromEntries(Object.entries(auto).map(([k, v]) => [k, v.why]))); setApplied(true) }}>{applied ? '反映しました' : 'チェックリストに反映'}</button>
            <p className="muted small">推定は目安です。反映後もボタンで自由に変更できます。</p>
          </section>
        )}
      </div>
    </div>
  )
}
