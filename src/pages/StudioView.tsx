import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useStore } from '../lib/store'
import { useImage } from '../lib/imageStore'
import { loadImageData } from '../lib/analyze'
import { deleteAnalysis, reanalyze, runDecompose, setAfterImage, updateAnalysis } from '../lib/studio'
import { Workspace } from '../components/studio/Workspace'
import { AnalyzeSetup, type SetupValue } from '../components/studio/AnalyzeSetup'
import { Breadcrumbs } from '../components/ui'
import { PrivacyNote } from './Studio'
import NotFound from './NotFound'

export default function StudioView() {
  const { id = '' } = useParams()
  const rec = useStore((s) => s.analyses.find((a) => a.id === id))
  const src = useImage(rec?.image)
  const afterSrc = useImage(rec?.after?.image)
  const [pixels, setPixels] = useState<ImageData | null>(null)
  const [setup, setSetup] = useState<SetupValue | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const nav = useNavigate()
  useEffect(() => { let live = true; setPixels(null); if (src) loadImageData(src, 480).then((p) => live && setPixels(p), () => live && setErr(src.startsWith('http') ? '参照している画像URLを読み込めませんでした（元の画像が削除・移動されたか、サイトの設定が変わった可能性があります）。分析結果のカード・レシピは引き続き見られます。' : '画像を読み込めませんでした。')); return () => { live = false } }, [src])
  if (!rec) return <NotFound />
  const s: SetupValue = setup ?? { kind: rec.kind, source: rec.source, layers: rec.layers }

  return (
    <div className="page wide">
      <Breadcrumbs items={[{ to: '/studio', label: '写真分解スタジオ' }, { label: rec.title }]} />
      <h1>{rec.title}</h1>
      <div className="studio-savebar card">
        <input className="title-input" value={rec.title} onChange={(e) => updateAnalysis(rec.id, { title: e.target.value })} aria-label="分析のタイトル" />
        <span className="small muted">{new Date(rec.createdAt).toLocaleString('ja-JP')} に分析 ・ {rec.kind === 'illust' ? 'イラスト' : '写真'} ・ {rec.source === 'own' ? '自分の作品' : '参考作品'} ・ 保存済み</span>
        <button type="button" className="btn danger small" onClick={async () => { if (confirm('この分析を削除しますか？（他で使っていない画像も削除されます）')) { await deleteAnalysis(rec.id); nav('/studio') } }}>削除</button>
      </div>
      {rec.image.startsWith('http') && <p className="small muted">この分析の画像はURLを参照しています（コピーは保存していません）：<a href={rec.image} target="_blank" rel="noopener noreferrer">{rec.image.length > 70 ? rec.image.slice(0, 70) + '…' : rec.image}</a>。元の画像が削除・移動されると表示できなくなります。</p>}
      <details className="card">
        <summary><strong>分析項目・種類を変えて分析し直す</strong></summary>
        <AnalyzeSetup value={s} onChange={setSetup} />
        <div className="btn-row">
          <button type="button" className="btn" disabled={busy || !src || !s.layers.length} onClick={async () => {
            setBusy(true); setErr('')
            try { const r = await runDecompose(src!, s.layers, s.kind); reanalyze(rec.id, r.result, s.layers); updateAnalysis(rec.id, { kind: s.kind, source: s.source }); setSetup(null) } catch (e) { setErr((e as Error).message) }
            setBusy(false)
          }}>{busy ? '分析しています…' : '分析し直す'}</button>
        </div>
      </details>
      {err && <p style={{ color: 'var(--ng)' }}>{err}</p>}
      {src ? (
        <Workspace src={src} pixels={pixels} result={rec.result} kind={rec.kind} source={rec.source} title={rec.title}
          after={rec.after && afterSrc ? { src: afterSrc, result: rec.after.result, pose: rec.after.pose } : undefined}
          onSetAfter={(dataUrl, result) => setAfterImage(rec.id, dataUrl, result)} onClearAfter={() => setAfterImage(rec.id, null)}
          onPose={(v) => updateAnalysis(rec.id, (a) => ({ after: a.after && { ...a.after, pose: v } }))}
          quizBest={rec.quizBest} onQuizDone={(sc) => updateAnalysis(rec.id, (a) => ({ quizBest: Math.max(a.quizBest ?? 0, sc) }))} />
      ) : <p className="muted">画像を読み込んでいます…</p>}
      <section className="card">
        <h2>メモ</h2>
        <textarea value={rec.note} onChange={(e) => updateAnalysis(rec.id, { note: e.target.value })} rows={3} placeholder="この作品から学んだこと、次に試したいこと" aria-label="メモ" style={{ width: '100%' }} />
      </section>
      <PrivacyNote />
      <p><Link to="/studio">← 写真分解スタジオへ戻る</Link></p>
    </div>
  )
}
