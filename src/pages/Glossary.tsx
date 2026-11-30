import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { terms } from '../data'
import type { TermCategory } from '../data/types'
import { toggleFavTerm, toggleLearnedTerm, useStore } from '../lib/store'

const cats: TermCategory[] = ['写真', '構図', 'イラスト', '色彩', 'ライティング', '背景・パース', '映像', 'VRChat', '編集']

export default function Glossary() {
  const [params] = useSearchParams()
  const [q, setQ] = useState(params.get('q') ?? '')
  const [cat, setCat] = useState<string>('')
  const [mode, setMode] = useState<'all' | 'fav' | 'learned' | 'unlearned'>('all')
  const favs = useStore((s) => s.favTerms)
  const learned = useStore((s) => s.learnedTerms)

  const list = terms
    .filter((t) => !cat || t.category === cat)
    .filter((t) => mode === 'all' || (mode === 'fav' ? favs.includes(t.id) : mode === 'learned' ? learned.includes(t.id) : !learned.includes(t.id)))
    .filter((t) => {
      if (!q) return true
      const hay = `${t.name} ${t.reading ?? ''} ${t.en ?? ''} ${t.short} ${t.beginner}`.toLowerCase()
      return hay.includes(q.toLowerCase())
    })
    .sort((a, b) => a.name.localeCompare(b.name, 'ja'))

  return (
    <div className="page">
      <h1>用語辞典</h1>
      <p className="lead">写真・構図・イラスト・色彩・ライティング・映像・VRChat・編集の専門用語 {terms.length}語。本文中の点線の用語はタップ（クリック）するとその場で解説が開きます。</p>
      <div className="filters card">
        <input type="search" placeholder="用語を検索（日本語・英語）" value={q} onChange={(e) => setQ(e.target.value)} aria-label="用語を検索" />
        <div className="chips">
          <button type="button" className={`chip ${!cat ? 'active' : ''}`} onClick={() => setCat('')}>すべて</button>
          {cats.map((c) => <button key={c} type="button" className={`chip ${cat === c ? 'active' : ''}`} onClick={() => setCat(c)}>{c}</button>)}
        </div>
        <div className="chips">
          {([['all', 'すべて'], ['fav', 'お気に入り'], ['learned', '習得済み'], ['unlearned', '未習得']] as const).map(([k, l]) => (
            <button key={k} type="button" className={`chip small ${mode === k ? 'active' : ''}`} onClick={() => setMode(k)}>{l}</button>
          ))}
        </div>
      </div>
      <p className="muted">{list.length}語</p>
      <dl className="term-list">
        {list.map((t) => (
          <div key={t.id} className="term-row card">
            <dt>
              <Link to={`/glossary/${t.id}`}>{t.name}</Link>
              {t.en && <span className="muted small"> {t.en}</span>}
              <span className="chip small">{t.category}</span>
              <span className="row-actions">
                <button type="button" className={`star ${favs.includes(t.id) ? 'on' : ''}`} aria-pressed={favs.includes(t.id)} aria-label="お気に入り" onClick={() => toggleFavTerm(t.id)}>{favs.includes(t.id) ? '★' : '☆'}</button>
                <button type="button" className={`chip small ${learned.includes(t.id) ? 'ok' : ''}`} aria-pressed={learned.includes(t.id)} onClick={() => toggleLearnedTerm(t.id)}>{learned.includes(t.id) ? '✓ 習得済み' : '習得済みにする'}</button>
              </span>
            </dt>
            <dd>{t.short}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}
