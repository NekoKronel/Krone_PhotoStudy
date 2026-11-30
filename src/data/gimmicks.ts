import type { Gimmick } from './studio-types'

// カメラギミックの「種類」の図鑑（追加仕様 3-2 G・13「関連する実在のカメラギミックを探せる」）。
// 実在の商品は、内容・価格・対応環境が変わるため、また権利の確認ができないため、ここには名前を載せない。
// 種類ごとの検索キーワードで BOOTH を検索するリンクを出し、利用者が自分で最新の商品ページを確認する方式にしている。
export const boothSearchUrl = (q: string) => `https://booth.pm/ja/search/${encodeURIComponent(q)}`

export const gimmicks: Gimmick[] = [
  {
    id: 'g-fisheye', name: '魚眼・広角レンズ系ギミック', kind: 'avatar',
    summary: '撮影用のカメラやレンズの見え方を、魚眼のような強い歪みや超広角に変えるギミック。',
    effects: ['迫力のあるデフォルメ', 'ポップで遊び心のある写真', '狭い場所でも広く見せる'],
    cautions: ['アバターへの導入が必要なものが多い（改変可能なアバターか、導入方法を確認）', '対応環境（PC／Quest）を確認', '画面全体に効くタイプは、周りの人の見え方に影響しないか確認'],
    alternatives: '標準カメラで画角（ズーム）を広げて被写体に近づくと、広角らしい遠近感は作れます（どこまで広げられるかは公式Wikiで確認）。撮影後に編集アプリの「レンズ補正」「魚眼」フィルターで歪みを加える方法もあります。',
    searchWords: ['VRChat 魚眼', 'VRChat カメラ レンズ', 'VRChat 広角 カメラ'], techniques: ['focal-length', 'camera-angle'], terms: ['fisheye', 'wide-angle', 'camera-gimmick'],
  },
  {
    id: 'g-dof', name: '被写界深度・ボケ系ギミック', kind: 'avatar',
    summary: 'ピントの位置を決め、それ以外をぼかして、背景ボケ・前ボケを作るためのギミック。',
    effects: ['主役を浮き立たせる', '背景のごちゃつきを消す', '前ボケで奥行きを出す'],
    cautions: ['ピント位置がずれると主役までぼける', '対応環境と導入方法を確認'],
    alternatives: 'VRChatのカメラにはフォーカス／被写界深度の機能があります（項目名や操作は公式Wikiで確認）。被写体と背景の距離を離すほど、ボケは大きく見えます。編集のマスク＋ぼかしでも作れます。',
    searchWords: ['VRChat 被写界深度', 'VRChat DoF', 'VRChat 撮影 ボケ'], techniques: ['vrc-focus-dof', 'depth-of-field'], terms: ['depth-of-field', 'bokeh', 'vrc-focus'],
  },
  {
    id: 'g-filter', name: '色調・フィルター系ギミック', kind: 'avatar',
    summary: '画面の色味・コントラスト・グロー・周辺減光・色収差などを撮影時に加えるギミック（ポストエフェクト）。',
    effects: ['写真全体の色調をそろえる', '映画風・レトロ風・幻想的な仕上がり', 'グロー・ビネット・色収差の追加'],
    cautions: ['画面全体に効くものは、周囲の人の画面にも影響する場合がある。公共の場では使い方に配慮する', 'ワールドやアバターの設定によって効かない場合がある', 'かけすぎると肌や衣装の色が不自然になる'],
    alternatives: '撮影後に編集アプリでカラーグレーディング・グロー・ビネットを加えるのが最も確実で、元の写真も残せます。',
    searchWords: ['VRChat フィルター', 'VRChat ポストエフェクト', 'VRChat 撮影 エフェクト'], techniques: ['color-grading', 'finishing'], terms: ['color-grading', 'glow', 'vignette', 'chromatic-aberration'],
  },
  {
    id: 'g-light', name: '撮影用ライト系ギミック', kind: 'avatar',
    summary: 'アバターやワールドに光源を置き、キーライト・リムライトなどを自分で作るためのギミック。',
    effects: ['暗いワールドでも主役を照らせる', 'リムライトで輪郭を光らせる', '光の色で雰囲気を変える'],
    cautions: ['ライトの数や影の設定は、負荷やパフォーマンスランクに影響することがある', 'アバターのシェーダーによって光の反応が違う', 'ワールドの照明と色温度がずれると不自然になる'],
    alternatives: '光源を足せないときは、ワールドの光に対して「立つ位置」と「向き」を変えるのが基本です。編集の部分補正（マスク）で明るさを足すこともできます。',
    searchWords: ['VRChat 撮影 ライト', 'VRChat ライト ギミック', 'VRChat 照明'], techniques: ['key-fill-rim', 'light-direction', 'backlight'], terms: ['key-light', 'rim-light', 'world-lighting'],
  },
  {
    id: 'g-pose', name: 'ポーズ補助ギミック', kind: 'avatar',
    summary: 'あらかじめ用意されたポーズや表情に切り替えたり、姿勢を固定したりするギミック。',
    effects: ['フルボディトラッキングがなくても多彩なポーズ', '同じポーズを何度も再現できる', '集合写真で姿勢をそろえる'],
    cautions: ['アバターへの導入が必要', '既製のポーズに頼りすぎると表情や視線が合わなくなることがある'],
    alternatives: 'ミラーで確認しながら、体の傾け・頭の角度・腕の位置で線（ラインオブアクション）を作れます。',
    searchWords: ['VRChat ポーズ', 'VRChat ポーズ ギミック', 'VRChat 撮影 ポーズ'], techniques: ['line-of-action', 'weight-balance', 'gaze-direction'], terms: ['line-of-action', 'contrapposto', 'gesture'],
  },
  {
    id: 'g-camera-rig', name: 'カメラの固定・移動（ドローン・ドリーなど）', kind: 'standard',
    summary: 'カメラを空中に置く・決まった経路で動かす・被写体に追従させるなど、カメラ位置を自由にする機能やギミック。',
    effects: ['自撮りでは届かない高さ・角度', 'ローアングル・ハイアングルを安定して撮れる', '動画のカメラワーク'],
    cautions: ['VRChatの標準機能（カメラドローン・ドリーなど）の操作は公式Wikiで確認', 'ワールドによって利用が制限される場合がある'],
    alternatives: 'カメラを手に持ったまま自分がしゃがむ・高い場所に上るだけでも、アングルは大きく変えられます。',
    searchWords: ['VRChat カメラ ギミック', 'VRChat 三脚', 'VRChat 撮影 カメラ'], techniques: ['vrc-drone-dolly', 'camera-angle'], terms: ['vrc-drone', 'vrc-dolly', 'low-angle', 'high-angle'],
  },
  {
    id: 'g-mirror', name: 'ミラー・映り込み', kind: 'world',
    summary: '鏡・水面・光沢のある床など、映り込みを作れる場所や設置型のミラー。',
    effects: ['上下・左右に対称な画面', '現実と鏡像の二重の世界', 'ポーズの確認'],
    cautions: ['ミラーは負荷が高い場合があるので、使わないときは消す', '鏡に映った自分を撮る場合、左右が反転する'],
    alternatives: '水面や光沢のある床・ガラスのあるワールドを探す。編集で画像を反転して重ね、映り込み風にすることもできます。',
    searchWords: ['VRChat ミラー', 'VRChat 鏡 ギミック'], techniques: ['symmetry'], terms: ['mirror', 'reflection', 'symmetry'],
  },
  {
    id: 'g-particle', name: 'パーティクル・エフェクト', kind: 'avatar',
    summary: '光の粒・花びら・雪・煙・泡などを周囲に出すギミック。',
    effects: ['前景・空気感を足す', '幻想的・季節感のある演出', '光の粒で画面にきらめきを加える'],
    cautions: ['出しすぎると主役が隠れる', '周りの人の視界や負荷に配慮する'],
    alternatives: 'パーティクルのあるワールドを選ぶ、または編集で光の粒・霧を描き足す方法があります。',
    searchWords: ['VRChat パーティクル', 'VRChat エフェクト', 'VRChat 花びら'], techniques: ['atmospheric-perspective', 'fg-mg-bg'], terms: ['fog', 'god-rays', 'glow'],
  },
  {
    id: 'g-studio-world', name: '撮影用ワールド（フォトスタジオ）', kind: 'world',
    summary: '照明・背景・小道具を切り替えられる、撮影のためのワールド。',
    effects: ['背景や光を自分で選べる', '同じ条件で何度も撮り直せる', '背景を単色にして形を単純化できる'],
    cautions: ['ワールドの使い方・ルールは各ワールドの説明に従う', '混雑時は他の撮影者に配慮する'],
    alternatives: 'VRChat内のワールド検索で「Photo」「Studio」「撮影」などのキーワードで探せます。',
    searchWords: ['VRChat 撮影 ワールド', 'VRChat フォトスタジオ'], techniques: ['light-direction', 'environmental-storytelling'], terms: ['world-lighting'],
  },
  {
    id: 'g-panorama', name: '360°・パノラマ撮影', kind: 'avatar',
    summary: '周囲全体（360°）や横に長い範囲を撮影するためのカメラやギミック。リトルプラネットの素材にもなる。',
    effects: ['ワールドの空間全体を記録', 'リトルプラネットへの変換', '横長のパノラマ写真'],
    cautions: ['変換や結合には編集アプリが必要なことが多い', '対応環境と導入方法を確認'],
    alternatives: '少しずつカメラの向きを変えて重なりのある写真を何枚か撮り、編集アプリでつなげるとパノラマを作れます。',
    searchWords: ['VRChat 360 カメラ', 'VRChat パノラマ'], techniques: ['focal-length', 'cinematic-composition'], terms: ['panorama', 'little-planet'],
  },
  {
    id: 'g-edit-app', name: '画像編集アプリ', kind: 'edit',
    summary: '撮影後の明るさ・色・トリミング・合成・エフェクトを行うアプリ。ギミックがなくても多くの特殊表現を作れる。',
    effects: ['カラーグレーディング', 'ティルトシフト・グロー・色収差・ビネットの追加', '多重露光・合成'],
    cautions: ['編集で加えた表現は、写真に「編集済み」であることを明記したい場面もある', '他人のアバターやワールドを写した写真の公開ルールに注意'],
    alternatives: 'スマートフォンの写真アプリの編集機能でも、明るさ・色・トリミング・ビネットは調整できます。',
    searchWords: ['写真 編集 アプリ', 'レタッチ 講座'], techniques: ['basic-tone-adjust', 'color-grading', 'finishing'], terms: ['retouch', 'layer', 'mask', 'compositing'],
  },
]

export const gimmickById = Object.fromEntries(gimmicks.map((g) => [g.id, g])) as Record<string, Gimmick>
export const gimmickKindLabel = { avatar: 'アバター用', world: 'ワールド・場所', edit: '撮影後の編集', standard: '標準機能＋ギミック' } as const
