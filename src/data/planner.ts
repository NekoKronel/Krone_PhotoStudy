// ビジュアルプランナーの入力項目（仕様 8-1）。選択肢は学習内容と対応させ、技法ページへリンクする。
export interface PlanField {
  key: string
  label: string
  type: 'text' | 'textarea' | 'select'
  placeholder?: string
  options?: { value: string; techniqueId?: string }[]
  help?: string
}

export const planFields: PlanField[] = [
  { key: 'theme', label: '撮影テーマ', type: 'text', placeholder: '例：夕暮れの駅での別れ', help: '感情や物語を一言で。すべての判断の基準になります。' },
  { key: 'mood', label: '写真の雰囲気', type: 'select', options: [
    { value: 'エモーショナル・切ない', techniqueId: 'color-temperature-mood' }, { value: '明るい・爽やか', techniqueId: 'time-of-day' }, { value: '幻想的', techniqueId: 'atmospheric-perspective' },
    { value: 'シネマティック', techniqueId: 'cinematic-composition' }, { value: 'かっこいい・力強い', techniqueId: 'camera-angle' }, { value: '可愛い・ポップ', techniqueId: 'shape-language' },
    { value: '静か・孤独', techniqueId: 'negative-space' }, { value: 'ミステリアス', techniqueId: 'value-structure' }] },
  { key: 'subject', label: '主役', type: 'text', placeholder: '例：自分のアバター（白い髪・青い衣装）' },
  { key: 'composition', label: '構図', type: 'select', options: [
    { value: '三分割構図', techniqueId: 'rule-of-thirds' }, { value: '日の丸構図', techniqueId: 'center-composition' }, { value: '対角線構図', techniqueId: 'diagonal' },
    { value: '三角形構図', techniqueId: 'triangle-composition' }, { value: 'シンメトリー', techniqueId: 'symmetry' }, { value: 'リーディングライン', techniqueId: 'leading-lines' },
    { value: 'フレーム内フレーム', techniqueId: 'frame-in-frame' }, { value: 'ネガティブスペース', techniqueId: 'negative-space' }, { value: '黄金螺旋', techniqueId: 'golden-ratio' }] },
  { key: 'angle', label: 'カメラアングル', type: 'select', options: [
    { value: 'アイレベル', techniqueId: 'camera-angle' }, { value: 'ローアングル', techniqueId: 'camera-angle' }, { value: 'ハイアングル', techniqueId: 'camera-angle' },
    { value: '俯瞰（真上近く）', techniqueId: 'camera-angle' }, { value: 'ダッチアングル（傾け）', techniqueId: 'camera-angle' }, { value: '広角で近く', techniqueId: 'focal-length' }, { value: '望遠で遠くから', techniqueId: 'compression' }] },
  { key: 'lightDir', label: '光の方向', type: 'select', options: [
    { value: '順光', techniqueId: 'light-direction' }, { value: '斜光（斜め前）', techniqueId: 'light-direction' }, { value: 'サイド光', techniqueId: 'light-direction' },
    { value: '逆光', techniqueId: 'backlight' }, { value: 'リムライト重視', techniqueId: 'key-fill-rim' }, { value: 'トップライト', techniqueId: 'light-direction' }] },
  { key: 'lightQuality', label: '光の強さ・質', type: 'select', options: [
    { value: '柔らかく明るい（ハイキー寄り）', techniqueId: 'hard-soft-light' }, { value: '柔らかく暗め', techniqueId: 'hard-soft-light' }, { value: '硬く強い', techniqueId: 'hard-soft-light' },
    { value: 'ローキー（一部だけ照らす）', techniqueId: 'value-structure' }] },
  { key: 'background', label: '背景・ワールド', type: 'textarea', placeholder: '例：夕日が差し込む駅のホームがあるワールド。線路を消失点に。', help: 'ワールド名、撮影スポット、時間帯、背景に入れる／外すもの。' },
  { key: 'pose', label: 'ポーズ', type: 'textarea', placeholder: '例：振り返り。体は線路側、顔だけカメラへ。片手でカバンを持つ。', help: '体・顔・視線・手。ラインオブアクションとシルエットも意識。' },
  { key: 'vision', label: '完成イメージの説明', type: 'textarea', placeholder: '見た人に何を感じてほしいか、どんな一枚になるか。' },
]

export const planFieldByKey = Object.fromEntries(planFields.map((f) => [f.key, f]))

/** 雰囲気ごとのおすすめ配色（色を考えるきっかけ） */
export const palettePresets: { name: string; main: string; sub: string; accent: string }[] = [
  { name: '夕暮れ（暖色光＋寒色影）', main: '#d9895a', sub: '#3d3f63', accent: '#ffd36a' },
  { name: '夜の街（寒色＋ネオン）', main: '#1f2a4a', sub: '#4a5a8a', accent: '#ff5aa8' },
  { name: '幻想の森（類似色）', main: '#5f8f78', sub: '#a8c8a0', accent: '#f2e6a8' },
  { name: '冬の朝（淡い寒色）', main: '#c9d6e3', sub: '#8fa3ba', accent: '#c0392b' },
  { name: 'ティール＆オレンジ', main: '#1f4a5a', sub: '#6d8a92', accent: '#f0a050' },
  { name: 'パステル（可愛い）', main: '#f6d6e0', sub: '#c9d9f2', accent: '#ff7aa8' },
]
