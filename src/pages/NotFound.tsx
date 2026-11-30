import { Link } from 'react-router-dom'

export default function NotFound() {
  return (
    <div className="page narrow">
      <h1>ページが見つかりません</h1>
      <p>URLが間違っているか、ページが移動した可能性があります。</p>
      <p><Link to="/">ホームへ戻る</Link> ・ <Link to="/techniques">技法図鑑で探す</Link></p>
    </div>
  )
}
