// 画像（参考画像・ラフスケッチ・完成写真）は容量が大きいため IndexedDB に保存する。
// 計画データ側には "idb:<id>" という参照だけを持たせる。外部URLはそのまま文字列で持つ。
import { useEffect, useState } from 'react'

const DB = 'vva-images'
const STORE = 'images'

function open(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1)
    r.onupgradeneeded = () => r.result.createObjectStore(STORE)
    r.onsuccess = () => res(r.result)
    r.onerror = () => rej(r.error)
  })
}

async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open()
  return new Promise((res, rej) => {
    const t = db.transaction(STORE, mode)
    const req = fn(t.objectStore(STORE))
    req.onsuccess = () => res(req.result)
    req.onerror = () => rej(req.error)
  })
}

export const isIdb = (ref: string) => ref.startsWith('idb:')
const newId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36)

export async function putImage(dataUrl: string): Promise<string> {
  const id = newId()
  await tx('readwrite', (s) => s.put(dataUrl, id))
  return `idb:${id}`
}
export async function getImage(ref: string): Promise<string | undefined> {
  if (!isIdb(ref)) return ref
  try { return await tx<string>('readonly', (s) => s.get(ref.slice(4))) } catch { return undefined }
}
export async function deleteImage(ref: string) {
  if (!isIdb(ref)) return
  try { await tx('readwrite', (s) => s.delete(ref.slice(4))) } catch { /* noop */ }
}
export async function allImages(): Promise<Record<string, string>> {
  const db = await open()
  return new Promise((res) => {
    const out: Record<string, string> = {}
    const c = db.transaction(STORE).objectStore(STORE).openCursor()
    c.onsuccess = () => { const cur = c.result; if (cur) { out[String(cur.key)] = cur.value; cur.continue() } else res(out) }
    c.onerror = () => res(out)
  })
}
export async function restoreImages(map: Record<string, string>) {
  for (const [k, v] of Object.entries(map)) await tx('readwrite', (s) => s.put(v, k))
}

/** 画像ファイルを長辺 max px の JPEG に縮小して dataURL にする */
export function resizeFile(file: File, max = 960, quality = 0.82): Promise<string> {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height))
      const c = document.createElement('canvas')
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k)
      c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
      URL.revokeObjectURL(url)
      res(c.toDataURL('image/jpeg', quality))
    }
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('画像を読み込めませんでした')) }
    img.src = url
  })
}

/** 参照（idb: または URL）を表示用 src に解決する */
export function useImage(ref?: string) {
  const [src, setSrc] = useState<string | undefined>(ref && !isIdb(ref) ? ref : undefined)
  useEffect(() => {
    let live = true
    if (!ref) { setSrc(undefined); return }
    if (!isIdb(ref)) { setSrc(ref); return }
    getImage(ref).then((s) => live && setSrc(s))
    return () => { live = false }
  }, [ref])
  return src
}

export function StoredImage({ refId, alt, className }: { refId?: string; alt: string; className?: string }) {
  const src = useImage(refId)
  if (!src) return <div className={`img-ph ${className ?? ''}`}>{refId ? '読み込み中…' : '画像なし'}</div>
  return <img src={src} alt={alt} className={className} loading="lazy" referrerPolicy="no-referrer" />
}
