// 作品振り返りのチェックリスト（仕様 2-7）。
// 各項目は ID を持ち、改善のための技法ページに紐づく。将来の画像解析では、
// 同じ ID の項目を自動判定（例：水平の傾き・明暗分布・彩度の分布）に置き換えられる。
export interface CheckItem { id: string; group: string; q: string; techniqueId: string; auto?: string }

export const checklist: CheckItem[] = [
  // テーマ
  { id: 'theme-one', group: 'テーマ', q: '写真のテーマ（感情・物語）を一言で説明できる', techniqueId: 'project-workflow' },
  { id: 'theme-consistent', group: 'テーマ', q: '構図・光・色・ポーズの選択がすべてテーマに合っている', techniqueId: 'project-workflow' },
  // 構図
  { id: 'comp-focal', group: '構図', q: '主役が一目で分かる（最初に目が行く）', techniqueId: 'visual-hierarchy', auto: '顕著性マップ' },
  { id: 'comp-placement', group: '構図', q: '主役の位置に意図がある（三分割・中央・端寄せなど）', techniqueId: 'rule-of-thirds', auto: '顔検出位置' },
  { id: 'comp-room', group: '構図', q: '視線の先に余白がある（または窮屈さが意図的）', techniqueId: 'negative-space' },
  { id: 'comp-horizon', group: '構図', q: '水平・垂直が整っている（傾けるならはっきり）', techniqueId: 'diagonal', auto: '直線検出' },
  { id: 'comp-crop', group: '構図', q: '関節（首・手首・膝）で切れていない', techniqueId: 'rule-of-thirds' },
  { id: 'comp-edges', group: '構図', q: '四隅・画面の端に余計なものがない', techniqueId: 'visual-weight' },
  // 光
  { id: 'light-face', group: '光', q: '顔の明るさが適切で表情が見える（シルエット表現を除く）', techniqueId: 'light-direction', auto: '顔領域の輝度' },
  { id: 'light-direction', group: '光', q: '光の方向がテーマに合っている', techniqueId: 'light-direction' },
  { id: 'light-contrast', group: '光', q: '主役の周りに最大の明暗差がある', techniqueId: 'value-structure', auto: '局所コントラスト' },
  { id: 'light-clip', group: '光', q: '大事な部分が白飛び・黒つぶれしていない', techniqueId: 'basic-tone-adjust', auto: 'ヒストグラム' },
  // 色
  { id: 'color-dominant', group: '色', q: '画面の色が2〜3系統にまとまっている', techniqueId: 'color-ratio', auto: '色クラスタ' },
  { id: 'color-accent', group: '色', q: 'アクセントカラーが主役の近くにある', techniqueId: 'color-ratio' },
  { id: 'color-mood', group: '色', q: '色温度（暖色・寒色）が感情に合っている', techniqueId: 'color-temperature-mood' },
  // ポーズ
  { id: 'pose-line', group: 'ポーズ', q: '体にライン（C字・S字）があり棒立ちでない', techniqueId: 'line-of-action' },
  { id: 'pose-silhouette', group: 'ポーズ', q: 'シルエットが読みやすい（腕と体に隙間がある）', techniqueId: 'silhouette' },
  { id: 'pose-gaze', group: 'ポーズ', q: '顔の向き・視線に意図がある', techniqueId: 'gaze-direction' },
  { id: 'pose-hands', group: 'ポーズ', q: '手の形・位置が自然で、目立ちすぎていない', techniqueId: 'hands-expression' },
  // 背景
  { id: 'bg-clean', group: '背景', q: '頭の後ろに柱や線が重なっていない', techniqueId: 'environmental-storytelling' },
  { id: 'bg-depth', group: '背景', q: '奥行きの手がかり（前景・重なり・霞み・ボケ）がある', techniqueId: 'fg-mg-bg' },
  { id: 'bg-noise', group: '背景', q: '他のプレイヤー・UI・ネームプレートが写り込んでいない', techniqueId: 'vrc-resolution-save' },
  // 編集
  { id: 'edit-wb', group: '編集', q: 'ホワイトバランス・露出が整っている', techniqueId: 'basic-tone-adjust' },
  { id: 'edit-grade', group: '編集', q: 'グレーディングが自然で、加工しすぎていない', techniqueId: 'color-grading' },
  { id: 'edit-retouch', group: '編集', q: 'アバターの貫通や破綻を修正している', techniqueId: 'finishing' },
]

export const checkGroups = Array.from(new Set(checklist.map((c) => c.group)))
