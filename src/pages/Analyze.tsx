import { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { putImage, resizeFile } from '../lib/imageStore'
import { createWork } from '../lib/plans'
import { AnalysisPanel } from '../components/AnalysisPanel'

/** 保存せずにその場で写真を分析する（必要なら作品として保存） */
export default function Analyze() {
  const [src, setSrc] = useState<string>()
  const [err, setErr] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)
  const nav = useNavigate()
  return (
    <div className="page">
      <h1>写真分析</h1>
      <p className="lead">写真の明暗・色・水平・視線の集まる場所・周辺部の細かさを分析し、撮影アドバイスを表示します。分析はすべてこのブラウザ内で行い、写真は外部に送信されません。</p>
      <div className="card">
        <div className="btn-row" style={{ marginTop: 0 }}>
          <button type="button" className="btn" onClick={() => fileRef.current?.click()}>📁 写真を選んで分析</button>
          {src && <button type="button" className="btn ghost" onClick={async () => nav(`/works/${createWork(await putImage(src))}`)}>作品ギャラリーに保存</button>}
        </div>
        <input ref={fileRef} type="file" accept="image/*" hidden onChange={async (e) => { const f = e.target.files?.[0]; if (!f) return; try { setErr(''); setSrc(await resizeFile(f)) } catch (x) { setErr((x as Error).message) } e.target.value = '' }} />
        {err && <p style={{ color: 'var(--ng)' }}>{err}</p>}
        <p className="muted small">分析は明暗・色・エッジに基づく推定で、写真の良し悪しを決めるものではありません。表現の意図（ローキー、意図的な傾き、中央配置など）によっては、指摘が当てはまらないこともあります。</p>
      </div>
      {src && <AnalysisPanel imageRef={src} />}
    </div>
  )
}
