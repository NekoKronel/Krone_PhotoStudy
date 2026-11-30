// バックアップの作成・復元（ファイル保存とクラウド同期で共用）
import { exportData, importData } from './store'
import { allImages, restoreImages } from './imageStore'

export const BACKUP_FORMAT = 'vva-backup'

export async function buildBackup(includeImages = true): Promise<string> {
  const data = JSON.parse(exportData())
  return JSON.stringify({ format: BACKUP_FORMAT, savedAt: new Date().toISOString(), state: data, images: includeImages ? await allImages() : {} })
}

export interface BackupSummary { savedAt?: string; plans: number; reviews: number; works: number; analyses: number; completed: number; images: number }
export function summarize(json: string): BackupSummary {
  const d = JSON.parse(json)
  const st = d.format === BACKUP_FORMAT ? d.state : d // 旧形式（state そのもの＋images）にも対応
  return { savedAt: d.savedAt, plans: st.plans?.length ?? 0, reviews: st.reviews?.length ?? 0, works: st.works?.length ?? 0, analyses: st.analyses?.length ?? 0, completed: Object.values(st.completed ?? {}).filter(Boolean).length, images: Object.keys(d.images ?? {}).length }
}

const UNDO_KEY = 'vva:state:before-restore'

/** 直前の復元を取り消せるか（復元前の状態を退避できていれば、その保存日時） */
export function undoInfo(): string | null {
  try { const raw = localStorage.getItem(UNDO_KEY); return raw ? (JSON.parse(raw).savedAt as string) : null } catch { return null }
}

/**
 * バックアップを復元する。復元の前に現在の状態（画像以外）を退避し、undoRestore() で1回だけ戻せるようにする。
 * 画像は追加するだけで削除しないので、取り消し後も元の画像は残っている。
 * 戻り値：退避できたかどうか（容量不足などで退避できなかった場合は false）
 */
export function currentSummary(): BackupSummary {
  return summarize(JSON.stringify({ format: BACKUP_FORMAT, state: JSON.parse(exportData()), images: {} }))
}

export async function restoreBackup(json: string): Promise<boolean> {
  const d = JSON.parse(json)
  const images = d.images ?? {}
  const st = d.format === BACKUP_FORMAT ? d.state : (() => { const x = { ...d }; delete x.images; return x })()
  if (st?.version !== 1) throw new Error('対応していないデータ形式です')
  let saved = true
  try { localStorage.setItem(UNDO_KEY, JSON.stringify({ savedAt: new Date().toISOString(), state: JSON.parse(exportData()) })) } catch { saved = false }
  await restoreImages(images)
  importData(JSON.stringify(st))
  return saved
}

/** 直前の復元を取り消し、復元前の状態に戻す */
export function undoRestore() {
  const raw = localStorage.getItem(UNDO_KEY)
  if (!raw) throw new Error('戻せるデータがありません')
  importData(JSON.stringify(JSON.parse(raw).state))
  localStorage.removeItem(UNDO_KEY)
}

/** 復元の確認文（今のデータとバックアップの件数を並べる） */
export function restoreConfirmText(incoming: BackupSummary, current: BackupSummary) {
  const row = (x: BackupSummary) => `学習済み技法 ${x.completed}／撮影計画 ${x.plans}／振り返り ${x.reviews}／作品 ${x.works}／写真分析 ${x.analyses}`
  return `このブラウザのデータを、選んだバックアップの内容で置き換えます。\n\n今のデータ：${row(current)}\nバックアップ：${row(incoming)}${incoming.savedAt ? `（${new Date(incoming.savedAt).toLocaleString('ja-JP')} 保存）` : ''}\n\n復元後に「復元を取り消す」で1回だけ元に戻せます。続けますか？`
}
