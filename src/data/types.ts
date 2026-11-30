// 教材データの型定義。コンテンツはすべて src/data/ 以下のデータとして管理し、
// UIコードと分離する（仕様 13-1）。本文中の {{termId}} / {{termId|表示名}} は
// 用語ポップアップに変換される。

export type CategoryId =
  | 'photo-basics'
  | 'photo-composition'
  | 'illust-composition'
  | 'camera-lens'
  | 'posing'
  | 'lighting'
  | 'color'
  | 'background'
  | 'cinematic'
  | 'vrchat'
  | 'editing'
  | 'project'

export type Difficulty = 1 | 2 | 3 // 1=初級 2=中級 3=上級

export interface Category {
  id: CategoryId
  order: number
  title: string
  short: string
  icon: string // components/Icon.tsx のアイコン名
  color: string // カテゴリの識別色
  intro: string
  /** 写真とイラスト／VRChatとの関係など、カテゴリ全体の導入解説（段落配列） */
  overview: string[]
  /** このカテゴリで扱う学習項目（仕様書の項目一覧）。techniqueかtermに紐づく */
  topics: { label: string; techniqueId?: string; termId?: string }[]
  relatedGames: string[]
  referenceIds: string[]
}

export interface QuizQuestion {
  id: string
  q: string
  choices: string[]
  answer: number
  explain: string
}

export interface Technique {
  id: string
  name: string
  reading?: string
  category: CategoryId
  difficulty: Difficulty
  tags: string[]
  /** 一言でいうと */
  oneLine: string
  /** どのような効果があるか */
  effects: string[]
  /** 使用場面 */
  scenes: string[]
  /** 3段階の説明 */
  levels: { beginner: string; intermediate: string; advanced: string }
  /** 図解ID（components/diagrams.tsx） */
  diagram: string
  diagramCaption: string
  /** 良い例・悪い例の比較図（任意） */
  compare?: { good: string; bad: string; goodCaption: string; badCaption: string }
  /** 手順 */
  steps: string[]
  photoExample: string
  illustExample: string
  vrchat: string
  /** VRChatで再現が難しい点と代替手段（仕様 11-3） */
  vrchatLimits?: string
  cautions: string[]
  failures: { mistake: string; fix: string }[]
  exercise: string
  relatedTechniques: string[]
  relatedTerms: string[]
  relatedGames: string[]
  quiz: QuizQuestion[]
  referenceIds: string[]
}

export type TermCategory =
  | '写真'
  | '構図'
  | 'イラスト'
  | '色彩'
  | 'ライティング'
  | '背景・パース'
  | '映像'
  | 'VRChat'
  | '編集'

export interface Term {
  id: string
  name: string
  reading?: string
  en?: string
  category: TermCategory
  /** 簡潔な意味（1文） */
  short: string
  /** 初心者向けの説明 */
  beginner: string
  /** 使用例 */
  example: string
  related?: string[]
  /** 詳しい技法ページ */
  techniqueId?: string
}

export interface Reference {
  id: string
  name: string
  url: string
  lang: 'ja' | 'en' | 'multi'
  group: string
  uses: string[]
  important?: boolean
  note?: string
}

export interface GameMeta {
  id: string
  no: number
  title: string
  phase: 2 | 3 | 4
  summary: string
  implemented: boolean
  relatedTechniques: string[]
}
