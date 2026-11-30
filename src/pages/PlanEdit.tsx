import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { categoryById, techniqueById, techniques } from '../data'
import { planFields, palettePresets } from '../data/planner'
import { useStore } from '../lib/store'
import { removeRefImage, replacePlanImage, updatePlan } from '../lib/plans'
import { putImage, StoredImage } from '../lib/imageStore'
import { ImagePicker } from '../components/ImagePicker'
import { SketchCanvas } from '../components/SketchCanvas'
import { Breadcrumbs } from '../components/ui'
import NotFound from './NotFound'

export default function PlanEdit() {
  const { id = '' } = useParams()
  const plan = useStore((s) => s.plans.find((p) => p.id === id))
  const [q, setQ] = useState('')
  const [sketching, setSketching] = useState(false)
  if (!plan) return <NotFound />
  const setField = (k: string, v: string) => updatePlan(id, (p) => ({ fields: { ...p.fields, [k]: v } }))
  // 選んだ構図・光などに対応する技法を「おすすめ」として提示
  const suggested = Array.from(new Set(planFields.flatMap((f) => f.options?.filter((o) => o.value === plan.fields[f.key]).map((o) => o.techniqueId) ?? []).filter(Boolean) as string[])).filter((t) => !plan.techniques.includes(t))
  const found = q ? techniques.filter((t) => (t.name + t.tags.join()).includes(q) && !plan.techniques.includes(t.id)).slice(0, 8) : []

  return (
    <div className="page narrow-wide">
      <Breadcrumbs items={[{ to: '/planner', label: 'ビジュアルプランナー' }, { to: `/planner/${id}`, label: plan.title }, { label: '編集' }]} />
      <div className="edit-head">
        <input className="title-input" value={plan.title} onChange={(e) => updatePlan(id, { title: e.target.value })} aria-label="計画のタイトル" />
        <span className="muted small">✓ 自動保存されます</span>
        <Link className="btn small" to={`/planner/${id}`}>計画シートを見る →</Link>
      </div>

      <section className="card">
        <h2>テーマと設計</h2>
        <div className="form-grid">
          {planFields.map((f) => (
            <label key={f.key} className={`field ${f.type === 'textarea' ? 'wide' : ''}`}>
              <span className="field-label">{f.label}</span>
              {f.type === 'text' && <input value={plan.fields[f.key] ?? ''} placeholder={f.placeholder} onChange={(e) => setField(f.key, e.target.value)} />}
              {f.type === 'textarea' && <textarea rows={3} value={plan.fields[f.key] ?? ''} placeholder={f.placeholder} onChange={(e) => setField(f.key, e.target.value)} />}
              {f.type === 'select' && (
                <select value={plan.fields[f.key] ?? ''} onChange={(e) => setField(f.key, e.target.value)}>
                  <option value="">（未選択）</option>
                  {f.options!.map((o) => <option key={o.value} value={o.value}>{o.value}</option>)}
                </select>
              )}
              {f.help && <span className="muted small">{f.help}</span>}
              {f.type === 'select' && plan.fields[f.key] && (() => { const tid = f.options!.find((o) => o.value === plan.fields[f.key])?.techniqueId; return tid ? <Link className="small" to={`/technique/${tid}`} target="_blank">→ 「{techniqueById[tid].name}」を復習（新しいタブ）</Link> : null })()}
            </label>
          ))}
        </div>
      </section>

      <section className="card">
        <h2>色（メイン・サブ・アクセント）</h2>
        <div className="color-row">
          {(['main', 'sub', 'accent'] as const).map((k) => (
            <label key={k} className="field"><span className="field-label">{k === 'main' ? 'メインカラー' : k === 'sub' ? 'サブカラー' : 'アクセントカラー'}</span>
              <input type="color" value={plan.colors[k]} onChange={(e) => updatePlan(id, (p) => ({ colors: { ...p.colors, [k]: e.target.value } }))} /></label>
          ))}
        </div>
        <div className="ratio-bar">{[plan.colors.main, plan.colors.sub, plan.colors.accent].map((c, i) => <span key={i} style={{ background: c, flex: [70, 25, 5][i] }} />)}</div>
        <p className="muted small">面積比の目安 70：25：5。プリセットから始めることもできます：</p>
        <div className="chips">
          {palettePresets.map((pp) => (
            <button key={pp.name} type="button" className="chip" onClick={() => updatePlan(id, { colors: { main: pp.main, sub: pp.sub, accent: pp.accent } })}>
              <span className="mini-sw" style={{ background: pp.main }} /><span className="mini-sw" style={{ background: pp.sub }} /><span className="mini-sw" style={{ background: pp.accent }} />{pp.name}
            </button>
          ))}
        </div>
      </section>

      <section className="card">
        <h2>参考画像（ムードボード）</h2>
        <div className="ref-thumbs">
          {plan.refImages.map((r) => (
            <figure key={r} className="ref-thumb">
              <StoredImage refId={r} alt="参考画像" />
              <button type="button" className="btn danger small" onClick={() => removeRefImage(id, r)} aria-label="参考画像を削除">×</button>
            </figure>
          ))}
        </div>
        <ImagePicker multiple label="参考画像を追加" onAdd={(ref) => updatePlan(id, (p) => ({ refImages: [...p.refImages, ref] }))} />
      </section>

      <section className="card">
        <h2>ラフスケッチ（サムネイル）</h2>
        {sketching ? (
          <SketchCanvas initial={plan.sketch} onCancel={() => setSketching(false)} onSave={async (data) => { await replacePlanImage(id, 'sketch', await putImage(data)); setSketching(false) }} />
        ) : (
          <>
            {plan.sketch ? <div className="sketch-preview"><StoredImage refId={plan.sketch} alt="ラフスケッチ" /></div> : <p className="muted">構図と明暗を小さなラフで考えましょう（<Link to="/technique/thumbnail">サムネイル構図</Link>）。</p>}
            <div className="btn-row">
              <button type="button" className="btn ghost small" onClick={() => setSketching(true)}>{plan.sketch ? 'スケッチを描き直す' : 'スケッチを描く'}</button>
              {plan.sketch && <button type="button" className="btn danger small" onClick={() => replacePlanImage(id, 'sketch', undefined)}>スケッチを削除</button>}
            </div>
          </>
        )}
      </section>

      <section className="card">
        <h2>使用したい技法</h2>
        <div className="chips">
          {plan.techniques.map((tid) => techniqueById[tid] && (
            <span key={tid} className="chip">{techniqueById[tid].name}<button type="button" className="chip-x" aria-label={`${techniqueById[tid].name}を外す`} onClick={() => updatePlan(id, (p) => ({ techniques: p.techniques.filter((x) => x !== tid) }))}>×</button></span>
          ))}
          {!plan.techniques.length && <span className="muted small">まだありません</span>}
        </div>
        {suggested.length > 0 && <><p className="small">選んだ設計からのおすすめ：</p><div className="chips">{suggested.map((tid) => <button key={tid} type="button" className="chip link" onClick={() => updatePlan(id, (p) => ({ techniques: [...p.techniques, tid] }))}>＋ {techniqueById[tid].name}</button>)}</div></>}
        <input type="search" placeholder="技法を検索して追加（例：逆光、余白）" value={q} onChange={(e) => setQ(e.target.value)} aria-label="技法を検索" style={{ marginTop: '.6rem' }} />
        {found.length > 0 && <div className="chips">{found.map((t) => <button key={t.id} type="button" className="chip link" onClick={() => { updatePlan(id, (p) => ({ techniques: [...p.techniques, t.id] })); setQ('') }}>＋ {t.name}<span className="muted small">（{categoryById[t.category].short}）</span></button>)}</div>}
      </section>

      <div className="btn-row"><Link className="btn" to={`/planner/${id}`}>計画シートを見る →</Link></div>
    </div>
  )
}
