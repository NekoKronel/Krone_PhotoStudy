// 写真分解スタジオの保存・削除（分析結果は元画像と分離して保存し、画像は参照カウントで削除する）
import { getState, logEvent, uid, update, type PhotoAnalysisRecord } from './store'
import { putImage } from './imageStore'
import { gcImages } from './plans'
import { decompose, type Decomposition, type ImageKind } from './decompose'
import { loadImageData } from './analyze'
import { relatedIds } from './recipeGen'
import type { LayerId } from '../data/studio-types'

export const ALL_LAYERS: LayerId[] = ['comp', 'color', 'light', 'camera', 'depth', 'gaze', 'fx', 'illust', 'mood']
export const BASIC_LAYERS: LayerId[] = ['comp', 'color', 'light', 'mood']

/** 画像（dataURL / idb: / URL）を分析する。描画を止めないよう、次のフレームで実行する */
export function runDecompose(src: string, layers: LayerId[], kind: ImageKind = 'photo'): Promise<{ result: Decomposition; pixels: ImageData }> {
  return new Promise((res, rej) => {
    setTimeout(async () => {
      try { const pixels = await loadImageData(src, 480); res({ result: decompose(pixels, layers, kind), pixels }) } catch (e) { rej(e) }
    }, 30)
  })
}

export async function saveAnalysis(opts: { dataUrl?: string; imageRef?: string; title: string; kind: PhotoAnalysisRecord['kind']; source: PhotoAnalysisRecord['source']; layers: LayerId[]; result: Decomposition }): Promise<string> {
  const image = opts.imageRef ?? (await putImage(opts.dataUrl!))
  const rec: PhotoAnalysisRecord = {
    id: uid(), title: opts.title || '無題の分析', image, createdAt: Date.now(), updatedAt: Date.now(), kind: opts.kind, source: opts.source,
    layers: opts.layers, result: opts.result, ...relatedIds(opts.result), note: '', tags: [],
  }
  update((s) => ({ ...s, analyses: [rec, ...s.analyses] }))
  logEvent('analysis', rec.id)
  return rec.id
}

export function updateAnalysis(id: string, patch: Partial<PhotoAnalysisRecord> | ((a: PhotoAnalysisRecord) => Partial<PhotoAnalysisRecord>)) {
  update((s) => ({ ...s, analyses: s.analyses.map((a) => (a.id === id ? { ...a, ...(typeof patch === 'function' ? patch(a) : patch), updatedAt: Date.now() } : a)) }))
}

/** 分析項目を変えて分析し直す（保存済みの分析） */
export function reanalyze(id: string, result: Decomposition, layers: LayerId[]) {
  updateAnalysis(id, { result, layers, ...relatedIds(result) })
}

export async function setAfterImage(id: string, dataUrl: string | null, result?: Decomposition) {
  const old = getState().analyses.find((a) => a.id === id)?.after?.image
  if (dataUrl && result) {
    const image = await putImage(dataUrl)
    updateAnalysis(id, { after: { image, at: Date.now(), result, pose: null } })
  } else updateAnalysis(id, { after: undefined })
  if (old) await gcImages([old])
}

export async function deleteAnalysis(id: string) {
  const a = getState().analyses.find((x) => x.id === id)
  if (!a) return
  update((s) => ({ ...s, analyses: s.analyses.filter((x) => x.id !== id) }))
  await gcImages([a.image, a.after?.image])
}

// ---- 画像URLからの分析 ----
/** 分析に使える画像URL（https のみ。開発・テスト用に localhost も許可） */
export const isImageUrl = (u: string) => /^https:\/\/\S+$/.test(u) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?\/\S*$/.test(u)

/**
 * 画像URLが分析できるか調べる。分析には画素の読み取りが必要で、相手のサイトが CORS で許可している場合だけ読める。
 * 許可付きの読み込みに失敗し、許可なしなら表示できる場合は「サイトが読み取りを許可していない」と判断する。
 */
export async function checkImageUrl(url: string): Promise<'ok' | 'cors' | 'notfound'> {
  const load = (cors: boolean) => new Promise<boolean>((res) => {
    const img = new Image()
    if (cors) img.crossOrigin = 'anonymous'
    img.referrerPolicy = 'no-referrer'
    const t = setTimeout(() => res(false), 15000)
    img.onload = () => { clearTimeout(t); res(img.naturalWidth > 0) }
    img.onerror = () => { clearTimeout(t); res(false) }
    img.src = url
  })
  if (await load(true)) return 'ok'
  return (await load(false)) ? 'cors' : 'notfound'
}

export const urlErrorMessage = {
  cors: 'このサイトは、他のサイトから画像を読み取ることを許可していないため、URLのままでは分析できません。自分の学習用として画像を保存し、「写真・イラストを選ぶ」からファイルとして選んでください。',
  notfound: '画像を読み込めませんでした。URLが画像そのもの（.jpg・.png などで終わるアドレスや、画像だけが表示されるページ）を指しているか確認してください。',
} as const

/** URLからファイル名らしい名前を取り出す */
export function nameFromUrl(url: string) {
  try { const p = new URL(url).pathname.split('/').filter(Boolean).pop() ?? ''; return decodeURIComponent(p).replace(/\.[^.]+$/, '').slice(0, 40) || new URL(url).hostname } catch { return '画像URL' }
}
