import { Link, useParams } from 'react-router-dom'
import { techniqueById, termById, terms } from '../data'
import { toggleFavTerm, toggleLearnedTerm, useStore } from '../lib/store'
import { Breadcrumbs, FavButton, TermLinks } from '../components/ui'
import NotFound from './NotFound'

export default function GlossaryTerm() {
  const { id = '' } = useParams()
  const t = termById[id]
  const s = useStore((x) => ({ fav: x.favTerms.includes(id), learned: x.learnedTerms.includes(id) }))
  if (!t) return <NotFound />
  // 関連：明示的な関連＋同じ技法を参照する用語
  const related = Array.from(new Set([...(t.related ?? []), ...terms.filter((x) => x.id !== t.id && t.techniqueId && x.techniqueId === t.techniqueId).map((x) => x.id)])).slice(0, 10)
  const tech = t.techniqueId ? techniqueById[t.techniqueId] : undefined

  return (
    <div className="page narrow">
      <Breadcrumbs items={[{ to: '/glossary', label: '用語辞典' }, { label: t.name }]} />
      <p className="chips"><span className="chip">{t.category}</span></p>
      <h1>{t.name}{t.en && <span className="muted en"> {t.en}</span>}</h1>
      <div className="tech-actions">
        <FavButton on={s.fav} onClick={() => toggleFavTerm(t.id)} />
        <button type="button" className={`btn small ${s.learned ? 'ok' : 'ghost'}`} aria-pressed={s.learned} onClick={() => toggleLearnedTerm(t.id)}>{s.learned ? '✓ 習得済み' : '習得済みにする'}</button>
      </div>
      <section className="card">
        <h2>意味</h2><p className="one-line">{t.short}</p>
        <h2>初心者向けの説明</h2><p>{t.beginner}</p>
        <h2>使用例</h2><p>「{t.example.replace(/^「|」$/g, '')}」</p>
      </section>
      {tech && (
        <section className="card">
          <h2>詳しく学ぶ</h2>
          <Link to={`/technique/${tech.id}`} className="next-card"><strong>{tech.name}</strong><span>{tech.oneLine}</span></Link>
        </section>
      )}
      {related.length > 0 && <section><h2>関連用語</h2><TermLinks ids={related} /></section>}
    </div>
  )
}
