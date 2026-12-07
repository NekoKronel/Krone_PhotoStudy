import type { LayerId, LayerMeta } from './studio-types'

// 分析レイヤー（追加仕様 3-2）。color はレイヤーの識別色（画像上の線・カードの帯の色）
export const analysisLayers: LayerMeta[] = [
  { id: 'comp', name: '構図', short: '構図', color: '#e07a2e', icon: 'thirds', phase: 1, desc: '三分割・黄金比・中央・対角線・三角形・対称・リーディングライン・余白・重心' },
  { id: 'color', name: '色彩', short: '色', color: '#c0569a', icon: 'palette', phase: 1, desc: 'メイン・サブ・アクセントカラー、色温度、配色の種類、彩度' },
  { id: 'light', name: '光と影', short: '光', color: '#d9a21b', icon: 'sun', phase: 1, desc: '主光源の方向、逆光・サイド光・順光・リムライト、複数光源、明暗の調子' },
  { id: 'camera', name: '視点・カメラ', short: 'カメラ', color: '#3b82c4', icon: 'camera', phase: 2, desc: '水平の傾き、見上げ／見下ろし、パース、広角・望遠らしさ、距離感' },
  { id: 'depth', name: '奥行き・空間', short: '奥行き', color: '#3f9a5a', icon: 'mountain', phase: 2, desc: '前景・中景・背景、背景ボケ、前ボケ、空気遠近法' },
  { id: 'gaze', name: '視線誘導', short: '視線', color: '#d9534f', icon: 'arrow', phase: 5, desc: '最初に目が向かう場所と視線の経路、明暗・色・線による誘導（推定）' },
  { id: 'fx', name: '特殊撮影技法', short: '特殊', color: '#7a6ac8', icon: 'lens', phase: 5, desc: '魚眼・パノラマ・リトルプラネット・ティルトシフト・周辺減光・グロー・色収差・ぶれ・映り込み' },
  { id: 'illust', name: 'イラスト技法', short: 'イラスト', color: '#a05cc0', icon: 'pen', phase: 5, desc: 'シルエット・明暗設計・単純化・密度・フォーカルポイント・形の流れ' },
  { id: 'mood', name: '全体の雰囲気', short: '雰囲気', color: '#646a78', icon: 'star', phase: 1, desc: '明るさ・色・構図から感じられやすい印象' },
]
export const layerById = Object.fromEntries(analysisLayers.map((l) => [l.id, l])) as Record<LayerId, LayerMeta>

/** 表示モード（追加仕様 5-1）。layers はそのモードで重ねるレイヤー、map は背景に敷く分析画像 */
export type MapView = 'photo' | 'gray' | 'tone3' | 'palette' | 'depth' | 'heat' | 'dim'
export const viewModes: { id: string; name: string; layers: LayerId[]; map: MapView }[] = [
  { id: 'photo', name: '元画像', layers: [], map: 'photo' },
  { id: 'comp', name: '構図', layers: ['comp'], map: 'dim' },
  { id: 'camera', name: 'カメラ', layers: ['camera'], map: 'dim' },
  { id: 'light', name: '光源', layers: ['light'], map: 'tone3' },
  { id: 'color', name: '色彩', layers: ['color'], map: 'palette' },
  { id: 'depth', name: '奥行き', layers: ['depth'], map: 'depth' },
  { id: 'gaze', name: '視線', layers: ['gaze'], map: 'heat' },
  { id: 'fx', name: '特殊技法', layers: ['fx'], map: 'photo' },
  { id: 'illust', name: 'イラスト', layers: ['illust'], map: 'gray' },
  { id: 'all', name: '全分析', layers: ['comp', 'camera', 'light', 'color', 'depth', 'gaze', 'fx', 'illust'], map: 'dim' },
]

export const certaintyMeta = {
  high: { label: '高い確度', short: '確度：高', desc: '画像上で明確に確認できる特徴（明るさ・色・比率などの測定値にもとづく）' },
  estimate: { label: '推定', short: '推定', desc: '画像から可能性を判断できる特徴。撮影者の意図や実際の方法とは異なる場合があります' },
  unknown: { label: '判断困難', short: '判断困難', desc: '画像だけでは判断できない情報' },
} as const

/** 画像だけでは確定できない情報（追加仕様 7）。分析結果の「判断困難」欄に常に表示する */
/** only：その画像の種類のときだけ表示する（省略時はどちらでも表示） */
export const unknownItems: { id: string; label: string; note: string; only?: 'photo' | 'illust' }[] = [
  { id: 'camera-device', label: '実際に使用したカメラ', note: 'VRChatの標準カメラか、ギミックのカメラか、外部ツールかは画像からは分かりません。', only: 'photo' },
  { id: 'focal', label: '正確な焦点距離（画角の数値）', note: '広角・望遠「らしさ」は推定できますが、正確な値は分かりません。', only: 'photo' },
  { id: 'shutter', label: '正確なシャッタースピード', note: 'VRChatの撮影では現実のシャッターの仕組みと異なる場合があり、画像からは分かりません。', only: 'photo' },
  { id: 'gimmick-name', label: '実際のギミック名・商品名', note: '表現の特徴から「どの種類のギミックで作れるか」は案内できますが、使われた商品は特定できません。' },
  { id: 'world-name', label: '撮影したワールド', note: '画像からワールドを特定することはしていません。', only: 'photo' },
  { id: 'light-setting', label: '撮影時の正確な照明設定', note: 'ワールドのライト・アバターのシェーダー・露出の設定は、画像からは確定できません。', only: 'photo' },
  { id: 'pose', label: 'ポーズ・表情・視線の向き', note: '人物を認識していないため自動では判定しません。「ポーズの確認ポイント」を見ながら目で確認してください。' },
  { id: 'illust-tool', label: '使った画材・ソフト・ブラシ', note: '塗りの傾向は推定できますが、どの画材・ソフト・ブラシで描いたかは画像からは分かりません。', only: 'illust' },
  { id: 'illust-process', label: '描いた手順', note: '下描き・線画・塗りの順番や、加工（ぼかし・色ずれなど）を描画中に行ったか後から加えたかは区別できません。', only: 'illust' },
  { id: 'editing', label: '撮影後に編集したかどうか', note: '色調・ぼかし・合成が撮影時のものか編集によるものかは区別できない場合があります。', only: 'photo' },
]

/** ポーズは自動判定しないため、目で確認するポイントを示す */
export const poseChecklist: { q: string; techniqueId: string }[] = [
  { q: '体の中心を通る1本の線（ラインオブアクション）はまっすぐ？ 曲がっている？', techniqueId: 'line-of-action' },
  { q: '重心はどちらの足にある？（片足重心＝コントラポストだと自然でリラックスした印象）', techniqueId: 'weight-balance' },
  { q: '顔・視線はどこを向いている？ 視線の先に余白はある？', techniqueId: 'gaze-direction' },
  { q: '手は何をしている？ 手の形で感情を伝えている？', techniqueId: 'hands-expression' },
  { q: 'シルエット（塗りつぶした形）で見ても、ポーズが分かる？', techniqueId: 'silhouette' },
]
