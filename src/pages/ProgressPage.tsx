import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { challenges, recommendedPath, techniqueById, termById } from '../data'
import { resetAll, useStore } from '../lib/store'
import { buildBackup, currentSummary, restoreBackup, restoreConfirmText, summarize, undoInfo, undoRestore } from '../lib/backup'
import { overallProgress } from '../lib/progress'
import { ProgressBar } from '../components/ui'
import { LearningInsights } from '../components/LearningInsights'

export default function ProgressPage() {
  const s = useStore((x) => x)
  const p = overallProgress(s)
  const fileRef = useRef<HTMLInputElement>(null)
  const [msg, setMsg] = useState('')
  const [undo, setUndo] = useState(undoInfo())

  const download = async () => {
    const blob = new Blob([await buildBackup(true)], { type: 'application/json' })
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

      <LearningInsights s={s} />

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
        <p className="muted small">画像を含むすべてのデータを1つのファイルに保存・復元できます。別の端末と同期するには <Link to="/sync">アカウント・クラウド同期</Link> も使えます。</p>
        <div className="btn-row">
          <button type="button" className="btn ghost" onClick={download}>進捗をファイルに保存</button>
          <button type="button" className="btn ghost" onClick={() => fileRef.current?.click()}>ファイルから復元</button>
          <input ref={fileRef} type="file" accept="application/json" hidden onChange={async (e) => {
            const f = e.target.files?.[0]
            if (!f) return
            e.target.value = ''
            try {
              const text = await f.text()
              let sum
              try { sum = summarize(text) } catch { throw new Error('バックアップファイルとして読み込めませんでした（JSON形式ではありません）') }
              if (!confirm(restoreConfirmText(sum, currentSummary()))) return
              const saved = await restoreBackup(text)
              setUndo(undoInfo())
              setMsg(saved ? '復元しました。元に戻したい場合は「復元を取り消す」を押してください。' : '復元しました。※容量不足のため、復元前のデータを退避できませんでした（取り消しはできません）。')
            } catch (err) { setMsg(`復元できませんでした：${(err as Error).message}`) }
          }} />
          {undo && <button type="button" className="btn ghost" onClick={() => { if (confirm(`${new Date(undo).toLocaleString('ja-JP')} の復元を取り消し、復元する前のデータに戻します。よろしいですか？`)) { undoRestore(); setUndo(null); setMsg('復元を取り消し、元のデータに戻しました。') } }}>復元を取り消す</button>}
          <button type="button" className="btn danger" onClick={() => { if (confirm('すべての学習進捗・お気に入り・ゲーム記録・撮影計画・作品・写真分析を削除します。この操作は取り消せません。先に「進捗をファイルに保存」でバックアップすることをおすすめします。よろしいですか？')) { resetAll(); setMsg('リセットしました。') } }}>すべてリセット</button>
        </div>
        {msg && <p role="status">{msg}</p>}
      </section>
    </div>
  )
}
