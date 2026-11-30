import { Icon } from '../components/Icon'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { createPlan } from '../lib/plans'
import { categoryById, categoryTechniqueIds, challenges, techniqueById, termById } from '../data'
import { update, useStore } from '../lib/store'
import { categoryProgress } from '../lib/progress'
import { Breadcrumbs, DifficultyChip, GameLinks, ProgressBar, RefLinks } from '../components/ui'
import { Term } from '../components/Term'
import NotFound from './NotFound'

export default function CategoryPage() {
  const { cid = '' } = useParams()
  const c = categoryById[cid]
  const s = useStore((x) => x)
  const nav = useNavigate()
  if (!c) return <NotFound />
  const ids = categoryTechniqueIds(c.id)
  const p = categoryProgress(s, c.id)

  return (
    <div className="page">
      <Breadcrumbs items={[{ to: '/learn', label: '学習カリキュラム' }, { label: c.title }]} />
      <h1 className="cat-title" style={{ '--c': c.color } as React.CSSProperties}><span className="cat-badge lg"><Icon name={c.icon} size={28} /></span>{c.order}. {c.title}</h1>
      <p className="lead">{c.intro}</p>
      <ProgressBar pct={p.pct} label={`このカテゴリの進捗 ${p.done}/${p.total}`} />

      <section className={`card overview ${c.id === 'vrchat' ? 'warn' : ''}`}>
        <h2>このカテゴリについて</h2>
        {c.overview.map((t, i) => <p key={i}>{t}</p>)}
      </section>

      <section>
        <h2>技法レッスン</h2>
        <div className="tech-grid">
          {ids.map((id) => {
            const t = techniqueById[id]
            return (
              <Link key={id} to={`/technique/${id}`} className={`tech-card ${s.completed[id] ? 'done' : ''}`} style={{ '--c': categoryById[t.category].color } as React.CSSProperties}>
                <span className="tech-card-top"><DifficultyChip d={t.difficulty} />{s.completed[id] && <span className="chip small ok">学習済み</span>}{t.category !== c.id && <span className="chip small">他カテゴリ</span>}</span>
                <strong>{t.name}</strong>
                <span className="muted">{t.oneLine}</span>
              </Link>
            )
          })}
        </div>
      </section>

      <section>
        <h2>学習項目一覧</h2>
        <p className="muted">仕様の学習項目と、それを学べるページの対応表です。用語はタップで解説が開きます。</p>
        <table className="topic-table">
          <tbody>
            {c.topics.map((tp, i) => (
              <tr key={i}>
                <td>{tp.label}</td>
                <td>
                  {tp.techniqueId && <Link to={`/technique/${tp.techniqueId}`}>{techniqueById[tp.techniqueId]?.name}</Link>}
                  {tp.termId && termById[tp.termId] && <>用語：<Term id={tp.termId} /></>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {c.id === 'project' && (
        <section>
          <h2>撮影課題</h2>
          <p className="muted">学んだ技法を組み合わせて作品を作りましょう。撮影できたらチェックを入れてください（進捗に記録されます）。</p>
          <div className="challenge-list">
            {challenges.map((ch) => (
              <label key={ch.id} className={`challenge card ${s.challenges[ch.id] ? 'done' : ''}`}>
                <input type="checkbox" checked={!!s.challenges[ch.id]} onChange={() => update((st) => ({ ...st, challenges: { ...st.challenges, [ch.id]: !st.challenges[ch.id] } }))} />
                <span>
                  <strong>{ch.title}</strong>
                  <span className="muted">ヒント：{ch.hint}</span>
                  <span className="chips">{ch.techniques.map((tid) => <Link key={tid} className="chip link small" to={`/technique/${tid}`}>{techniqueById[tid]?.name}</Link>)}</span>
                  <span><button type="button" className="btn ghost small" onClick={(e) => { e.preventDefault(); nav(`/planner/${createPlan({ challengeId: ch.id })}/edit`) }}>この課題で撮影計画を作る →</button></span>
                </span>
              </label>
            ))}
          </div>
        </section>
      )}

      <section>
        <h2>関連ミニゲーム</h2>
        <GameLinks ids={c.relatedGames} />
      </section>
      <section>
        <h2>参考資料</h2>
        <RefLinks ids={c.referenceIds} />
      </section>
    </div>
  )
}
