import { Link, useNavigate } from 'react-router-dom'
import { checklist } from '../data/checklist'
import { useStore } from '../lib/store'
import { createReview, deleteReview } from '../lib/plans'
import { StoredImage } from '../lib/imageStore'

export function reviewScore(checks: Record<string, boolean | null>) {
  const ev = checklist.filter((c) => typeof checks[c.id] === 'boolean')
  const ok = ev.filter((c) => checks[c.id]).length
  return { evaluated: ev.length, ok, pct: ev.length ? Math.round((ok / ev.length) * 100) : 0 }
}

export default function Reviews() {
  const reviews = useStore((s) => s.reviews)
  const plans = useStore((s) => s.plans)
  const nav = useNavigate()
  const shot = plans.filter((p) => p.resultImage && !p.reviewId)
  return (
    <div className="page">
      <h1>作品分析・振り返り</h1>
      <p className="lead">撮影した写真を {checklist.length} 項目のチェックリストで見直し、うまくいった点・改善点・次に試す技法を記録します。できなかった項目には、復習すべき技法ページが自動で提案されます。</p>
      <div className="card muted small">現在は手動のチェックリスト評価です。各項目には将来の画像解析（水平の傾き・明暗分布・色の分布など）で自動判定できるよう ID と判定方法の候補を持たせています。</div>
      <div className="btn-row">
        <button type="button" className="btn" onClick={() => nav(`/review/${createReview()}`)}>＋ 写真を振り返る</button>
      </div>
      {shot.length > 0 && (
        <section className="card">
          <h2>振り返り待ちの撮影計画</h2>
          <div className="chips">{shot.map((p) => <button key={p.id} type="button" className="chip link" onClick={() => nav(`/review/${createReview(p.id)}`)}>{p.title} を振り返る</button>)}</div>
        </section>
      )}
      {reviews.length === 0 ? <p className="muted">まだ振り返りはありません。</p> : (
        <div className="plan-grid">
          {reviews.map((r) => {
            const sc = reviewScore(r.checks)
            return (
              <div key={r.id} className="plan-card card">
                <Link to={`/review/${r.id}`} className="plan-thumb"><StoredImage refId={r.image} alt="振り返りの写真" /></Link>
                <div className="plan-body">
                  <Link to={`/review/${r.id}`}><strong>{r.title}</strong></Link>
                  <span className="small">達成 {sc.ok}/{sc.evaluated} 項目{sc.evaluated ? `（${sc.pct}%）` : ''}</span>
                  <span className="muted small">{new Date(r.at).toLocaleDateString('ja-JP')}{r.planId && ' ・ 計画あり'}</span>
                  <div className="btn-row"><button type="button" className="btn danger small" onClick={() => { if (confirm('この振り返りを削除しますか？')) deleteReview(r.id) }}>削除</button></div>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
