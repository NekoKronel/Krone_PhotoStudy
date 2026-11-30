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

export async function restoreBackup(json: string) {
  const d = JSON.parse(json)
  const images = d.images ?? {}
  const st = d.format === BACKUP_FORMAT ? d.state : (() => { const x = { ...d }; delete x.images; return x })()
  if (st?.version !== 1) throw new Error('対応していないデータ形式です')
  await restoreImages(images)
  importData(JSON.stringify(st))
}
