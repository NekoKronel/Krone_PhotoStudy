import { Link } from 'react-router-dom'
import { categories, games, recommendedPath, techniqueById } from '../data'
import { useStore } from '../lib/store'
import { overallProgress, recentVisited } from '../lib/progress'
import { Diagram } from '../components/diagrams'
import { ProgressBar } from '../components/ui'

export default function Home() {
  const s = useStore((x) => x)
  const p = overallProgress(s)
  const recent = recentVisited(s)
  const next = recommendedPath.find((id) => !s.completed[id])
  const nextT = next ? techniqueById[next] : undefined

  return (
    <div className="page home">
      <section className="hero">
        <div className="hero-text">
          <p className="eyebrow">VRChat 写真・映像のための総合ビジュアル学習</p>
          <h1>知って、触って、比べて、撮る。</h1>
          <p className="lead">
            構図・ライティング・色彩・ポージング・背景演出。写真・イラスト・映画・コンセプトアートの技法を、VRChatの撮影で使える形に翻訳して学べます。
          </p>
          <div className="hero-actions">
            <Link className="btn" to={nextT ? `/technique/${nextT.id}` : '/learn'}>{p.techniquesDone ? '学習を続ける' : '学習を始める'}</Link>
            <Link className="btn ghost" to="/games">ミニゲームで練習</Link>
          </div>
        </div>
        <div className="hero-art"><Diagram id="thirds" /></div>
      </section>

      <section className="steps4">
        {[['1', '知識を学ぶ', '3段階の解説と図解'], ['2', '実際に操作する', 'ドラッグ・光源操作のミニゲーム'], ['3', '結果を比較する', '良い例・悪い例の比較'], ['4', '自分で撮影する', 'VRChatでの実践課題']].map(([n, t, d]) => (
          <div key={n} className="step"><span className="step-n">{n}</span><strong>{t}</strong><span className="muted">{d}</span></div>
        ))}
      </section>

      <div className="grid-2">
        <section className="card">
          <h2>学習進捗</h2>
          <ProgressBar pct={p.pct} label={`技法 ${p.techniquesDone} / ${p.techniquesTotal}`} />
          <ul className="stats">
            <li><span>クイズ正答率</span><strong>{p.quizAnswered ? `${p.quizRate}%` : '—'}</strong><small>{p.quizAnswered}/{p.quizTotal}問回答</small></li>
            <li><span>ミニゲーム</span><strong>{p.gamesPlayed}/{p.gamesTotal}</strong><small>挑戦済み</small></li>
            <li><span>習得済み用語</span><strong>{p.termsLearned}</strong><small>/{p.termsTotal}語</small></li>
          </ul>
          <Link to="/progress" className="more">詳しい進捗を見る →</Link>
        </section>

        <section className="card">
          <h2>おすすめの学習</h2>
          {nextT ? (
            <>
              <p className="muted">初心者向けのおすすめ順で、次に学ぶ技法：</p>
              <Link to={`/technique/${nextT.id}`} className="next-card">
                <strong>{nextT.name}</strong>
                <span>{nextT.oneLine}</span>
              </Link>
            </>
          ) : <p>おすすめコースをすべて学習しました！ 技法図鑑から興味のある技法を探しましょう。</p>}
          <h3>最近学習した内容</h3>
          {recent.length ? (
            <ul className="link-list">{recent.map((id) => <li key={id}><Link to={`/technique/${id}`}>{techniqueById[id].name}</Link></li>)}</ul>
          ) : <p className="muted">まだありません。</p>}
        </section>
      </div>

      <section>
        <h2>ショートカット</h2>
        <div className="shortcut-grid">
          <Link to="/games" className="shortcut"><strong>ミニゲーム・練習室</strong><span>{games.filter((g) => g.implemented).length}種類をプレイ可能</span></Link>
          <Link to="/glossary" className="shortcut"><strong>用語辞典</strong><span>専門用語を検索</span></Link>
          <Link to="/techniques" className="shortcut"><strong>技法図鑑</strong><span>技法を検索・お気に入り</span></Link>
          <Link to="/analyze" className="shortcut"><strong>写真分析</strong><span>撮った写真の明暗・色・構図をチェック</span></Link>
          <Link to="/works" className="shortcut"><strong>作品ギャラリー</strong><span>{s.works.length ? `${s.works.length}件の作品` : '撮った写真を整理'}</span></Link>
          <Link to="/planner" className="shortcut"><strong>撮影計画（ビジュアルプランナー）</strong><span>{s.plans.length ? `${s.plans.length}件の計画` : 'テーマ・構図・光・色を設計'}</span></Link>
        </div>
      </section>

      <section>
        <h2>12の学習カテゴリ</h2>
        <div className="cat-grid">
          {categories.map((c) => (
            <Link key={c.id} to={`/learn/${c.id}`} className="cat-card">
              <span className="cat-icon big" aria-hidden>{c.icon}</span>
              <strong>{c.order}. {c.title}</strong>
              <span className="muted">{c.intro}</span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  )
}
