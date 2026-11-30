import { useRef, useState } from 'react'
import { putImage, resizeFile } from '../lib/imageStore'

/** 画像をファイル（端末内に縮小保存）または URL で追加する */
export function ImagePicker({ onAdd, label = '画像を追加', multiple = false }: { onAdd: (ref: string) => void; label?: string; multiple?: boolean }) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [url, setUrl] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  return (
    <div className="img-picker">
      <div className="btn-row" style={{ marginTop: 0 }}>
        <button type="button" className="btn ghost small" disabled={busy} onClick={() => fileRef.current?.click()}>{busy ? '保存中…' : `📁 ${label}（ファイル）`}</button>
        <input ref={fileRef} type="file" accept="image/*" multiple={multiple} hidden onChange={async (e) => {
          const files = Array.from(e.target.files ?? [])
          setBusy(true); setErr('')
          try { for (const f of files) onAdd(await putImage(await resizeFile(f))) } catch (x) { setErr((x as Error).message) }
          setBusy(false); e.target.value = ''
        }} />
      </div>
      <form className="url-row" onSubmit={(e) => {
        e.preventDefault()
        if (!/^https:\/\/\S+$/.test(url.trim())) { setErr('https:// で始まる画像URLを入力してください'); return }
        onAdd(url.trim()); setUrl(''); setErr('')
      }}>
        <input type="url" placeholder="または画像URL（https://…）" value={url} onChange={(e) => setUrl(e.target.value)} aria-label="画像URL" />
        <button type="submit" className="btn ghost small">追加</button>
      </form>
      {err && <p className="small" style={{ color: 'var(--ng)' }}>{err}</p>}
      <p className="muted small">ファイルはこのブラウザ内にだけ縮小保存され、外部には送信されません。URLの画像は各サイトの利用規約に従って参考用に表示します。</p>
    </div>
  )
}
