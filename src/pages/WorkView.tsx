import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useStore } from '../lib/store'
import { createReview, deleteWork, replaceWorkImage, updateWork } from '../lib/plans'
import { StoredImage } from '../lib/imageStore'
import { ImagePicker } from '../components/ImagePicker'
import { AnalysisPanel } from '../components/AnalysisPanel'
import { Breadcrumbs } from '../components/ui'
import NotFound from './NotFound'

export default function WorkView() {
  const { id = '' } = useParams()
  const w = useStore((s) => s.works.find((x) => x.id === id))
  const plans = useStore((s) => s.plans)
  const nav = useNavigate()
  const [tagInput, setTagInput] = useState('')
  if (!w) return <NotFound />
  const plan = plans.find((p) => p.id === w.planId)
  const addTag = () => { const t = tagInput.trim().replace(/^#/, ''); if (t && !w.tags.includes(t)) updateWork(id, { tags: [...w.tags, t] }); setTagInput('') }

  return (
    <div className="page">
      <Breadcrumbs items={[{ to: '/works', label: '作品ギャラリー' }, { label: w.title }]} />
      <div className="edit-head">
        <input className="title-input" value={w.title} onChange={(e) => updateWork(id, { title: e.target.value })} aria-label="作品タイトル" />
        <span className="muted small">✓ 自動保存されます</span>
      </div>
      <div className="work-layout">
        <figure className="mb-item work-photo"><StoredImage refId={w.image} alt={w.title} /></figure>
        <section className="card work-meta">
          <label className="field"><span className="field-label">撮影日</span><input type="date" value={w.shotAt ?? ''} onChange={(e) => updateWork(id, { shotAt: e.target.value })} /></label>
          <label className="field"><span className="field-label">ワールド名</span><input value={w.world ?? ''} placeholder="撮影したワールド" onChange={(e) => updateWork(id, { world: e.target.value })} /></label>
          <div className="field"><span className="field-label">タグ</span>
            <div className="chips">{w.tags.map((t) => <span key={t} className="chip">#{t}<button type="button" className="chip-x" aria-label={`タグ${t}を外す`} onClick={() => updateWork(id, { tags: w.tags.filter((x) => x !== t) })}>×</button></span>)}</div>
            <form className="url-row" onSubmit={(e) => { e.preventDefault(); addTag() }}><input value={tagInput} placeholder="例：ポートレート、夕景" onChange={(e) => setTagInput(e.target.value)} aria-label="タグを追加" /><button type="submit" className="btn ghost small">追加</button></form>
          </div>
          <label className="field"><span className="field-label">撮影計画</span>
            <select value={w.planId ?? ''} onChange={(e) => updateWork(id, { planId: e.target.value || undefined })}><option value="">（なし）</option>{plans.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}</select>
          </label>
          {plan && <p className="small"><Link to={`/planner/${plan.id}`}>計画シートを見る →</Link></p>}
          <label className="field"><span className="field-label">メモ</span><textarea rows={3} value={w.note} onChange={(e) => updateWork(id, { note: e.target.value })} /></label>
          <div className="btn-row">
            {w.reviewId ? <Link className="btn" to={`/review/${w.reviewId}`}>振り返りを見る →</Link> : <button type="button" className="btn" onClick={() => nav(`/review/${createReview(undefined, id)}`)}>この作品を振り返る →</button>}
            <button type="button" className="btn danger small" onClick={async () => { if (confirm('この作品を削除しますか？（写真も削除されます）')) { await deleteWork(id); nav('/works') } }}>削除</button>
          </div>
          <ImagePicker label="写真を差し替え" onAdd={(ref) => replaceWorkImage(id, ref)} />
        </section>
      </div>
      <h2>画像分析と撮影アドバイス</h2>
      <AnalysisPanel imageRef={w.image} plan={plan} />
    </div>
  )
}
