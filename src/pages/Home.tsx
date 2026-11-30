import { Icon } from '../components/Icon'
import { Link } from 'react-router-dom'
import { useState } from 'react'
import { categories, games, recommendedPath, techniqueById, techniques, terms } from '../data'
import { useStore } from '../lib/store'
import { overallProgress, recentVisited } from '../lib/progress'
import { Diagram } from '../components/diagrams'
import { navGroups } from '../lib/nav'
import { changelog } from '../data/changelog'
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

      <AboutSite />

      <section className="card news" aria-labelledby="news-title">
        <div className="news-head"><h2 id="news-title">最新の更新</h2><Link to="/changelog" className="more">更新履歴をすべて見る →</Link></div>
        <ul className="news-list">
          {changelog.slice(0, 3).map((e) => (
            <li key={e.title}><time dateTime={e.date} className="small muted">{e.date.replace(/-/g, '/')}</time><span className={`cl-kind ${e.kind === '追加' ? 'add' : e.kind === '改善' ? 'improve' : 'fix'}`}>{e.kind}</span><Link to="/changelog">{e.title}</Link></li>
          ))}
        </ul>
      </section>

      <section className="journey" aria-label="サイトの使い方">
        {navGroups.map((g, gi) => (
          <div key={g.id} className="journey-card" style={{ '--g': g.color } as React.CSSProperties}>
            <div className="journey-head">
              <span className="journey-icon"><Icon name={g.icon} size={22} /></span>
              <span><span className="journey-step">STEP {gi + 1}</span><strong>{g.title}</strong></span>
            </div>
            <p className="muted small">{g.lead}</p>
            <ul>
              {g.items.map((it) => (
                <li key={it.to}><Link to={it.to}><Icon name={it.icon} size={16} /><span><span className="j-label">{it.label}</span><span className="j-desc">{it.to === '/works' && s.works.length ? `${s.works.length}件の作品` : it.to === '/planner' && s.plans.length ? `${s.plans.length}件の計画` : it.desc}</span></span></Link></li>
              ))}
            </ul>
          </div>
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
        <h2>12の学習カテゴリ</h2>
        <div className="cat-grid">
          {categories.map((c) => (
            <Link key={c.id} to={`/learn/${c.id}`} className="cat-card" style={{ '--c': c.color } as React.CSSProperties}>
              <span className="cat-badge"><Icon name={c.icon} size={22} /></span>
              <strong>{c.order}. {c.title}</strong>
              <span className="muted">{c.intro}</span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  )
}

const ABOUT_KEY = 'vva:home:about-collapsed'

/** はじめての人向けの説明：このサイトは何か・何ができるか・どう始めるか */
function AboutSite() {
  const [collapsed, setCollapsed] = useState(() => { try { return localStorage.getItem(ABOUT_KEY) === '1' } catch { return false } })
  const toggle = () => { const v = !collapsed; setCollapsed(v); try { localStorage.setItem(ABOUT_KEY, v ? '1' : '0') } catch { /* 保存できなくても表示は切り替える */ } }
  const gameCount = games.filter((g) => g.implemented).length
  const features = [
    { icon: 'learn', title: '撮影の技法を学ぶ', to: '/learn', link: '学習カリキュラムへ', text: `構図・光・色・ポーズ・背景など${techniques.length}の技法を、自作の図解つきで解説。専門用語${terms.length}語はタップすると意味が出ます。` },
    { icon: 'game', title: '触って練習する', to: '/games', link: 'ミニゲームへ', text: `構図・光・色などを実際に動かして試す${gameCount}種類のミニゲーム。正解の理由も解説します。` },
    { icon: 'plan', title: '撮影の計画を立てる', to: '/planner', link: 'ビジュアルプランナーへ', text: 'テーマ・構図・光・配色・参考画像・ラフスケッチを1枚の計画にまとめ、撮影前に迷わないようにします。' },
    { icon: 'analyze', title: '好きな写真を分解して学ぶ', to: '/studio', link: '写真分解スタジオへ', text: '写真やイラストを構図・光・色・奥行きなどに分解し、画像の上に分析結果を重ねて表示。分析はこのブラウザの中だけで行います。' },
    { icon: 'recipe', title: '撮影レシピで再現する', to: '/recipes', link: '撮影レシピへ', text: '撮りたい表現を再現する手順を、標準機能・ギミック・編集の3つのやり方でまとめています。' },
    { icon: 'review', title: '振り返って上達する', to: '/review', link: '振り返りへ', text: '撮った写真をチェックリストで見直し、作品ギャラリーと学習進捗で成長を記録できます。' },
  ]
  return (
    <section className="about card" aria-labelledby="about-title">
      <div className="about-head">
        <div>
          <p className="eyebrow">はじめての方へ</p>
          <h2 id="about-title">このサイトでできること</h2>
        </div>
        <button type="button" className="btn ghost small" onClick={toggle} aria-expanded={!collapsed}>{collapsed ? '説明を開く' : '説明をたたむ'}</button>
      </div>
      <p className="about-lead">
        <strong>VRChat Visual Academy</strong> は、VRChatで「思い通りの写真」を撮るための考え方を学べる学習サイトです。
        写真・イラスト・映画で使われてきた構図や光の技法を、VRChatの撮影でそのまま使える形に置き換えて解説しています。
      </p>
      {!collapsed && (
        <>
          <p className="small muted about-for">こんな人に：VRChatで写真を撮り始めた人／なんとなく撮っていて、もっと思い通りに撮りたい人／写真やイラストの知識をVRChatの撮影に活かしたい人</p>
          <ul className="about-grid">
            {features.map((f) => (
              <li key={f.to}>
                <span className="about-icon"><Icon name={f.icon} size={22} /></span>
                <strong>{f.title}</strong>
                <span className="small">{f.text}</span>
                <Link to={f.to} className="small">{f.link} →</Link>
              </li>
            ))}
          </ul>
          <h3>はじめ方（3ステップ）</h3>
          <ol className="about-steps">
            <li><strong>基礎を読む</strong><span className="small">まずは<Link to="/learn/photo-composition">「写真の構図・画面設計」</Link>から。1つの技法は数分で読めます。</span></li>
            <li><strong>ミニゲームで試す</strong><span className="small"><Link to="/games/g01">構図のミニゲーム</Link>で、読んだ内容を手を動かして確かめます。</span></li>
            <li><strong>撮って見直す</strong><span className="small">VRChatで1枚撮り、<Link to="/studio">写真分解スタジオ</Link>や<Link to="/review">振り返り</Link>で見直します。</span></li>
          </ol>
          <ul className="about-notes small muted">
            <li>アカウント登録は不要です。学習の記録や写真は、このブラウザの中にだけ保存されます。</li>
            <li>本サイトは非公式の学習サイトで、VRChat Inc. とは関係ありません。VRChatの機能・操作は公式情報を確認してください。</li>
          </ul>
        </>
      )}
    </section>
  )
}
