// ブラウザ内保存（localStorage）。スキーマにバージョンを持たせ、将来アカウント／
// クラウド同期へ移行する際は load/save を差し替えるだけで済むようにしている（仕様 13-2）。
import { useRef, useSyncExternalStore } from 'react'
import type { Decomposition } from './decompose'
import type { LayerId } from '../data/studio-types'

export interface ShootPlan {
  id: string
  title: string
  createdAt: number
  updatedAt: number
  /** 入力項目（仕様 8-1）。キーは data/planner.ts の planFields */
  fields: Record<string, string>
  colors: { main: string; sub: string; accent: string }
  /** 参考画像：外部URL または "idb:<id>"（IndexedDB） */
  refImages: string[]
  techniques: string[]
  sketch?: string // ラフスケッチ（idb:）
  resultImage?: string // 完成写真（idb: または URL）
  status: 'planning' | 'shot' | 'reviewed'
  challengeId?: string
  reviewId?: string
}

/** 振り返り（仕様 2-7）。checks は data/checklist.ts の項目ID → true/false/未評価(null) */
export interface Review {
  id: string
  at: number
  title: string
  planId?: string
  image?: string
  checks: Record<string, boolean | null>
  notes: { good: string; improve: string; next: string }
  /** 画像分析で自動推定した項目と理由（手動で変更すると消える） */
  auto?: Record<string, string>
  workId?: string
}

/** 作品（ギャラリー）。画像は imageStore の参照 */
export interface Work {
  id: string
  title: string
  image: string
  createdAt: number
  shotAt?: string // YYYY-MM-DD
  world?: string
  tags: string[]
  note: string
  planId?: string
  reviewId?: string
}

/**
 * 写真分解スタジオの分析結果（追加仕様 11）。元画像は imageStore（IndexedDB）に置き、ここには参照だけを持つ。
 * 画像上の座標は result 内ですべて 0..1 の正規化座標。
 */
export interface PhotoAnalysisRecord {
  id: string
  title: string
  /** 画像ID（"idb:<id>"） */
  image: string
  createdAt: number
  updatedAt: number
  kind: 'photo' | 'illust'
  /** own=自分の作品（改善提案向け） / reference=参考作品（再現チャレンジ向け） */
  source: 'own' | 'reference'
  /** 分析項目（レイヤー） */
  layers: LayerId[]
  /** 分析結果（所見・確度・座標・解説） */
  result: Decomposition
  techniqueIds: string[]
  /** 関連ギミック（種類）ID。仕様書の「関連商品ID」に相当（商品名は載せない方針） */
  gimmickIds: string[]
  recipeIds: string[]
  note: string
  tags: string[]
  /** Before / After 比較用の再現画像 */
  after?: { image: string; at: number; result: Decomposition; pose?: boolean | null }
  quizBest?: number
}

/** 学習履歴（Phase 5）。上限件数を超えたら古いものから捨てる */
export type HistoryType = 'visit' | 'complete' | 'quiz' | 'game' | 'plan' | 'review' | 'work' | 'analysis'
export interface HistoryEvent { t: number; type: HistoryType; id: string; v?: number }
const HISTORY_MAX = 3000

export interface AppState {
  version: 1
  visited: Record<string, number> // techniqueId / categoryId -> 最終閲覧時刻
  completed: Record<string, boolean> // techniqueId -> 学習済みにした
  quiz: Record<string, { correct: boolean; at: number }> // questionId -> 最新結果
  games: Record<string, { best: number; plays: number; last: number; at: number }>
  favTechniques: string[]
  favTerms: string[]
  learnedTerms: string[]
  plans: ShootPlan[]
  challenges: Record<string, boolean>
  reviews: Review[]
  works: Work[]
  analyses: PhotoAnalysisRecord[]
  history: HistoryEvent[]
}

const KEY = 'vva:state:v1'

const empty = (): AppState => ({
  version: 1,
  visited: {},
  completed: {},
  quiz: {},
  games: {},
  favTechniques: [],
  favTerms: [],
  learnedTerms: [],
  plans: [],
  challenges: {},
  reviews: [],
  works: [],
  analyses: [],
  history: [],
})

/** 読み込んだデータの形を整える（壊れた・古いバックアップで画面が落ちないように、型の違う項目は初期値に戻す） */
function sanitize(parsed: Record<string, unknown>): AppState {
  const base = empty()
  const out: Record<string, unknown> = { ...base }
  for (const k of Object.keys(base) as (keyof AppState)[]) {
    const v = parsed[k], d = base[k]
    if (v === undefined) continue
    if (Array.isArray(d) ? Array.isArray(v) : typeof v === typeof d && v !== null) out[k] = v
  }
  return out as unknown as AppState
}

function load(): AppState {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return empty()
    return sanitize(JSON.parse(raw))
  } catch {
    return empty()
  }
}

let state: AppState = load()
const listeners = new Set<() => void>()

/** 直近の保存に失敗したか（容量不足・プライベートモードなど）。画面上部に警告を出すために使う */
let saveError: string | null = null
try { localStorage.setItem('vva:probe', '1'); localStorage.removeItem('vva:probe') } catch { saveError = 'unavailable' }
export const getSaveError = () => saveError

function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state))
    saveError = null
  } catch (e) {
    // 保存できなくても動作は継続するが、利用者には知らせる（このままでは再読み込みで変更が消える）
    saveError = (e as Error)?.name === 'QuotaExceededError' ? 'quota' : 'unavailable'
  }
}

export function update(fn: (s: AppState) => AppState) {
  state = fn(state)
  persist()
  listeners.forEach((l) => l())
}

export function getState() {
  return state
}

function shallowEqual(a: unknown, b: unknown) {
  if (Object.is(a, b)) return true
  if (typeof a !== 'object' || typeof b !== 'object' || !a || !b || Array.isArray(a) !== Array.isArray(b)) return false
  const ka = Object.keys(a as object)
  const kb = Object.keys(b as object)
  if (ka.length !== kb.length) return false
  return ka.every((k) => Object.is((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]))
}

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => {
    listeners.delete(l)
  }
}

/** セレクタが新しいオブジェクトを返しても、浅い比較で同じなら前回の値を返す */
/** 保存エラーの状態を購読する */
export function useSaveError() {
  return useSyncExternalStore(subscribe, () => saveError)
}

export function useStore<T>(sel: (s: AppState) => T): T {
  const cache = useRef<{ v: T } | null>(null)
  return useSyncExternalStore(subscribe, () => {
    const v = sel(state)
    if (cache.current && shallowEqual(cache.current.v, v)) return cache.current.v
    cache.current = { v }
    return v
  })
}

// ---- 便利関数 ----
const withLog = (s: AppState, type: HistoryType, id: string, v?: number): HistoryEvent[] => {
  const h = [...s.history, { t: Date.now(), type, id, ...(v !== undefined ? { v } : {}) }]
  return h.length > HISTORY_MAX ? h.slice(h.length - HISTORY_MAX) : h
}
export const logEvent = (type: HistoryType, id: string, v?: number) => update((s) => ({ ...s, history: withLog(s, type, id, v) }))

export const markVisited = (id: string) =>
  update((s) => ({ ...s, visited: { ...s.visited, [id]: Date.now() }, history: withLog(s, 'visit', id) }))

export const toggleCompleted = (id: string) =>
  update((s) => ({ ...s, completed: { ...s.completed, [id]: !s.completed[id] }, history: s.completed[id] ? s.history : withLog(s, 'complete', id) }))

export const recordQuiz = (qid: string, correct: boolean) =>
  update((s) => ({ ...s, quiz: { ...s.quiz, [qid]: { correct, at: Date.now() } }, history: withLog(s, 'quiz', qid, correct ? 1 : 0) }))

export const recordGame = (gid: string, score: number) =>
  update((s) => {
    const prev = s.games[gid]
    return {
      ...s,
      history: withLog(s, 'game', gid, score),
      games: {
        ...s.games,
        [gid]: {
          best: Math.max(prev?.best ?? 0, score),
          plays: (prev?.plays ?? 0) + 1,
          last: score,
          at: Date.now(),
        },
      },
    }
  })

const toggleIn = (arr: string[], id: string) =>
  arr.includes(id) ? arr.filter((x) => x !== id) : [...arr, id]

export const toggleFavTechnique = (id: string) =>
  update((s) => ({ ...s, favTechniques: toggleIn(s.favTechniques, id) }))
export const toggleFavTerm = (id: string) =>
  update((s) => ({ ...s, favTerms: toggleIn(s.favTerms, id) }))
export const toggleLearnedTerm = (id: string) =>
  update((s) => ({ ...s, learnedTerms: toggleIn(s.learnedTerms, id) }))

export function exportData(): string {
  return JSON.stringify(state, null, 2)
}
export function importData(json: string) {
  const parsed = JSON.parse(json)
  if (parsed?.version !== 1) throw new Error('対応していないデータ形式です')
  update(() => sanitize(parsed))
}
export function resetAll() {
  update(() => empty())
}

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36)
