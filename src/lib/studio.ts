// 写真分解スタジオの保存・削除（分析結果は元画像と分離して保存し、画像は参照カウントで削除する）
import { getState, logEvent, uid, update, type PhotoAnalysisRecord } from './store'
import { putImage } from './imageStore'
import { gcImages } from './plans'
import { decompose, type Decomposition } from './decompose'
import { loadImageData } from './analyze'
import { relatedIds } from './recipeGen'
import type { LayerId } from '../data/studio-types'

export const ALL_LAYERS: LayerId[] = ['comp', 'color', 'light', 'camera', 'depth', 'gaze', 'fx', 'illust', 'mood']
export const BASIC_LAYERS: LayerId[] = ['comp', 'color', 'light', 'mood']

/** 画像（dataURL / idb: / URL）を分析する。描画を止めないよう、次のフレームで実行する */
export function runDecompose(src: string, layers: LayerId[]): Promise<{ result: Decomposition; pixels: ImageData }> {
  return new Promise((res, rej) => {
    setTimeout(async () => {
      try { const pixels = await loadImageData(src, 480); res({ result: decompose(pixels, layers), pixels }) } catch (e) { rej(e) }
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
