// Photo Analysis Studio（写真分解・ビジュアル分析）と Photo Recipe Finder の型定義。

/** 分析レイヤー（追加仕様 3-2 の A〜H ＋全体の雰囲気） */
export type LayerId = 'comp' | 'camera' | 'light' | 'color' | 'depth' | 'gaze' | 'fx' | 'illust' | 'mood'

/** 分析の確度（追加仕様 7）。high=画像上で明確に確認できる / estimate=可能性を判断できる / unknown=画像だけでは判断できない */
export type Certainty = 'high' | 'estimate' | 'unknown'

/** その技術がどの分野のものか（写真とイラストの共通点・違いを区別する。追加仕様 14） */
export type Domain = 'common' | 'photo' | 'illust'

export interface LayerMeta {
  id: LayerId
  name: string
  short: string
  color: string
  icon: string
  desc: string
  /** 追加仕様 12 の実装 Phase（表示上の目安） */
  phase: 1 | 2 | 5
}

/** 同じ効果を作る3つの方法（追加仕様 6：A 標準機能中心 / B ギミック / C 編集） */
export interface Methods { standard?: string; gimmick?: string; edit?: string }

/** 分析項目の知識（カードに表示する解説）。分析で見つかった所見はこの ID を参照する */
export interface AnalysisFeature {
  id: string
  layer: LayerId
  name: string
  domain: Domain
  /** 初心者向けの解説 */
  beginner: string
  /** 専門的な解説 */
  expert: string
  /** その表現が与える印象 */
  impressions: string[]
  /** VRChat で再現する方法（手順） */
  howTo: string[]
  methods: Methods
  techniques: string[]
  terms: string[]
  gimmicks: string[]
  exercise: string
  /** イラストでの扱い・イラストの知識を撮影に応用する方法（追加仕様 9） */
  illust: string
}

export interface Recipe {
  id: string
  title: string
  oneLine: string
  moods: string[]
  difficulty: 1 | 2 | 3
  /** この表現の特徴（分析項目 ID）。写真分析の結果との照合に使う */
  features: string[]
  composition: string[]
  camera: string[]
  lighting: string[]
  color: string[]
  techniques: string[]
  gimmicks: string[]
  steps: string[]
  finishing: string[]
  methods: { standard: string[]; gimmick: string[]; edit: string[] }
  terms: string[]
  exercise: string
  cautions?: string[]
}

/** カメラギミックの「種類」。実在の商品名は載せず、検索リンクで探してもらう（画像・商品情報の権利と正確さのため） */
export interface Gimmick {
  id: string
  name: string
  kind: 'avatar' | 'world' | 'edit' | 'standard'
  summary: string
  effects: string[]
  /** 使うときの注意（利用規約・対応環境など） */
  cautions: string[]
  /** 標準機能や編集での代替 */
  alternatives: string
  /** 検索キーワード（BOOTH などで探すためのもの） */
  searchWords: string[]
  techniques: string[]
  terms: string[]
}
