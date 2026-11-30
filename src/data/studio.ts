// 写真分解スタジオ・撮影レシピ・ギミック図鑑のデータ。これらのページは遅延読み込みなので、
// メインのバンドルを大きくしないよう data/index.ts とは分けている（スタジオ関連のコードはここから import する）
import { features1 } from './analysis-features-1'
import { features2 } from './analysis-features-2'
import type { AnalysisFeature } from './studio-types'

export * from './index'
export * from './analysis-layers'
export * from './recipes'
export * from './gimmicks'

/** 写真分解スタジオの分析項目（所見のカードに表示する知識） */
export const analysisFeatures: AnalysisFeature[] = [...features1, ...features2]
export const featureById = Object.fromEntries(analysisFeatures.map((f) => [f.id, f])) as Record<string, AnalysisFeature>
