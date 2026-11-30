import { Icon } from '../components/Icon'
import { Link } from 'react-router-dom'
import { categories, recommendedPath, techniqueById } from '../data'
import { useStore } from '../lib/store'
import { categoryProgress } from '../lib/progress'
import { ProgressBar } from '../components/ui'

export default function Curriculum() {
  const s = useStore((x) => x)
  return (
    <div className="page">
      <h1>学習カリキュラム</h1>
      <p className="lead">12のカテゴリで、写真・イラスト・映像の技法とVRChatでの実践方法を体系的に学べます。各技法ページには3段階（初級・中級・上級）の解説、図解、作例、VRChatでの使い方、失敗例、実践課題、クイズがあります。</p>

      <section className="card path">
        <h2>初心者におすすめの学習順序</h2>
        <ol className="path-list">
          {recommendedPath.map((id) => (
            <li key={id} className={s.completed[id] ? 'done' : ''}>
              <Link to={`/technique/${id}`}>{techniqueById[id].name}</Link>
              {s.completed[id] && <span className="chip small ok">学習済み</span>}
            </li>
          ))}
        </ol>
      </section>

      <div className="cat-grid">
        {categories.map((c) => {
          const p = categoryProgress(s, c.id)
          return (
            <Link key={c.id} to={`/learn/${c.id}`} className="cat-card" style={{ '--c': c.color } as React.CSSProperties}>
              <span className="cat-badge"><Icon name={c.icon} size={22} /></span>
              <strong>{c.order}. {c.title}</strong>
              <span className="muted">{c.intro}</span>
              <ProgressBar pct={p.pct} label={`${p.done}/${p.total} 技法`} />
            </Link>
          )
        })}
      </div>
    </div>
  )
}
