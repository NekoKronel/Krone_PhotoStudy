import { useState } from 'react'
import { Link } from 'react-router-dom'
import { changelog, type ChangeKind } from '../data/changelog'

const kinds: ChangeKind[] = ['追加', '改善', '修正']
export const kindClass: Record<ChangeKind, string> = { 追加: 'add', 改善: 'improve', 修正: 'fix' }
const fmtDate = (d: string) => { const [y, m, dd] = d.split('-'); return `${y}年${Number(m)}月${Number(dd)}日` }

/** 更新履歴：サイトに何が追加・改善・修正されたかを日付順に表示する */
export default function Changelog() {
  const [kind, setKind] = useState<ChangeKind | ''>('')
  const list = changelog.filter((e) => !kind || e.kind === kind)
  const dates = Array.from(new Set(list.map((e) => e.date)))
  return (
    <div className="page narrow-wide">
      <h1>更新履歴</h1>
      <p className="lead">このサイトに追加された機能・教材、改善した点、修正した内容の記録です。新しいものから順に並んでいます。</p>
      <div className="chips" role="group" aria-label="種類で絞り込む">
        <button type="button" className={`chip ${!kind ? 'active' : ''}`} onClick={() => setKind('')}>すべて（{changelog.length}）</button>
        {kinds.map((k) => <button key={k} type="button" className={`chip ${kind === k ? 'active' : ''}`} onClick={() => setKind(k)}>{k}（{changelog.filter((e) => e.kind === k).length}）</button>)}
      </div>
      {dates.map((d) => (
        <section key={d} className="cl-day">
          <h2><time dateTime={d}>{fmtDate(d)}</time></h2>
          {list.filter((e) => e.date === d).map((e) => (
            <article key={e.title} className={`cl-entry ${kindClass[e.kind]}`}>
              <h3><span className={`cl-kind ${kindClass[e.kind]}`}>{e.kind}</span>{e.title}</h3>
              <ul>{e.items.map((t) => <li key={t}>{t}</li>)}</ul>
              {e.links && <p className="chips">{e.links.map((l) => <Link key={l.to} className="chip link small" to={l.to}>{l.label} →</Link>)}</p>}
            </article>
          ))}
        </section>
      ))}
    </div>
  )
}
