import { Link, useParams } from 'react-router-dom'
import { techniqueById } from '../data'
import { checkGroups, checklist } from '../data/checklist'
import { useStore } from '../lib/store'
import { setReviewImage, updateReview } from '../lib/plans'
import { StoredImage } from '../lib/imageStore'
import { ImagePicker } from '../components/ImagePicker'
import { Breadcrumbs, ProgressBar } from '../components/ui'
import { reviewScore } from './Reviews'
import { AnalysisPanel } from '../components/AnalysisPanel'
import NotFound from './NotFound'

export default function ReviewEdit() {
  const { id = '' } = useParams()
  const r = useStore((s) => s.reviews.find((x) => x.id === id))
  const plan = useStore((s) => s.plans.find((p) => p.id === r?.planId))
  if (!r) return <NotFound />
  const sc = reviewScore(r.checks)
  const setCheck = (cid: string, v: boolean | null) => updateReview(id, (x) => { const auto = { ...(x.auto ?? {}) }; delete auto[cid]; return { checks: { ...x.checks, [cid]: v }, auto } })
  const weak = Array.from(new Set(checklist.filter((c) => r.checks[c.id] === false).map((c) => c.techniqueId)))
  const planTechs = plan?.techniques ?? []

  return (
    <div className="page narrow-wide">
      <Breadcrumbs items={[{ to: '/review', label: '作品分析・振り返り' }, { label: r.title }]} />
      <div className="edit-head">
        <input className="title-input" value={r.title} onChange={(e) => updateReview(id, { title: e.target.value })} aria-label="振り返りのタイトル" />
        <span className="muted small">✓ 自動保存されます</span>
      </div>
      {plan && <p className="small">紐付いた撮影計画：<Link to={`/planner/${plan.id}`}>{plan.title}</Link>{plan.fields.theme && <> ／ テーマ「{plan.fields.theme}」</>}</p>}

      {r.image && (
        <details className="card analysis-wrap" open={!Object.keys(r.auto ?? {}).length}>
          <summary><strong>画像分析で自動チェック（推定）</strong></summary>
          <AnalysisPanel imageRef={r.image} plan={plan} onApply={(checks, reasons) => updateReview(id, (x) => ({ checks: { ...x.checks, ...checks }, auto: { ...(x.auto ?? {}), ...reasons } }))} />
        </details>
      )}
      <div className="review-layout">
        <div className="review-photo">
          {plan && (plan.sketch || plan.refImages[0]) ? (
            <div className="compare">
              <figure className="mb-item"><StoredImage refId={plan.sketch ?? plan.refImages[0]} alt="計画" /><figcaption>計画</figcaption></figure>
              <figure className="mb-item"><StoredImage refId={r.image} alt="完成写真" /><figcaption>完成写真</figcaption></figure>
            </div>
          ) : <figure className="mb-item"><StoredImage refId={r.image} alt="振り返る写真" /></figure>}
          <ImagePicker label={r.image ? '写真を差し替え' : '写真を追加'} onAdd={(ref) => setReviewImage(id, ref)} />
          <div className="card">
            <h2>結果</h2>
            <ProgressBar pct={sc.pct} label={`達成 ${sc.ok} / 評価済み ${sc.evaluated}（全${checklist.length}項目）`} />
            {checkGroups.map((g) => {
              const items = checklist.filter((c) => c.group === g); const ev = items.filter((c) => typeof r.checks[c.id] === 'boolean'); const ok = ev.filter((c) => r.checks[c.id]).length
              return <div key={g} className="group-score small"><span>{g}</span><span>{ev.length ? `${ok}/${ev.length}` : '—'}</span></div>
            })}
            {weak.length > 0 && (<>
              <h3>次に復習したい技法</h3>
              <div className="chips">{weak.map((t) => <Link key={t} className="chip link" to={`/technique/${t}`}>{techniqueById[t].name}</Link>)}</div>
            </>)}
            {planTechs.length > 0 && (<>
              <h3>計画で使う予定だった技法</h3>
              <div className="chips">{planTechs.filter((t) => techniqueById[t]).map((t) => <Link key={t} className="chip link" to={`/technique/${t}`}>{techniqueById[t].name}</Link>)}</div>
              <p className="muted small">それぞれ写真で実現できたか、下のメモに書き残しましょう。</p>
            </>)}
          </div>
        </div>

        <div className="review-checks">
          {checkGroups.map((g) => (
            <section key={g} className="card">
              <h2>{g}</h2>
              {checklist.filter((c) => c.group === g).map((c) => {
                const v = r.checks[c.id] ?? null
                return (
                  <div key={c.id} className="check-row">
                    <span className="check-q">{c.q}{r.auto?.[c.id] && <span className="chip small accent" title={r.auto[c.id]}>自動</span>} <Link className="small" to={`/technique/${c.techniqueId}`} target="_blank" title="関連する技法ページ（新しいタブ）">?</Link></span>
                    <span className="seg tri" role="radiogroup" aria-label={c.q}>
                      <button type="button" role="radio" aria-checked={v === true} className={v === true ? 'active ok' : ''} onClick={() => setCheck(c.id, v === true ? null : true)}>できた</button>
                      <button type="button" role="radio" aria-checked={v === false} className={v === false ? 'active ng' : ''} onClick={() => setCheck(c.id, v === false ? null : false)}>課題</button>
                    </span>
                  </div>
                )
              })}
            </section>
          ))}
          <section className="card">
            <h2>メモ</h2>
            {([['good', 'うまくいった点'], ['improve', '改善したい点'], ['next', '次に試すこと']] as const).map(([k, l]) => (
              <label key={k} className="field wide"><span className="field-label">{l}</span>
                <textarea rows={3} value={r.notes[k]} onChange={(e) => updateReview(id, (x) => ({ notes: { ...x.notes, [k]: e.target.value } }))} /></label>
            ))}
          </section>
        </div>
      </div>
    </div>
  )
}
