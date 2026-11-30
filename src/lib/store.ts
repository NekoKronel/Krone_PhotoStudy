// ブラウザ内保存（localStorage）。スキーマにバージョンを持たせ、将来アカウント／
// クラウド同期へ移行する際は load/save を差し替えるだけで済むようにしている（仕様 13-2）。
import { useRef, useSyncExternalStore } from 'react'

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
}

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
})

function load(): AppState {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return empty()
    const parsed = JSON.parse(raw)
    return { ...empty(), ...parsed }
  } catch {
    return empty()
  }
}

let state: AppState = load()
const listeners = new Set<() => void>()

function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state))
  } catch {
    /* 保存不可（プライベートモード等）でも動作は継続 */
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
export const markVisited = (id: string) =>
  update((s) => ({ ...s, visited: { ...s.visited, [id]: Date.now() } }))

export const toggleCompleted = (id: string) =>
  update((s) => ({ ...s, completed: { ...s.completed, [id]: !s.completed[id] } }))

export const recordQuiz = (qid: string, correct: boolean) =>
  update((s) => ({ ...s, quiz: { ...s.quiz, [qid]: { correct, at: Date.now() } } }))

export const recordGame = (gid: string, score: number) =>
  update((s) => {
    const prev = s.games[gid]
    return {
      ...s,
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
  update(() => ({ ...empty(), ...parsed }))
}
export function resetAll() {
  update(() => empty())
}

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36)
