import { references, techniques } from '../data'
import { Link } from 'react-router-dom'

export default function References() {
  const groups = Array.from(new Set(references.map((r) => r.group)))
  return (
    <div className="page">
      <h1>参考資料・教材サイト</h1>
      <p className="lead">本サイトの教材は、以下の資料を参考に内容を理解したうえで独自に再構成したものです（文章・画像の転載はしていません）。より深く学ぶための次のステップとしてご利用ください。</p>
      <div className="card warn">
        <p><strong>VRChatの仕様について：</strong>VRChatの機能は頻繁に更新されます。VRChat固有の操作・設定は、常に公式Wiki・公式ドキュメントの最新情報を優先してください。</p>
      </div>
      {groups.map((g) => (
        <section key={g}>
          <h2>{g}</h2>
          <div className="ref-grid">
            {references.filter((r) => r.group === g).map((r) => {
              const used = techniques.filter((t) => t.referenceIds.includes(r.id))
              return (
                <div key={r.id} className="card ref-card">
                  <h3><a href={r.url} target="_blank" rel="noopener noreferrer">{r.name}</a>{r.important && <span className="chip small accent">重要</span>}<span className="chip small">{r.lang === 'ja' ? '日本語' : r.lang === 'en' ? '英語' : '多言語'}</span></h3>
                  <p className="muted small break">{r.url}</p>
                  <p>用途：{r.uses.join('・')}</p>
                  {r.note && <p className="small">{r.note}</p>}
                  {used.length > 0 && (
                    <details><summary>この資料に関連する技法（{used.length}）</summary>
                      <ul className="link-list">{used.map((t) => <li key={t.id}><Link to={`/technique/${t.id}`}>{t.name}</Link></li>)}</ul>
                    </details>
                  )}
                </div>
              )
            })}
          </div>
        </section>
      ))}
    </div>
  )
}
