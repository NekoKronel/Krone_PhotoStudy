import { Link } from 'react-router-dom'

/** 未実装機能のページ。実装済みのように見せない（仕様 16）。 */
export default function NotYet({ title, phase, desc }: { title: string; phase: number; desc: string }) {
  return (
    <div className="page narrow">
      <h1>{title}</h1>
      <div className="card warn">
        <p><strong>この機能はまだ実装されていません（Phase {phase} で実装予定）。</strong></p>
        <p>{desc}</p>
      </div>
      <p>今すぐ使える関連コンテンツ：</p>
      <ul className="link-list">
        <li><Link to="/technique/moodboard">ムードボードとビジュアルリサーチ（技法ページ）</Link></li>
        <li><Link to="/technique/project-workflow">作品制作のワークフロー（技法ページ）</Link></li>
        <li><Link to="/learn/project">総合的な作品制作・撮影課題</Link></li>
      </ul>
    </div>
  )
}
