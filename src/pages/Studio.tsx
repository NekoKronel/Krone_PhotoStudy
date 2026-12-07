import { useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { getImage, resizeFile, StoredImage } from '../lib/imageStore'
import { useStore } from '../lib/store'
import { ALL_LAYERS, checkImageUrl, isImageUrl, nameFromUrl, runDecompose, saveAnalysis, setAfterImage, updateAnalysis, urlErrorMessage } from '../lib/studio'
import type { Decomposition } from '../lib/decompose'
import { Workspace } from '../components/studio/Workspace'
import { AnalyzeSetup, type SetupValue } from '../components/studio/AnalyzeSetup'
import type { AfterState } from '../components/studio/ComparePanel'
import { analysisLayers } from '../data/studio'

/** プライバシーの説明（追加仕様 11）。画像の保存・削除・外部AIサービスへの送信について */
export function PrivacyNote() {
  return (
    <details className="card privacy">
      <summary><strong>画像の保存・削除・外部への送信について</strong>（クリックで開く）</summary>
      <ul className="small">
        <li><strong>外部のAIサービスには送信しません。</strong>分析はすべてこのブラウザの中の計算（明るさ・色・輪郭・直線などの統計）で行っており、画像も分析結果もインターネット上のサーバーには送られません。</li>
        <li><strong>保存するまでは、どこにも残りません。</strong>「分析結果を保存」を押すまで、画像はこのページを開いている間だけ使われます。</li>
        <li><strong>画像URLで分析した場合</strong>は、画像をそのサイトから直接読み込みます（そのサイトには、画像が読み込まれたことが分かります）。保存しても画像はコピーせず、URLと分析結果だけを記録します。元の画像が削除・移動されると、画像は表示されなくなります。</li>
        <li><strong>保存先はこのブラウザの中だけです。</strong>保存すると、画像は縮小してこのブラウザ（IndexedDB）に、分析結果は画像とは別のデータとして保存されます。他の人が見ることはありません。</li>
        <li><strong>削除すると画像も消えます。</strong>分析を削除すると、作品ギャラリーなど他の場所で使っていない限り、画像も削除されます。</li>
        <li><strong>バックアップ・同期は自分で選んだときだけ。</strong>「学習進捗」のバックアップや「アカウント・同期」を自分で実行した場合に限り、画像を含むデータが自分のファイル／自分の非公開Gistに保存されます。</li>
        <li>他の人の写真・イラストを参考作品として分析するときは、自分の学習用にとどめ、作品の画像や分析結果を無断で公開しないでください。</li>
      </ul>
    </details>
  )
}

export default function Studio() {
  const analyses = useStore((s) => s.analyses)
  const works = useStore((s) => s.works)
  const nav = useNavigate()
  const fileRef = useRef<HTMLInputElement>(null)
  const [setup, setSetup] = useState<SetupValue>({ kind: 'photo', source: 'own', layers: ALL_LAYERS })
  const [input, setInput] = useState<{ src: string; dataUrl?: string; imageRef?: string; name: string } | null>(null)
  const [res, setRes] = useState<{ result: Decomposition; pixels: ImageData; layers: string[] } | null>(null)
  const [after, setAfter] = useState<AfterState>()
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [title, setTitle] = useState('')
  const [showWorks, setShowWorks] = useState(false)
  const [url, setUrl] = useState('')
  const [checking, setChecking] = useState(false)

  const choose = (v: { src: string; dataUrl?: string; imageRef?: string; name: string }) => { setInput(v); setRes(null); setAfter(undefined); setTitle(v.name); setErr('') }
  const run = async () => {
    if (!input || !setup.layers.length) return
    setBusy(true); setErr('')
    try { const r = await runDecompose(input.src, setup.layers, setup.kind); setRes({ ...r, layers: setup.layers }) } catch (e) { setErr((e as Error).message) }
    setBusy(false)
  }
  const save = async () => {
    if (!input || !res) return
    const id = await saveAnalysis({ dataUrl: input.dataUrl, imageRef: input.imageRef, title: title || input.name, kind: setup.kind, source: setup.source, layers: setup.layers, result: res.result })
    if (after) { await setAfterImage(id, after.src, after.result); if (after.pose !== undefined) updateAnalysis(id, (a) => ({ after: a.after && { ...a.after, pose: after.pose } })) }
    nav(`/studio/${id}`)
  }

  return (
    <div className="page wide">
      <h1>写真分解スタジオ</h1>
      <p className="lead">写真やイラストを、構図・カメラ・光と影・色彩・奥行き・視線誘導・特殊撮影技法・イラスト技法に分解して学びます。画像の上に分析箇所を重ねて確認し、そこから技法の解説・用語・撮影レシピ・ギミックへ進んで、自分のVRChat撮影に応用しましょう。</p>
      <ol className="flow small">
        <li>画像を選ぶ</li><li>分析項目を選ぶ</li><li>分析する</li><li>画像上で分析箇所を見る</li><li>解説を読む</li><li>技法を学ぶ</li><li>撮影レシピを見る</li><li>ギミックを探す</li><li>VRChatで撮ってみる</li>
      </ol>
      <PrivacyNote />

      <section className="card">
        <h2>1. 分析する画像を選ぶ</h2>
        <div className="btn-row" style={{ marginTop: 0 }}>
          <button type="button" className="btn" onClick={() => fileRef.current?.click()}>📁 写真・イラストを選ぶ</button>
          {works.length > 0 && <button type="button" className="btn ghost" onClick={() => setShowWorks((s) => !s)}>作品ギャラリーから選ぶ（{works.length}）</button>}
        </div>
        <input ref={fileRef} type="file" accept="image/*" hidden onChange={async (e) => { const f = e.target.files?.[0]; if (!f) return; try { const dataUrl = await resizeFile(f); choose({ src: dataUrl, dataUrl, name: f.name.replace(/\.[^.]+$/, '') }) } catch (x) { setErr((x as Error).message) } e.target.value = '' }} />
        <form className="url-row" onSubmit={async (e) => {
          e.preventDefault()
          const u = url.trim()
          if (!isImageUrl(u)) { setErr('https:// で始まる画像のURLを入力してください。'); return }
          setChecking(true); setErr('')
          const r = await checkImageUrl(u)
          setChecking(false)
          if (r === 'ok') { choose({ src: u, imageRef: u, name: nameFromUrl(u) }); setUrl('') } else setErr(urlErrorMessage[r])
        }}>
          <input type="url" placeholder="または画像のURL（https://…）" value={url} onChange={(e) => setUrl(e.target.value)} aria-label="分析する画像のURL" />
          <button type="submit" className="btn ghost small" disabled={checking || !url.trim()}>{checking ? '確認中…' : 'URLの画像を使う'}</button>
        </form>
        <p className="small muted">URLの画像は、画像の読み取りを許可しているサイトのものだけ分析できます（多くのSNS・画像投稿サイトは許可していません）。保存しても画像はコピーせず、URLだけを記録します。</p>
        {showWorks && (
          <div className="gallery pick">
            {works.map((w) => <button type="button" key={w.id} className="gallery-item" onClick={async () => { const src = await getImage(w.image); if (src) { choose({ src, imageRef: w.image, name: w.title }); setShowWorks(false) } }}><StoredImage refId={w.image} alt={w.title} /><span className="gallery-cap"><strong>{w.title}</strong></span></button>)}
          </div>
        )}
        {input && <div className="picked"><img src={input.src} alt="選んだ画像" referrerPolicy="no-referrer" /><span className="small">{input.name}{input.imageRef?.startsWith('http') && <><br /><span className="muted">URLの画像（保存してもコピーしません）</span></>}</span></div>}
        {input && (
          <>
            <h2>2. 分析の設定</h2>
            <AnalyzeSetup value={setup} onChange={(v) => { setSetup(v); setRes(null) }} />
            <div className="btn-row">
              <button type="button" className="btn" disabled={busy || !setup.layers.length} onClick={run}>{busy ? '分析しています…' : res ? '設定を変えて分析し直す' : '3. 分析を開始'}</button>
            </div>
          </>
        )}
        {err && <p style={{ color: 'var(--ng)' }}>{err}</p>}
      </section>

      {input && res && (
        <section aria-label="分析結果">
          <div className="studio-savebar card">
            <input className="title-input" value={title} onChange={(e) => setTitle(e.target.value)} aria-label="分析のタイトル" placeholder="分析のタイトル" />
            <span className="small muted">{res.result.findings.length}項目を検出（まだ保存されていません）</span>
            <button type="button" className="btn ok" onClick={save}>分析結果を保存</button>
          </div>
          <Workspace src={input.src} pixels={res.pixels} result={res.result} kind={setup.kind} source={setup.source} title={title || input.name}
            after={after} onSetAfter={(src, result) => setAfter({ src, result, pose: null })} onClearAfter={() => setAfter(undefined)} onPose={(v) => setAfter((a) => a && { ...a, pose: v })} />
        </section>
      )}

      <section>
        <h2>保存した分析（{analyses.length}）</h2>
        {analyses.length === 0 ? <p className="muted">まだ保存した分析はありません。好きな写真やイラストを参考資料として登録して、魅力を分解してみましょう。</p> : (
          <div className="gallery">
            {analyses.map((a) => (
              <Link key={a.id} to={`/studio/${a.id}`} className="gallery-item">
                <StoredImage refId={a.image} alt={a.title} />
                <span className="gallery-cap">
                  <strong>{a.title}</strong>
                  <span className="small">{new Date(a.createdAt).toLocaleDateString('ja-JP')} ・ {a.result.findings.length}項目</span>
                  <span className="chips"><span className="chip small">{a.kind === 'illust' ? 'イラスト' : '写真'}</span><span className="chip small">{a.source === 'own' ? '自分の作品' : '参考作品'}</span>{a.image.startsWith('http') && <span className="chip small">URL参照</span>}{a.after && <span className="chip small ok">再現あり</span>}</span>
                </span>
              </Link>
            ))}
          </div>
        )}
      </section>
      <section className="card">
        <h2>分析できる項目</h2>
        <ul className="layer-list">{analysisLayers.map((l) => <li key={l.id} style={{ '--c': l.color } as React.CSSProperties}><strong>{l.name}</strong><span className="small muted">{l.desc}</span></li>)}</ul>
        <p className="small muted">撮影レシピは<Link to="/recipes">撮影レシピ（Photo Recipe Finder）</Link>から、ギミックの種類は<Link to="/gimmicks">ギミック図鑑</Link>から直接探すこともできます。</p>
      </section>
    </div>
  )
}
