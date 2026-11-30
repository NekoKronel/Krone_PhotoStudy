import { Link, useNavigate } from 'react-router-dom'
import { challenges } from '../data'
import { useStore } from '../lib/store'
import { createPlan, deletePlan, duplicatePlan } from '../lib/plans'
import { StoredImage } from '../lib/imageStore'

const statusLabel = { planning: '計画中', shot: '撮影済み', reviewed: '振り返り済み' } as const

export default function Planner() {
  const plans = useStore((s) => s.plans)
  const nav = useNavigate()
  return (
    <div className="page">
      <h1>ビジュアルプランナー</h1>
      <p className="lead">撮影の前に、テーマ・構図・光・色・ポーズ・参考画像を1枚の「撮影計画」にまとめます。撮影後は完成写真を紐付けて、計画と比べながら振り返りができます。</p>
      <div className="btn-row">
        <button type="button" className="btn" onClick={() => nav(`/planner/${createPlan()}/edit`)}>＋ 新しい撮影計画</button>
      </div>
      <details className="card">
        <summary><strong>撮影課題から計画を作る</strong></summary>
        <div className="chips" style={{ marginTop: '.6rem' }}>
          {challenges.map((c) => <button key={c.id} type="button" className="chip" onClick={() => nav(`/planner/${createPlan({ challengeId: c.id })}/edit`)}>{c.title}</button>)}
        </div>
      </details>
      {plans.length === 0 ? (
        <div className="card"><p>まだ撮影計画がありません。「新しい撮影計画」から始めましょう。</p><p className="muted small">計画はこのブラウザ内に保存されます。</p></div>
      ) : (
        <div className="plan-grid">
          {plans.map((p) => (
            <div key={p.id} className="plan-card card">
              <Link to={`/planner/${p.id}`} className="plan-thumb">
                {p.resultImage ? <StoredImage refId={p.resultImage} alt="完成写真" /> : p.sketch ? <StoredImage refId={p.sketch} alt="ラフスケッチ" /> : p.refImages[0] ? <StoredImage refId={p.refImages[0]} alt="参考画像" /> : (
                  <div className="plan-swatch">{[p.colors.main, p.colors.sub, p.colors.accent].map((c, i) => <span key={i} style={{ background: c, flex: [7, 2.5, 0.5][i] }} />)}</div>
                )}
              </Link>
              <div className="plan-body">
                <span className={`chip small ${p.status === 'reviewed' ? 'ok' : p.status === 'shot' ? 'accent' : ''}`}>{statusLabel[p.status]}</span>
                <Link to={`/planner/${p.id}`}><strong>{p.title}</strong></Link>
                <span className="muted small">{p.fields.theme || 'テーマ未設定'}</span>
                <span className="muted small">更新：{new Date(p.updatedAt).toLocaleDateString('ja-JP')}</span>
                <div className="btn-row">
                  <Link className="btn ghost small" to={`/planner/${p.id}/edit`}>編集</Link>
                  <button type="button" className="btn ghost small" onClick={() => { const id = duplicatePlan(p.id); if (id) nav(`/planner/${id}/edit`) }}>複製</button>
                  <button type="button" className="btn danger small" onClick={() => { if (confirm(`「${p.title}」を削除しますか？`)) deletePlan(p.id) }}>削除</button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
