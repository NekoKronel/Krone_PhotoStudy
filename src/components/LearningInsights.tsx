import { Link } from 'react-router-dom'
import { games } from '../data'
import type { AppState } from '../lib/store'
import { activityByDay, categoryStats, dayKey, gameTrend, recommendations, streaks } from '../lib/insights'

function Heatmap({ s }: { s: AppState }) {
  const m = activityByDay(s.history)
  const today = new Date(); today.setHours(0, 0, 0, 0)
  const start = new Date(today); start.setDate(start.getDate() - 7 * 11 - today.getDay()) // 12週間・日曜始まり
  const cells: { d: Date; n: number }[] = []
  for (let d = new Date(start); d <= today; d.setDate(d.getDate() + 1)) cells.push({ d: new Date(d), n: m.get(dayKey(d.getTime())) ?? 0 })
  const lv = (n: number) => (n === 0 ? 0 : n < 3 ? 1 : n < 8 ? 2 : n < 15 ? 3 : 4)
  return (
    <div className="heatmap-wrap">
      <svg viewBox={`0 0 ${12 * 14 + 2} ${7 * 14 + 2}`} className="heatmap" role="img" aria-label="過去12週間の学習カレンダー">
        {cells.map((c, i) => (
          <rect key={i} x={Math.floor(i / 7) * 14 + 1} y={(i % 7) * 14 + 1} width={12} height={12} rx={2} className={`hm${lv(c.n)}`}>
            <title>{`${c.d.getMonth() + 1}/${c.d.getDate()}：${c.n}件`}</title>
          </rect>
        ))}
      </svg>
      <div className="small muted heat-legend">少 {[0, 1, 2, 3, 4].map((l) => <svg key={l} width="12" height="12"><rect width="12" height="12" rx="2" className={`hm${l}`} /></svg>)} 多</div>
    </div>
  )
}

export function Sparkline({ values }: { values: number[] }) {
  if (values.length < 2) return <span className="muted small">{values.length ? `${values[0]}` : '—'}</span>
  const w = 80, h = 22
  const pts = values.map((v, i) => `${(i / (values.length - 1)) * w},${h - (v / 100) * (h - 2) - 1}`).join(' ')
  return <svg width={w} height={h} className="spark" aria-label={`直近の得点 ${values.join('、')}`}><polyline points={pts} fill="none" stroke="var(--brand-2)" strokeWidth={1.6} /><circle cx={w} cy={h - (values[values.length - 1] / 100) * (h - 2) - 1} r={2.2} fill="var(--accent)" /></svg>
}

export function LearningInsights({ s }: { s: AppState }) {
  const st = streaks(s.history)
  const weekAgo = Date.now() - 7 * 86400000
  const week = s.history.filter((e) => e.t >= weekAgo)
  const cats = categoryStats(s)
  const recs = recommendations(s)
  return (
    <>
      <section className="card">
        <h2>学習の記録</h2>
        <div className="insight-top">
          <Heatmap s={s} />
          <ul className="stats">
            <li><span>連続学習</span><strong>{st.current}日</strong><small>最長 {st.best}日</small></li>
            <li><span>学習した日数</span><strong>{st.activeDays}日</strong><small>合計</small></li>
            <li><span>この7日間</span><strong>{week.length}件</strong><small>閲覧 {week.filter((e) => e.type === 'visit').length}・クイズ {week.filter((e) => e.type === 'quiz').length}・ゲーム {week.filter((e) => e.type === 'game').length}</small></li>
          </ul>
        </div>
      </section>
      <div className="grid-2">
        <section className="card">
          <h2>おすすめの次の一歩</h2>
          {recs.length ? <ul className="rec-list">{recs.map((r, i) => <li key={i}><span className="muted small">{r.text}</span><Link to={r.to}>{r.label} →</Link></li>)}</ul> : <p className="muted">すべて順調です！</p>}
        </section>
        <section className="card">
          <h2>カテゴリ別の理解度</h2>
          <table className="topic-table compact">
            <thead><tr><th>カテゴリ</th><th>学習済み</th><th>クイズ</th><th>理解度</th></tr></thead>
            <tbody>{cats.map((x) => (
              <tr key={x.c.id}><td><Link to={`/learn/${x.c.id}`}>{x.c.short}</Link></td><td>{Math.round(x.completion * 100)}%</td><td>{x.quizAcc === null ? '—' : `${Math.round(x.quizAcc * 100)}%（${x.quizN}問）`}</td>
                <td><span className="mastery"><span style={{ width: `${Math.round(x.mastery * 100)}%` }} /></span></td></tr>
            ))}</tbody>
          </table>
          <p className="muted small">理解度＝学習済み率・クイズ正答率・関連ゲームの最高点の平均（未挑戦の要素は除外）。</p>
        </section>
      </div>
      <section className="card">
        <h2>ゲーム成績の推移</h2>
        <table className="topic-table compact">
          <thead><tr><th>ゲーム</th><th>最高点</th><th>挑戦</th><th>直近の推移</th></tr></thead>
          <tbody>{games.filter((g) => g.implemented).map((g) => (
            <tr key={g.id}><td><Link to={`/games/${g.id}`}>{String(g.no).padStart(2, '0')} {g.title}</Link></td><td>{s.games[g.id]?.best ?? '—'}</td><td>{s.games[g.id]?.plays ?? 0}</td><td><Sparkline values={gameTrend(s.history, g.id)} /></td></tr>
          ))}</tbody>
        </table>
      </section>
    </>
  )
}
