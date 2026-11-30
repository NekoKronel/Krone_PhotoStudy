import { Link } from 'react-router-dom'
import { games } from '../data'
import { useStore } from '../lib/store'

export default function Games() {
  const rec = useStore((s) => s.games)
  return (
    <div className="page">
      <h1>ミニゲーム・練習室</h1>
      <p className="lead">ドラッグ・光源操作・色選択・比較を通して、技法を体で覚える練習室です。各ゲームの後には、なぜその選択が良いのか（または惜しいのか）の解説が表示されます。</p>
      <div className="game-grid">
        {games.map((g) => {
          const r = rec[g.id]
          const inner = (
            <>
              <span className="eyebrow">GAME {String(g.no).padStart(2, '0')}</span>
              <strong>{g.title}</strong>
              <span className="muted">{g.summary}</span>
              {g.implemented
                ? <span className="chip small ok">{r ? `最高 ${r.best}点` : 'プレイ可能'}</span>
                : <span className="chip small soon">準備中（Phase {g.phase}）</span>}
            </>
          )
          return g.implemented
            ? <Link key={g.id} to={`/games/${g.id}`} className="game-card">{inner}</Link>
            : <div key={g.id} className="game-card disabled" aria-disabled>{inner}</div>
        })}
      </div>
    </div>
  )
}
