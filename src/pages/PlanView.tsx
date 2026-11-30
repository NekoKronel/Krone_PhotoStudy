import { Link, useNavigate, useParams } from 'react-router-dom'
import { challenges, techniqueById } from '../data'
import { planFields } from '../data/planner'
import { useStore } from '../lib/store'
import { createReview, replacePlanImage } from '../lib/plans'
import { StoredImage } from '../lib/imageStore'
import { ImagePicker } from '../components/ImagePicker'
import { Breadcrumbs } from '../components/ui'
import NotFound from './NotFound'
import { AdviceList, AnalysisPanel } from '../components/AnalysisPanel'
import { planAdvice } from '../lib/advice'

/** 撮影計画シート（仕様 8-2：計画の一覧表示とムードボード） */
export default function PlanView() {
  const { id = '' } = useParams()
  const plan = useStore((s) => s.plans.find((p) => p.id === id))
  const nav = useNavigate()
  if (!plan) return <NotFound />
  const f = (k: string) => plan.fields[k]
  const ch = challenges.find((c) => c.id === plan.challengeId)
  const specs = planFields.filter((x) => ['composition', 'angle', 'lightDir', 'lightQuality', 'mood'].includes(x.key))

  return (
    <div className="page plan-sheet">
      <Breadcrumbs items={[{ to: '/planner', label: 'ビジュアルプランナー' }, { label: plan.title }]} />
      <div className="edit-head">
        <h1 style={{ margin: 0 }}>{plan.title}</h1>
        <div className="btn-row no-print" style={{ marginTop: 0 }}>
          <Link className="btn ghost small" to={`/planner/${id}/edit`}>編集</Link>
          <button type="button" className="btn ghost small" onClick={() => window.print()}>印刷</button>
        </div>
      </div>
      {ch && <p className="chips"><span className="chip accent">撮影課題：{ch.title}</span></p>}
      <p className="one-line">{f('theme') || <span className="muted">テーマ未設定</span>}</p>
      {f('vision') && <p>{f('vision')}</p>}

      <section className="moodboard">
        {plan.sketch && <figure className="mb-item mb-wide"><StoredImage refId={plan.sketch} alt="ラフスケッチ" /><figcaption>ラフスケッチ</figcaption></figure>}
        {plan.refImages.map((r, i) => <figure key={r} className="mb-item"><StoredImage refId={r} alt={`参考画像${i + 1}`} /><figcaption>参考 {i + 1}</figcaption></figure>)}
        <figure className="mb-item mb-colors">
          <div className="ratio-bar tall">{[plan.colors.main, plan.colors.sub, plan.colors.accent].map((c, i) => <span key={i} style={{ background: c, flex: [70, 25, 5][i] }} />)}</div>
          <figcaption>メイン {plan.colors.main} ／ サブ {plan.colors.sub} ／ アクセント {plan.colors.accent}</figcaption>
        </figure>
        {!plan.sketch && !plan.refImages.length && <p className="muted small mb-note">参考画像やラフスケッチを追加すると、ここにムードボードとして並びます。</p>}
      </section>

      <section className="spec-grid">
        <div className="card spec"><h3>主役</h3><p>{f('subject') || '—'}</p></div>
        {specs.map((s) => {
          const v = f(s.key); const tid = s.options?.find((o) => o.value === v)?.techniqueId
          return <div key={s.key} className="card spec"><h3>{s.label}</h3><p>{v || '—'}</p>{tid && <Link className="small" to={`/technique/${tid}`}>{techniqueById[tid].name} →</Link>}</div>
        })}
        <div className="card spec wide"><h3>背景・ワールド</h3><p>{f('background') || '—'}</p></div>
        <div className="card spec wide"><h3>ポーズ</h3><p>{f('pose') || '—'}</p></div>
      </section>

      <section className="card no-print">
        <h2>撮影前チェック（アドバイス）</h2>
        <AdviceList items={planAdvice(plan)} />
      </section>

      {plan.techniques.length > 0 && (
        <section>
          <h2>使用する技法（撮影時のチェックポイント）</h2>
          <ul className="tech-check">
            {plan.techniques.filter((t) => techniqueById[t]).map((t) => (
              <li key={t}><Link to={`/technique/${t}`}><strong>{techniqueById[t].name}</strong></Link><span className="muted"> — {techniqueById[t].oneLine}</span></li>
            ))}
          </ul>
        </section>
      )}

      <section className="card no-print-break">
        <h2>撮影後：完成写真と振り返り</h2>
        {plan.resultImage ? (
          <div className="compare">
            <figure className="mb-item"><StoredImage refId={plan.sketch ?? plan.refImages[0]} alt="計画" /><figcaption>計画（スケッチ／参考）</figcaption></figure>
            <figure className="mb-item"><StoredImage refId={plan.resultImage} alt="完成写真" /><figcaption>完成写真</figcaption></figure>
          </div>
        ) : <p className="muted">撮影したら、完成写真をこの計画に紐付けましょう。</p>}
        {plan.resultImage && <div className="no-print"><h3>完成写真の分析</h3><AnalysisPanel imageRef={plan.resultImage} plan={plan} /></div>}
        <div className="no-print">
          <ImagePicker label={plan.resultImage ? '完成写真を差し替え' : '完成写真を紐付け'} onAdd={(ref) => replacePlanImage(id, 'resultImage', ref)} />
          <div className="btn-row">
            {plan.reviewId
              ? <Link className="btn" to={`/review/${plan.reviewId}`}>振り返りを見る →</Link>
              : <button type="button" className="btn" onClick={() => nav(`/review/${createReview(id)}`)}>この計画を振り返る →</button>}
          </div>
        </div>
      </section>
    </div>
  )
}
