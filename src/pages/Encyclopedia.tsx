import { Icon } from '../components/Icon'
import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { categories, categoryById, techniques } from '../data'
import { toggleFavTechnique, useStore } from '../lib/store'
import { plain } from '../components/Term'
import { DifficultyChip } from '../components/ui'

const kinds = ['構図', 'カメラ', 'アングル', 'ポーズ', '光', '影', '色', '背景', 'パース', '演出', '編集', 'VRChat']

export default function Encyclopedia() {
  const [params, setParams] = useSearchParams()
  const [q, setQ] = useState(params.get('q') ?? '')
  const [cat, setCat] = useState(params.get('cat') ?? '')
  const [diff, setDiff] = useState(params.get('d') ?? '')
  const [tag, setTag] = useState(params.get('tag') ?? '')
  const [favOnly, setFavOnly] = useState(false)
  const favs = useStore((s) => s.favTechniques)
  const done = useStore((s) => s.completed)

  const allTags = useMemo(() => {
    const m = new Map<string, number>()
    techniques.forEach((t) => t.tags.forEach((g) => m.set(g, (m.get(g) ?? 0) + 1)))
    return [...m.entries()].sort((a, b) => b[1] - a[1]).map(([g]) => g)
  }, [])

  const list = techniques.filter((t) => {
    if (cat && t.category !== cat) return false
    if (diff && String(t.difficulty) !== diff) return false
    if (tag && !t.tags.includes(tag)) return false
    if (favOnly && !favs.includes(t.id)) return false
    if (q) {
      const hay = [t.name, t.oneLine, plain(t.levels.beginner), plain(t.levels.intermediate), t.tags.join(' '), t.effects.join(' ')].join(' ').toLowerCase()
      if (!q.toLowerCase().split(/\s+/).every((w) => hay.includes(w))) return false
    }
    return true
  })

  const sync = (k: string, v: string) => {
    const p = new URLSearchParams(params)
    if (v) p.set(k, v); else p.delete(k)
    setParams(p, { replace: true })
  }

  return (
    <div className="page">
      <h1>技法図鑑</h1>
      <p className="lead">撮影やビジュアル表現に使える技法を一覧で探せます。キーワード・分類・難易度・タグで絞り込み、★でお気に入りに登録できます。</p>
      <div className="filters card">
        <input type="search" placeholder="技法名・キーワードで検索（例：逆光、余白、ボケ）" value={q} onChange={(e) => { setQ(e.target.value); sync('q', e.target.value) }} aria-label="技法を検索" />
        <div className="filter-row">
          <select value={cat} onChange={(e) => { setCat(e.target.value); sync('cat', e.target.value) }} aria-label="カテゴリ">
            <option value="">すべてのカテゴリ</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.order}. {c.title}</option>)}
          </select>
          <select value={diff} onChange={(e) => { setDiff(e.target.value); sync('d', e.target.value) }} aria-label="難易度">
            <option value="">すべての難易度</option><option value="1">初級</option><option value="2">中級</option><option value="3">上級</option>
          </select>
          <label className="check"><input type="checkbox" checked={favOnly} onChange={(e) => setFavOnly(e.target.checked)} /> お気に入りのみ</label>
        </div>
        <div className="chips">
          <span className="muted small">分類：</span>
          {kinds.map((k) => <button key={k} type="button" className={`chip ${q === k ? 'active' : ''}`} onClick={() => { const v = q === k ? '' : k; setQ(v); sync('q', v) }}>{k}</button>)}
        </div>
        <div className="chips">
          <span className="muted small">タグ：</span>
          {allTags.map((g) => <button key={g} type="button" className={`chip small ${tag === g ? 'active' : ''}`} onClick={() => { const v = tag === g ? '' : g; setTag(v); sync('tag', v) }}>#{g}</button>)}
        </div>
      </div>
      <p className="muted">{list.length}件の技法</p>
      <div className="tech-grid">
        {list.map((t) => (
          <div key={t.id} className={`tech-card ${done[t.id] ? 'done' : ''}`} style={{ '--c': categoryById[t.category].color } as React.CSSProperties}>
            <span className="tech-card-top">
              <DifficultyChip d={t.difficulty} />
              <span className="chip small cat-chip"><Icon name={categoryById[t.category].icon} size={12} />{categoryById[t.category].short}</span>
              <button type="button" className={`star ${favs.includes(t.id) ? 'on' : ''}`} aria-pressed={favs.includes(t.id)} aria-label="お気に入り" onClick={() => toggleFavTechnique(t.id)}>{favs.includes(t.id) ? '★' : '☆'}</button>
            </span>
            <Link to={`/technique/${t.id}`} className="stretched"><strong>{t.name}</strong></Link>
            <span className="muted">{t.oneLine}</span>
          </div>
        ))}
      </div>
      {!list.length && <p>条件に合う技法が見つかりませんでした。用語辞典も検索してみてください：<Link to={`/glossary?q=${encodeURIComponent(q)}`}>「{q}」を用語辞典で探す</Link></p>}
    </div>
  )
}
