import { useState } from 'react'
import { gistConfig, gistProvider, pushConflict, setGistConfig } from '../lib/sync'
import { buildBackup, restoreBackup, summarize, undoInfo, undoRestore, type BackupSummary } from '../lib/backup'
import { useStore } from '../lib/store'

const fmt = (iso?: string) => (iso ? new Date(iso).toLocaleString('ja-JP') : '—')

export default function Sync() {
  const [cfg, setCfg] = useState(gistConfig())
  const [token, setToken] = useState('')
  const [login, setLogin] = useState('')
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [withImages, setWithImages] = useState(true)
  const [remote, setRemote] = useState<{ payload: string; sum: BackupSummary; updatedAt: string } | null>(null)
  const history = useStore((s) => s.history)
  const changed = cfg.lastPush ? history.filter((e) => e.t > Date.parse(cfg.lastPush!)).length : null

  const run = async (fn: () => Promise<void>) => { setBusy(true); setMsg(null); try { await fn() } catch (e) { setMsg({ ok: false, text: (e as Error).message }) } setBusy(false); setCfg(gistConfig()) }

  return (
    <div className="page narrow-wide">
      <h1>アカウント・クラウド同期</h1>
      <p className="lead">学習進捗・撮影計画・振り返り・作品を、別の端末やブラウザと同期できます。本サイトには専用サーバーがないため、あなた自身の GitHub アカウントの非公開 Gist を保存先として使います。</p>

      <section className="card">
        <h2>同期のしくみ</h2>
        <ul>
          <li>このブラウザから GitHub に直接保存します。本サイト（作者）にデータやトークンが送られることはありません。</li>
          <li>自動では同期しません。<strong>「クラウドに保存」</strong>でこの端末の内容をアップロードし、別の端末で<strong>「クラウドから復元」</strong>すると、その端末の内容が置き換わります。</li>
          <li>保存先は「シークレット Gist」です。検索には表示されませんが、URL を知っている人は閲覧できます。個人情報を含む写真は「画像を含める」をオフにすることも検討してください。</li>
          <li>同期方式は差し替えられる設計なので、将来、専用のアカウント機能に移行することもできます。</li>
        </ul>
      </section>

      {!gistProvider.isConfigured() ? (
        <section className="card">
          <h2>GitHub と接続する</h2>
          <ol className="small">
            <li>GitHub の <a href="https://github.com/settings/tokens" target="_blank" rel="noopener noreferrer">Personal access tokens</a> で、<strong>gist</strong> の権限だけを持つトークンを作成します（Classic トークンの場合「gist」のみにチェック）。</li>
            <li>下の欄に貼り付けて「接続」を押します。トークンはこのブラウザの中（localStorage）にだけ保存されます。</li>
            <li>共用のパソコンでは使わないでください。使い終わったら「接続を解除」で削除できます。</li>
          </ol>
          <form className="url-row" onSubmit={(e) => { e.preventDefault(); run(async () => { setGistConfig({ token: token.trim() }); try { setLogin(await gistProvider.verify()); setToken(''); setMsg({ ok: true, text: '接続しました。' }) } catch (x) { gistProvider.disconnect(); throw x } }) }}>
            <input type="password" autoComplete="off" placeholder="ghp_… または github_pat_…" value={token} onChange={(e) => setToken(e.target.value)} aria-label="GitHub トークン" />
            <button type="submit" className="btn small" disabled={busy || !token.trim()}>接続</button>
          </form>
        </section>
      ) : (
        <section className="card">
          <h2>GitHub Gist と接続中{login && `（${login}）`}</h2>
          <ul className="metrics">
            <li><span>最後にクラウドへ保存</span><strong>{fmt(cfg.lastPush)}</strong></li>
            <li><span>最後にクラウドから復元</span><strong>{fmt(cfg.lastPull)}</strong></li>
            {changed !== null && <li><span>前回の保存以降の変更</span><strong>{changed}件</strong></li>}
          </ul>
          <label className="check"><input type="checkbox" checked={withImages} onChange={(e) => setWithImages(e.target.checked)} /> 画像（参考画像・スケッチ・写真）も含める</label>
          <div className="btn-row">
            <button type="button" className="btn" disabled={busy} onClick={() => run(async () => {
              const conflict = await pushConflict()
              if (conflict && !confirm(`${conflict}\n\n先に「クラウドから復元…」で内容を確認することをおすすめします。それでも、この端末の内容でクラウドを上書きしますか？`)) { setMsg({ ok: false, text: 'クラウドへの保存を中止しました。' }); return }
              const r = await gistProvider.push(await buildBackup(withImages)); setMsg({ ok: true, text: `クラウドに保存しました（${fmt(r.updatedAt)}）。` })
            })}>⬆ クラウドに保存</button>
            <button type="button" className="btn ghost" disabled={busy} onClick={() => run(async () => { const r = await gistProvider.pull(); if (!r) { setMsg({ ok: false, text: 'クラウドにバックアップが見つかりませんでした。先にどこかの端末で「クラウドに保存」してください。' }); return } setRemote({ payload: r.payload, sum: summarize(r.payload), updatedAt: r.info.updatedAt }) })}>⬇ クラウドから復元…</button>
            <button type="button" className="btn ghost small" disabled={busy} onClick={() => run(async () => { setLogin(await gistProvider.verify()); setMsg({ ok: true, text: '接続は正常です。' }) })}>接続を確認</button>
            <button type="button" className="btn danger small" disabled={busy} onClick={() => { if (confirm('このブラウザからトークンを削除します（クラウドのバックアップは残ります）。')) { gistProvider.disconnect(); setCfg({}); setLogin(''); setRemote(null) } }}>接続を解除</button>
          </div>
          {remote && (
            <div className="card warn">
              <p><strong>クラウドのバックアップ</strong>（{fmt(remote.sum.savedAt ?? remote.updatedAt)} 保存）</p>
              <p className="small">学習済み技法 {remote.sum.completed} ／ 撮影計画 {remote.sum.plans} ／ 振り返り {remote.sum.reviews} ／ 作品 {remote.sum.works} ／ 写真分析 {remote.sum.analyses} ／ 画像 {remote.sum.images}</p>
              <p className="small">復元すると、<strong>この端末の現在のデータは置き換わります</strong>。復元後に「復元を取り消す」で1回だけ元に戻せます。</p>
              <div className="btn-row">
                <button type="button" className="btn" onClick={() => run(async () => { const saved = await restoreBackup(remote.payload); setRemote(null); setMsg({ ok: true, text: saved ? '復元しました。元に戻したい場合は「復元を取り消す」を押してください。' : '復元しました。※容量不足のため、復元前のデータを退避できませんでした（取り消しはできません）。' }) })}>この内容で復元する</button>
                <button type="button" className="btn ghost small" onClick={() => setRemote(null)}>やめる</button>
              </div>
            </div>
          )}
        </section>
      )}
      {undoInfo() && !busy && <p className="small"><button type="button" className="btn ghost small" onClick={() => { if (confirm('直前の復元を取り消し、復元する前のデータに戻します。よろしいですか？')) { undoRestore(); setMsg({ ok: true, text: '復元を取り消し、元のデータに戻しました。' }) } }}>復元を取り消す</button> 直前の復元の前のデータに戻せます。</p>}
      {busy && <p className="muted">通信中…</p>}
      {msg && <p role="status" className={msg.ok ? 'msg-ok' : 'msg-ng'}>{msg.text}</p>}
    </div>
  )
}
