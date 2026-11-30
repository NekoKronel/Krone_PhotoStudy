import { Link, useNavigate, useParams } from 'react-router-dom'
import { featureById, gimmickById, layerById, recipeById, recipes } from '../data/studio'
import { Breadcrumbs, DifficultyChip, TechLinks, TermLinks } from '../components/ui'
import { Diagram } from '../components/diagrams'
import { techniqueById } from '../data/studio'
import { createPlan, updatePlan } from '../lib/plans'
import NotFound from './NotFound'

function Sec({ title, items }: { title: string; items: string[] }) {
  return items.length ? <section className="spec"><h3>{title}</h3><ul className="dots">{items.map((t) => <li key={t}>{t}</li>)}</ul></section> : null
}

export default function RecipeView() {
  const { id = '' } = useParams()
  const r = recipeById[id]
  const nav = useNavigate()
  if (!r) return <NotFound />
  const related = recipes.filter((x) => x.id !== r.id).map((x) => ({ x, n: x.features.filter((f) => r.features.includes(f)).length })).filter((m) => m.n >= 2).sort((a, b) => b.n - a.n).slice(0, 4)
  const toPlan = () => {
    const pid = createPlan()
    updatePlan(pid, { title: r.title, techniques: r.techniques, fields: { theme: r.title, mood: r.moods[0] ?? '', vision: r.oneLine, pose: r.steps.join('\n') } })
    nav(`/planner/${pid}/edit`)
  }
  const main = techniqueById[r.techniques[0]]
  return (
    <div className="page narrow-wide">
      <Breadcrumbs items={[{ to: '/recipes', label: '撮影レシピ' }, { label: r.title }]} />
      <h1>{r.title}</h1>
      <p className="one-line">{r.oneLine}</p>
      <p className="chips"><DifficultyChip d={r.difficulty} />{r.moods.map((m) => <span key={m} className="chip small">{m}</span>)}</p>
      <div className="grid-2">
        <section className="card">
          <h2>この表現の特徴</h2>
          <ul className="feat-list">{r.features.map((f) => <li key={f} style={{ '--c': layerById[featureById[f].layer].color } as React.CSSProperties}><span className="fcard-layer">{layerById[featureById[f].layer].name}</span><strong>{featureById[f].name}</strong><span className="small muted">{featureById[f].beginner}</span></li>)}</ul>
        </section>
        {main && <section className="card"><h2>基本になる技法：{main.name}</h2><Diagram id={main.diagram} caption={main.diagramCaption} /><Link to={`/technique/${main.id}`}>→ {main.name}を学ぶ</Link></section>}
      </div>
      <div className="spec-grid">
        <Sec title="構図" items={r.composition} />
        <Sec title="カメラ" items={r.camera} />
        <Sec title="ライティング" items={r.lighting} />
        <Sec title="色" items={r.color} />
      </div>
      <section className="card">
        <h2>撮影手順</h2>
        <ol className="steps">{r.steps.map((t) => <li key={t}>{t}</li>)}</ol>
        <h3>仕上げ</h3>
        <ul className="dots">{r.finishing.map((t) => <li key={t}>{t}</li>)}</ul>
        {r.cautions && <><h3>注意点</h3><ul className="dots">{r.cautions.map((t) => <li key={t}>{t}</li>)}</ul></>}
      </section>
      <section className="card">
        <h2>再現方法の選択肢</h2>
        <div className="methods-abc">
          {([['A', '無料・標準機能中心', r.methods.standard], ['B', '専用ギミックを使用', r.methods.gimmick], ['C', '高度な編集', r.methods.edit]] as const).map(([k, t, items]) => (
            <div key={k} className="method-col"><p className="method-title"><span className="method-key">{k}</span>{t}</p>{items.length ? <ul className="small">{items.map((x) => <li key={x}>{x}</li>)}</ul> : <p className="small muted">この方法は特に必要ありません。</p>}</div>
          ))}
        </div>
        <p className="small muted">VRChatの標準カメラの機能名・操作・数値は公式Wikiで確認してください。</p>
      </section>
      <section className="card">
        <h2>必要なギミック</h2>
        {r.gimmicks.length ? <div className="chips">{r.gimmicks.map((g) => <Link key={g} className="chip link" to={`/gimmicks/${g}`}>{gimmickById[g].name}</Link>)}</div> : <p className="small">ギミックなしで撮影できます。</p>}
        <h2>参考教材</h2>
        <TechLinks ids={r.techniques} />
        <h3>用語</h3>
        <TermLinks ids={r.terms} />
        <h3>練習課題</h3>
        <p className="exercise">{r.exercise}</p>
      </section>
      <div className="btn-row">
        <button type="button" className="btn" onClick={toPlan}>このレシピで撮影計画を作る</button>
        <Link className="btn ghost" to={`/studio`}>好きな写真を分析してレシピを作る</Link>
      </div>
      {related.length > 0 && <section><h2>似ているレシピ</h2><ul className="link-list">{related.map(({ x }) => <li key={x.id}><Link to={`/recipes/${x.id}`}>{x.title}</Link> <span className="small muted">— {x.oneLine}</span></li>)}</ul></section>}
    </div>
  )
}
