import type { GameMeta } from './types'

// implemented: true のものだけが実際にプレイ可能。未実装のものはUI上でも「準備中」と明示する。
export const games: GameMeta[] = [
  { id: 'g01', no: 1, title: '構図マスター', phase: 2, implemented: true, summary: '被写体をドラッグして、三分割・日の丸・ネガティブスペースなどの構図を作る。', relatedTechniques: ['rule-of-thirds', 'center-composition', 'negative-space', 'diagonal'] },
  { id: 'g02', no: 2, title: 'カメラアングル実験室', phase: 2, implemented: true, summary: 'カメラの高さと画角を変えて、ロー／ハイ／アイレベル、広角／望遠の見え方を体験する。', relatedTechniques: ['camera-angle', 'focal-length', 'compression'] },
  { id: 'g03', no: 3, title: 'ライティング実験室', phase: 2, implemented: true, summary: '光源の方向・高さ・強さ・硬さ、フィル・リムを操作して課題の光を作る。', relatedTechniques: ['light-direction', 'key-fill-rim', 'hard-soft-light', 'backlight'] },
  { id: 'g04', no: 4, title: '色彩デザイナー', phase: 2, implemented: true, summary: 'メイン・サブ・アクセントカラーと面積比を選び、テーマに合う配色を作る。', relatedTechniques: ['color-harmony', 'color-ratio', 'color-temperature-mood'] },
  { id: 'g05', no: 5, title: 'ポージング研究室', phase: 2, implemented: true, summary: '関節を調整してポーズを作り、テーマに合ったシルエットとラインを探す。', relatedTechniques: ['line-of-action', 'silhouette', 'weight-balance', 'gaze-direction'] },
  { id: 'g06', no: 6, title: '奥行きマスター', phase: 2, implemented: true, summary: '前景・中景・背景の配置、霞み、ボケ、重なりを調整して奥行きを作る。', relatedTechniques: ['fg-mg-bg', 'atmospheric-perspective', 'depth-of-field'] },
  { id: 'g07', no: 7, title: '写真添削クイズ', phase: 2, implemented: true, summary: '作例の中から構図・光・背景の問題点をタップして見つける。', relatedTechniques: ['visual-hierarchy', 'focal-contrast', 'rule-of-thirds'] },
  { id: 'g08', no: 8, title: '総合撮影チャレンジ', phase: 4, implemented: false, summary: 'テーマに合わせて構図・光・色・ポーズを組み合わせる総合課題。', relatedTechniques: ['project-workflow'] },
  { id: 'g09', no: 9, title: '撮影設定クイズ', phase: 2, implemented: false, summary: 'VRChatカメラの設定についての理解度確認。公式仕様の確認後に問題を作成予定。', relatedTechniques: ['vrc-camera-basics'] },
  { id: 'g10', no: 10, title: 'シルエットデザイナー', phase: 3, implemented: false, summary: 'アバターの輪郭やポーズを比較し、見やすいシルエットを作る。', relatedTechniques: ['silhouette'] },
  { id: 'g11', no: 11, title: 'カラーキーを作ろう', phase: 3, implemented: false, summary: 'テーマに合わせてシーンの色彩設計を行う。', relatedTechniques: ['color-key'] },
  { id: 'g12', no: 12, title: '光と影の設計士', phase: 3, implemented: false, summary: 'グレースケール表示で、主役が目立つ明暗構成を作る。', relatedTechniques: ['value-structure'] },
  { id: 'g13', no: 13, title: 'ポーズのラインを探せ', phase: 3, implemented: false, summary: 'ラインオブアクションを理解し、自然で動きのあるポーズを選ぶ。', relatedTechniques: ['line-of-action'] },
  { id: 'g14', no: 14, title: '背景美術ディレクター', phase: 3, implemented: false, summary: '背景とキャラクターを組み合わせ、奥行きやスケール感を作る。', relatedTechniques: ['scale', 'fg-mg-bg'] },
]

export const gameById = Object.fromEntries(games.map((g) => [g.id, g])) as Record<string, GameMeta>
