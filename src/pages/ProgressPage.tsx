import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { challenges, gameById, games, recommendedPath, techniqueById, termById } from '../data'
import { exportData, importData, resetAll, useStore } from '../lib/store'
import { allImages, restoreImages } from '../lib/imageStore'
import { overallProgress } from '../lib/progress'
import { ProgressBar } from '../components/ui'

export default function ProgressPage() {
  const s = useStore((x) => x)
  const p = overallProgress(s)
  const fileRef = useRef<HTMLInputElement>(null)
  const [msg, setMsg] = useState('')

  const download = async () => {
    const data = JSON.parse(exportData())
    data.images = await allImages() // 参考画像・スケッチ・完成写真（IndexedDB）も含める
    const blob = new Blob([JSON.stringify(data)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `vva-progress-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  return (
    <div className="page">
      <h1>学習進捗</h1>
      <p className="lead">進捗はこのブラウザ内（localStorage）に保存されます。別のブラウザや端末に移す場合はバックアップを使ってください。</p>
      <div className="grid-2">
        <section className="card">
          <h2>全体</h2>
          <ProgressBar pct={p.pct} label={`学習済み技法 ${p.techniquesDone}/${p.techniquesTotal}`} />
          <ul className="stats">
            <li><span>クイズ正答率</span><strong>{p.quizAnswered ? `${p.quizRate}%` : '—'}</strong><small>{p.quizCorrect}/{p.quizAnswered}正解（全{p.quizTotal}問）</small></li>
            <li><span>撮影計画／振り返り</span><strong>{s.plans.length}／{s.reviews.length}</strong><small>件</small></li>
            <li><span>撮影課題</span><strong>{challenges.filter((c) => s.challenges[c.id]).length}/{challenges.length}</strong><small>達成</small></li>
            <li><span>習得済み用語</span><strong>{p.termsLearned}</strong><small>/{p.termsTotal}</small></li>
          </ul>
        </section>
        <section className="card">
          <h2>カテゴリ別</h2>
          {p.categories.map(({ c, pct, done, total }) => (
            <Link key={c.id} to={`/learn/${c.id}`} className="cat-progress"><ProgressBar pct={pct} label={`${c.order}. ${c.title}（${done}/${total}）`} /></Link>
          ))}
        </section>
      </div>

      <section className="card">
        <h2>ミニゲームの成績</h2>
        <table className="topic-table">
          <thead><tr><th>ゲーム</th><th>最高点</th><th>前回</th><th>挑戦回数</th></tr></thead>
          <tbody>
            {games.filter((g) => g.implemented).map((g) => {
              const r = s.games[g.id]
              return <tr key={g.id}><td><Link to={`/games/${g.id}`}>{g.title}</Link></td><td>{r ? r.best : '—'}</td><td>{r ? r.last : '—'}</td><td>{r?.plays ?? 0}</td></tr>
            })}
          </tbody>
        </table>
        {Object.keys(s.games).filter((id) => !gameById[id]?.implemented).length > 0 && <p className="muted small">※未実装ゲームの記録は表示していません。</p>}
      </section>

      <div className="grid-2">
        <section className="card">
          <h2>おすすめ学習順序</h2>
          <ol className="path-list">{recommendedPath.map((id) => <li key={id} className={s.completed[id] ? 'done' : ''}><Link to={`/technique/${id}`}>{techniqueById[id].name}</Link>{s.completed[id] && <span className="chip small ok">済</span>}</li>)}</ol>
        </section>
        <section className="card">
          <h2>お気に入り</h2>
          <h3>技法</h3>
          {s.favTechniques.length ? <ul className="link-list">{s.favTechniques.filter((id) => techniqueById[id]).map((id) => <li key={id}><Link to={`/technique/${id}`}>{techniqueById[id].name}</Link></li>)}</ul> : <p className="muted">技法ページの「☆お気に入り」で追加できます。</p>}
          <h3>用語</h3>
          {s.favTerms.length ? <ul className="link-list">{s.favTerms.filter((id) => termById[id]).map((id) => <li key={id}><Link to={`/glossary/${id}`}>{termById[id].name}</Link></li>)}</ul> : <p className="muted">用語辞典の☆で追加できます。</p>}
        </section>
      </div>

      <section className="card">
        <h2>データのバックアップ</h2>
        <div className="btn-row">
          <button type="button" className="btn ghost" onClick={download}>進捗をファイルに保存</button>
          <button type="button" className="btn ghost" onClick={() => fileRef.current?.click()}>ファイルから復元</button>
          <input ref={fileRef} type="file" accept="application/json" hidden onChange={async (e) => {
            const f = e.target.files?.[0]
            if (!f) return
            try { const d = JSON.parse(await f.text()); if (d.images) await restoreImages(d.images); delete d.images; importData(JSON.stringify(d)); setMsg('復元しました。') } catch (err) { setMsg(`復元できませんでした：${(err as Error).message}`) }
            e.target.value = ''
          }} />
          <button type="button" className="btn danger" onClick={() => { if (confirm('すべての学習進捗・お気に入り・ゲーム記録を削除します。よろしいですか？')) { resetAll(); setMsg('リセットしました。') } }}>すべてリセット</button>
        </div>
        {msg && <p role="status">{msg}</p>}
      </section>
    </div>
  )
}
