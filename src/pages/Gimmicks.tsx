import { Link, useParams } from 'react-router-dom'
import { analysisFeatures, boothSearchUrl, gimmickById, gimmickKindLabel, gimmicks, recipes } from '../data/studio'
import { Breadcrumbs, TechLinks, TermLinks } from '../components/ui'
import NotFound from './NotFound'

const Notice = () => (
  <p className="small muted">このサイトでは、特定の商品名は載せていません（内容・対応環境・価格が変わるため、また画像や商品情報の権利を確認できないため）。検索リンクは外部サイト（BOOTH）の検索結果を開きます。購入・導入の前に、各商品ページで<strong>対応環境（PC／Quest）・利用規約・改変の可否・導入方法</strong>を必ず確認してください。</p>
)

export default function Gimmicks() {
  return (
    <div className="page">
      <h1>ギミック図鑑</h1>
      <p className="lead">VRChatの撮影で使われるカメラギミックを「種類」ごとに解説します。どんな表現に使えるか、使うときの注意、標準機能や編集での代わりの方法を確認してから、実際のギミックを探しましょう。</p>
      <Notice />
      <div className="tech-grid">
        {gimmicks.map((g) => (
          <div key={g.id} className="tech-card">
            <span className="tech-card-top"><span className="chip small">{gimmickKindLabel[g.kind]}</span></span>
            <Link to={`/gimmicks/${g.id}`} className="stretched"><strong>{g.name}</strong></Link>
            <span className="muted">{g.summary}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

export function GimmickView() {
  const { id = '' } = useParams()
  const g = gimmickById[id]
  if (!g) return <NotFound />
  const feats = analysisFeatures.filter((f) => f.gimmicks.includes(g.id))
  const rs = recipes.filter((r) => r.gimmicks.includes(g.id))
  return (
    <div className="page narrow-wide">
      <Breadcrumbs items={[{ to: '/gimmicks', label: 'ギミック図鑑' }, { label: g.name }]} />
      <h1>{g.name}</h1>
      <p className="one-line">{g.summary}</p>
      <p><span className="chip small">{gimmickKindLabel[g.kind]}</span></p>
      <div className="grid-2">
        <section className="card"><h2>できる表現</h2><ul className="dots">{g.effects.map((e) => <li key={e}>{e}</li>)}</ul></section>
        <section className="card warn"><h2>使うときの注意</h2><ul className="dots">{g.cautions.map((e) => <li key={e}>{e}</li>)}</ul></section>
      </div>
      <section className="card">
        <h2>標準機能・編集での代わりの方法</h2>
        <p>{g.alternatives}</p>
      </section>
      <section className="card">
        <h2>実際のギミックを探す</h2>
        <ul className="link-list">{g.searchWords.map((w) => <li key={w}><a href={boothSearchUrl(w)} target="_blank" rel="noopener noreferrer">BOOTHで「{w}」を検索 ↗</a></li>)}</ul>
        <Notice />
      </section>
      {feats.length > 0 && <section className="card"><h2>このギミックで作れる写真の特徴</h2><div className="chips">{feats.map((f) => <Link key={f.id} className="chip link" to={`/recipes?f=${f.id}`}>{f.name}</Link>)}</div><p className="small muted">特徴をクリックすると、その特徴をもつ撮影レシピを探せます。</p></section>}
      {rs.length > 0 && <section className="card"><h2>このギミックを使う撮影レシピ</h2><ul className="link-list">{rs.map((r) => <li key={r.id}><Link to={`/recipes/${r.id}`}>{r.title}</Link></li>)}</ul></section>}
      <section className="card"><h2>関連する技法</h2><TechLinks ids={g.techniques} /><h3>用語</h3><TermLinks ids={g.terms} /></section>
    </div>
  )
}
