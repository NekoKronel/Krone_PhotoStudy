import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import type { Decomposition } from '../../lib/decompose'
import { compareAnalyses, keyFindings } from '../../lib/recipeGen'
import { resizeFile } from '../../lib/imageStore'
import { runDecompose } from '../../lib/studio'
import { loadImageData } from '../../lib/analyze'
import { featureById, techniqueById, type MapView } from '../../data/studio'
import type { LayerId } from '../../data/studio-types'
import { Viewer } from './Viewer'

export interface AfterState { src: string; result: Decomposition; pose?: boolean | null }

/** 再現チャレンジと Before / After 比較（追加仕様 5-2・8-3） */
export function ComparePanel({ before, beforeSrc, beforePixels, layers, kind, map, after, onSetAfter, onClear, onPose }: {
  /** 元の画像の種類。再現写真も同じ基準で分析して比べる */
  kind: 'photo' | 'illust'
  before: Decomposition; beforeSrc: string; beforePixels: ImageData | null; layers: LayerId[]; map: MapView
  after?: AfterState; onSetAfter: (dataUrl: string, result: Decomposition) => Promise<void> | void; onClear: () => void; onPose: (v: boolean | null) => void
}) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [afterPx, setAfterPx] = useState<ImageData | null>(null)
  const [overlay, setOverlay] = useState(true)
  const afterSrc = after?.src
  useEffect(() => { let live = true; if (afterSrc) loadImageData(afterSrc, 480).then((p) => live && setAfterPx(p), () => {}); return () => { live = false } }, [afterSrc])
  const goals = keyFindings(before, 6)
  const items = after ? compareAnalyses(before, after.result) : []
  const scored = items.filter((i) => i.score !== null)
  const poseScore = after?.pose === true ? 100 : after?.pose === false ? 30 : null
  const total = after ? Math.round((scored.reduce((a, i) => a + (i.score ?? 0), 0) + (poseScore ?? 0)) / (scored.length + (poseScore === null ? 0 : 1))) : 0

  const pick = async (f: File) => {
    setBusy(true); setErr('')
    try { const dataUrl = await resizeFile(f); const { result } = await runDecompose(dataUrl, layers, kind); await onSetAfter(dataUrl, result) } catch (e) { setErr((e as Error).message) }
    setBusy(false)
  }

  return (
    <div>
      <h2>再現チャレンジ</h2>
      <p className="small muted">分析した画像を参考に、VRChatで似た写真を撮ってみましょう。撮った写真を追加すると、元の画像と並べて項目ごとの違いを確認できます。完全に同じにする必要はありません。違いは「次に試すこと」の手がかりです。</p>
      <h3>目標（この画像の主な特徴）</h3>
      <ul className="goal-list">{goals.map((g) => <li key={g.id}><strong>{featureById[g.id].name}</strong><span className="small">{featureById[g.id].howTo[0]}</span></li>)}</ul>
      <div className="btn-row">
        <button type="button" className="btn" disabled={busy} onClick={() => fileRef.current?.click()}>{busy ? '分析中…' : after ? '📁 再現写真を撮り直して差し替える' : '📁 再現した写真を追加して比較'}</button>
        {after && <button type="button" className="btn danger small" onClick={onClear}>再現写真を外す</button>}
      </div>
      <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) pick(f); e.target.value = '' }} />
      {err && <p style={{ color: 'var(--ng)' }}>{err}</p>}
      {after && (
        <>
          <h3>Before / After</h3>
          <label className="check small"><input type="checkbox" checked={overlay} onChange={(e) => setOverlay(e.target.checked)} /> 分析ポイントを重ねる</label>
          <div className="ba-grid">
            <figure><figcaption>元の画像（Before）</figcaption><Viewer small src={beforeSrc} pixels={beforePixels} result={before} map={map} findings={before.findings.filter((f) => ['comp', 'light', 'camera'].includes(f.layer))} showOverlay={overlay} compare={false} alt="元の画像" /></figure>
            <figure><figcaption>再現した写真（After）</figcaption><Viewer small src={after.src} pixels={afterPx} result={after.result} map={map} findings={after.result.findings.filter((f) => ['comp', 'light', 'camera'].includes(f.layer))} showOverlay={overlay} compare={false} alt="再現した写真" /></figure>
          </div>
          <p className="ba-total">近さの目安：<strong>{total}</strong> / 100 <span className="small muted">（画像の特徴の比較による目安です。写真の良し悪しを決めるものではありません）</span></p>
          <ul className="ba-items">
            {items.map((it) => (
              <li key={it.key}>
                <div className="ba-item-head">
                  <strong>{it.label}</strong>
                  {it.score === null ? (
                    <span className="seg tri" role="group" aria-label="ポーズは似ている？">
                      <button type="button" className={after.pose === true ? 'active ok' : ''} onClick={() => onPose(after.pose === true ? null : true)}>似ている</button>
                      <button type="button" className={after.pose === false ? 'active ng' : ''} onClick={() => onPose(after.pose === false ? null : false)}>違う</button>
                    </span>
                  ) : <span className="score-bar" aria-label={`近さ ${it.score}`}><span style={{ width: `${it.score}%` }} /></span>}
                  {it.score !== null && <span className="small">{it.score}</span>}
                </div>
                <div className="ba-cols small"><span><em>元の画像：</em>{it.before}</span><span><em>再現した写真：</em>{it.after}</span></div>
                <p className="small">{it.hint} <Link to={`/technique/${it.techniqueId}`}>→ {techniqueById[it.techniqueId].name}</Link></p>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}
