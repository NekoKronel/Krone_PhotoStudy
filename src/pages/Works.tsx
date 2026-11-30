import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useStore } from '../lib/store'
import { createWork } from '../lib/plans'
import { StoredImage } from '../lib/imageStore'
import { ImagePicker } from '../components/ImagePicker'

interface Item { key: string; title: string; image: string; date: string; tags: string[]; world?: string; to: string; source: '作品' | '撮影計画'; reviewed: boolean }

export default function Works() {
  const works = useStore((s) => s.works)
  const plans = useStore((s) => s.plans)
  const reviews = useStore((s) => s.reviews)
  const nav = useNavigate()
  const [tag, setTag] = useState('')
  const [q, setQ] = useState('')
  const [order, setOrder] = useState<'new' | 'old'>('new')

  const linkedPlanIds = new Set(works.map((w) => w.planId).filter(Boolean))
  const items: Item[] = [
    ...works.map((w) => ({ key: w.id, title: w.title, image: w.image, date: w.shotAt || new Date(w.createdAt).toISOString().slice(0, 10), tags: w.tags, world: w.world, to: `/works/${w.id}`, source: '作品' as const, reviewed: !!w.reviewId })),
    // 作品として登録されていない「計画の完成写真」もギャラリーに並べる
    ...plans.filter((p) => p.resultImage && !linkedPlanIds.has(p.id)).map((p) => ({ key: p.id, title: p.title, image: p.resultImage!, date: new Date(p.updatedAt).toISOString().slice(0, 10), tags: [], to: `/planner/${p.id}`, source: '撮影計画' as const, reviewed: !!p.reviewId })),
  ]
  const tags = Array.from(new Set(items.flatMap((i) => i.tags))).sort()
  const list = items
    .filter((i) => !tag || i.tags.includes(tag))
    .filter((i) => !q || `${i.title} ${i.world ?? ''} ${i.tags.join(' ')}`.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => (order === 'new' ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date)))

  return (
    <div className="page">
      <h1>作品ギャラリー</h1>
      <p className="lead">撮影した写真を作品として管理します。タグ・ワールド名・撮影日を付けて整理し、作品ごとに画像分析と振り返りを紐付けられます。</p>
      <section className="card">
        <h2>作品を追加</h2>
        <ImagePicker label="写真を追加" onAdd={(ref) => nav(`/works/${createWork(ref)}`)} />
      </section>
      <div className="filters card">
        <input type="search" placeholder="タイトル・ワールド名・タグで検索" value={q} onChange={(e) => setQ(e.target.value)} aria-label="作品を検索" />
        <div className="chips">
          <button type="button" className={`chip ${!tag ? 'active' : ''}`} onClick={() => setTag('')}>すべて</button>
          {tags.map((t) => <button key={t} type="button" className={`chip ${tag === t ? 'active' : ''}`} onClick={() => setTag(t)}>#{t}</button>)}
          <select value={order} onChange={(e) => setOrder(e.target.value as 'new' | 'old')} aria-label="並び順" style={{ marginLeft: 'auto' }}><option value="new">新しい順</option><option value="old">古い順</option></select>
        </div>
      </div>
      <p className="muted small">{list.length}件 ／ 振り返り {reviews.length}件</p>
      {list.length === 0 ? <p className="muted">まだ作品がありません。</p> : (
        <div className="gallery">
          {list.map((i) => (
            <Link key={i.key} to={i.to} className="gallery-item">
              <StoredImage refId={i.image} alt={i.title} />
              <span className="gallery-cap">
                <strong>{i.title}</strong>
                <span className="small">{i.date}{i.world ? ` ・ ${i.world}` : ''}</span>
                <span className="chips">{i.source === '撮影計画' && <span className="chip small">計画の完成写真</span>}{i.reviewed && <span className="chip small ok">振り返り済み</span>}{i.tags.map((t) => <span key={t} className="chip small">#{t}</span>)}</span>
              </span>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
