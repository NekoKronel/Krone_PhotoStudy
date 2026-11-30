import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { analysisLayers, analysisFeatures, difficultyLabel, featureById, recipeMoods, recipes } from '../data/studio'
import { useStore } from '../lib/store'
import { matchRecipes } from '../lib/recipeGen'
import { DifficultyChip } from '../components/ui'

/** Photo Recipe Finder：撮りたい表現・雰囲気・特徴から撮影レシピを探す */
export default function Recipes() {
  const [params, setParams] = useSearchParams()
  const [q, setQ] = useState(params.get('q') ?? '')
  const [mood, setMood] = useState(params.get('mood') ?? '')
  const [feats, setFeats] = useState<string[]>(params.get('f')?.split(',').filter((x) => featureById[x]) ?? [])
  const [diff, setDiff] = useState('')
  const [fromId, setFromId] = useState('')
  const analyses = useStore((s) => s.analyses)
  const used = useMemo(() => new Set(recipes.flatMap((r) => r.features)), [])
  const from = analyses.find((a) => a.id === fromId)
  const matchScore = useMemo(() => (from ? new Map(matchRecipes(from.result).map((m) => [m.recipe.id, m])) : null), [from])

  const list = recipes
    .filter((r) => !mood || r.moods.includes(mood))
    .filter((r) => !diff || String(r.difficulty) === diff)
    .filter((r) => feats.every((f) => r.features.includes(f)))
    .filter((r) => !q || [r.title, r.oneLine, ...r.moods, ...r.features.map((f) => featureById[f].name), ...r.steps].join(' ').toLowerCase().includes(q.toLowerCase()))
    .filter((r) => !matchScore || matchScore.has(r.id))
    .sort((a, b) => (matchScore ? (matchScore.get(b.id)!.score - matchScore.get(a.id)!.score) : 0))

  const syncF = (next: string[]) => { setFeats(next); const p = new URLSearchParams(params); if (next.length) p.set('f', next.join(',')); else p.delete('f'); setParams(p, { replace: true }) }

  return (
    <div className="page">
      <h1>撮影レシピ（Photo Recipe Finder）</h1>
      <p className="lead">撮りたい表現を再現するための「撮影レシピ」を探せます。各レシピには、構図・カメラ・ライティング・色・技法・ギミック・手順・仕上げと、標準機能／ギミック／編集の3つの再現方法をまとめています。好きな写真を<Link to="/studio">写真分解スタジオ</Link>で分析すると、その写真専用のレシピを自動で作れます。</p>
      <div className="filters card">
        <input type="search" placeholder="キーワードで探す（例：逆光、魚眼、夜景、ボケ）" value={q} onChange={(e) => setQ(e.target.value)} aria-label="レシピを検索" />
        <div className="filter-row">
          <select value={mood} onChange={(e) => setMood(e.target.value)} aria-label="雰囲気"><option value="">すべての雰囲気</option>{recipeMoods.map((m) => <option key={m}>{m}</option>)}</select>
          <select value={diff} onChange={(e) => setDiff(e.target.value)} aria-label="難易度"><option value="">すべての難易度</option>{([1, 2, 3] as const).map((d) => <option key={d} value={d}>{difficultyLabel[d]}</option>)}</select>
          {analyses.length > 0 && <select value={fromId} onChange={(e) => setFromId(e.target.value)} aria-label="分析した写真から探す"><option value="">分析した写真に近いレシピを探す…</option>{analyses.map((a) => <option key={a.id} value={a.id}>{a.title}</option>)}</select>}
        </div>
        <details>
          <summary className="small">写真の特徴で絞り込む{feats.length ? `（${feats.length}件選択中）` : ''}</summary>
          {analysisLayers.filter((l) => l.id !== 'mood').map((l) => {
            const fs = analysisFeatures.filter((f) => f.layer === l.id && used.has(f.id))
            if (!fs.length) return null
            return <div key={l.id} className="chips"><span className="small" style={{ color: l.color, minWidth: '6em' }}>{l.name}</span>{fs.map((f) => <button key={f.id} type="button" className={`chip small ${feats.includes(f.id) ? 'active' : ''}`} onClick={() => syncF(feats.includes(f.id) ? feats.filter((x) => x !== f.id) : [...feats, f.id])}>{f.name}</button>)}</div>
          })}
          {feats.length > 0 && <button type="button" className="btn ghost small" onClick={() => syncF([])}>特徴の選択を解除</button>}
        </details>
      </div>
      <p className="muted">{list.length}件のレシピ</p>
      <div className="tech-grid">
        {list.map((r) => (
          <div key={r.id} className="tech-card recipe-card">
            <span className="tech-card-top"><DifficultyChip d={r.difficulty} />{r.moods.map((m) => <span key={m} className="chip small">{m}</span>)}</span>
            <Link to={`/recipes/${r.id}`} className="stretched"><strong>{r.title}</strong></Link>
            <span className="muted">{r.oneLine}</span>
            <span className="chips">{(matchScore ? matchScore.get(r.id)!.shared : r.features.slice(0, 4)).map((f) => <span key={f} className={`chip small ${matchScore ? 'ok' : ''}`}>{featureById[f].name}</span>)}</span>
          </div>
        ))}
      </div>
      {!list.length && <p>条件に合うレシピが見つかりませんでした。条件を減らすか、<Link to="/studio">写真を分析</Link>してその写真専用のレシピを作ってみましょう。</p>}
    </div>
  )
}
