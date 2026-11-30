import { Link, useNavigate } from 'react-router-dom'
import type { Decomposition } from '../../lib/decompose'
import { generateRecipe, matchRecipes } from '../../lib/recipeGen'
import { createPlan, updatePlan } from '../../lib/plans'
import { featureById, gimmickById } from '../../data/studio'
import { TechLinks, TermLinks } from '../ui'
import { CertaintyBadge } from './FindingCard'

/** 写真から自動生成した撮影レシピ（追加仕様 6）と、近い撮影レシピ（Photo Recipe Finder） */
export function RecipePanel({ d, kind, title }: { d: Decomposition; kind: 'photo' | 'illust'; title: string }) {
  const r = generateRecipe(d, kind)
  const matches = matchRecipes(d).slice(0, 4)
  const nav = useNavigate()
  const toPlan = () => {
    const id = createPlan()
    updatePlan(id, { title: `${title}を再現する`, techniques: r.techniques.slice(0, 8), fields: { theme: `${title}の再現`, vision: r.features.map((f) => `・${f.name}`).join('\n'), background: r.steps[0].replace(/^.*?：/, ''), pose: r.steps.find((s) => s.startsWith('ポーズ'))?.replace(/^.*?：/, '') ?? '' }, colors: { main: hex(d.palette.find((p) => p.role === 'main')?.rgb), sub: hex(d.palette.find((p) => p.role === 'sub')?.rgb ?? d.palette[1]?.rgb), accent: hex(d.palette.find((p) => p.role === 'accent')?.rgb ?? d.palette[2]?.rgb) } })
    nav(`/planner/${id}/edit`)
  }
  return (
    <div className="recipe-gen">
      <p className="eyebrow">写真から自動生成した撮影レシピ</p>
      <h2>{r.title}</h2>
      <p className="muted small">分析で見つかった特徴を組み合わせた、再現のための目安です。推定にもとづく項目を含みます。複数の再現方法（A・B・C）から、自分の環境に合うものを選んでください。</p>
      <section>
        <h3>1. 再現したい写真の特徴</h3>
        {r.features.length ? <ul className="recipe-feats">{r.features.map((f) => <li key={f.id}><CertaintyBadge c={f.certainty} /> <strong>{f.name}</strong><span className="small muted">{f.result}</span></li>)}</ul> : <p className="muted">はっきりした特徴は見つかりませんでした。構図・色・光の基本から組み立てましょう。</p>}
      </section>
      <div className="recipe-grid">
        <section><h3>2. 必要な構図</h3><ul className="dots">{(r.composition.length ? r.composition : ['主役を三分割の位置に置き、余計なものを画面から外す']).map((t) => <li key={t}>{t}</li>)}</ul></section>
        <section><h3>3. 必要なカメラ設定</h3><ul className="dots">{(r.camera.length ? r.camera : ['アイレベルから、主役が画面に十分な大きさで入る距離で撮る']).map((t) => <li key={t}>{t}</li>)}</ul><p className="small muted">正確な画角や設定値は画像から確定できません。VRChatのカメラの操作は公式Wikiで確認してください。</p></section>
        <section><h3>4. 必要なライティング</h3><ul className="dots">{(r.lighting.length ? r.lighting : ['ワールドの光源に対して、顔に光が当たる向きを探す']).map((t) => <li key={t}>{t}</li>)}</ul></section>
        <section><h3>色の設計</h3><div className="ratio-bar">{d.palette.map((p, i) => <span key={i} style={{ background: `rgb(${p.rgb.join(',')})`, flex: p.share }} title={`${p.name} ${Math.round(p.share * 100)}%`} />)}</div><ul className="dots">{r.color.map((t) => <li key={t}>{t}</li>)}</ul></section>
        <section><h3>5. 必要な撮影技法</h3><ul className="dots">{(r.technique.length ? r.technique : ['特別な技法は不要。構図と光を丁寧に整える']).map((t) => <li key={t}>{t}</li>)}</ul></section>
        <section><h3>6. 必要なギミック</h3>{r.gimmicks.length ? <div className="chips">{r.gimmicks.map((g) => <Link key={g} className="chip link" to={`/gimmicks/${g}`}>{gimmickById[g].name}</Link>)}</div> : <p className="small">ギミックなしで再現できる可能性が高い表現です。</p>}<p className="small muted">実際に使われたギミックは画像からは特定できません。種類ごとの解説と探し方は<Link to="/gimmicks">ギミック図鑑</Link>へ。</p></section>
      </div>
      <section>
        <h3>7. 撮影手順</h3>
        <ol className="steps">{r.steps.map((t) => <li key={t}>{t}</li>)}</ol>
      </section>
      <section>
        <h3>8. 仕上げ方法</h3>
        <ul className="dots">{r.finishing.map((t) => <li key={t}>{t}</li>)}</ul>
      </section>
      <section>
        <h3>再現方法の選択肢</h3>
        <div className="methods-abc">
          {r.methods.map((m) => (
            <div key={m.key} className="method-col">
              <p className="method-title"><span className="method-key">{m.key}</span>{m.title}</p>
              <p className="small muted">{m.desc}</p>
              <ul className="small">{m.items.map((it) => <li key={it.name}><strong>{it.name}：</strong>{it.text}</li>)}</ul>
            </div>
          ))}
        </div>
      </section>
      <section>
        <h3>9. 参考教材</h3>
        <TechLinks ids={r.techniques} />
        <p className="small muted" style={{ marginTop: '.6rem' }}>用語</p>
        <TermLinks ids={r.terms} />
      </section>
      <div className="btn-row">
        <button type="button" className="btn" onClick={toPlan}>このレシピで撮影計画を作る</button>
        <Link className="btn ghost" to="/recipes">撮影レシピを探す</Link>
      </div>
      <section className="card">
        <h3>この写真に近い撮影レシピ（Photo Recipe Finder）</h3>
        {matches.length ? (
          <ul className="match-list">{matches.map((m) => (
            <li key={m.recipe.id}><Link to={`/recipes/${m.recipe.id}`}><strong>{m.recipe.title}</strong></Link><span className="small muted">{m.recipe.oneLine}</span><span className="chips">{m.shared.map((id) => <span key={id} className="chip small">{featureById[id].name}</span>)}</span></li>
          ))}</ul>
        ) : <p className="muted small">特徴が一致する登録レシピは見つかりませんでした。上の自動生成レシピを使ってください。</p>}
      </section>
    </div>
  )
}

const hex = (rgb?: [number, number, number]) => (rgb ? `#${rgb.map((v) => v.toString(16).padStart(2, '0')).join('')}` : '#888888')
