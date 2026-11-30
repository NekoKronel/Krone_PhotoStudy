import type { Technique, Term } from './types'
import { techniques1 } from './techniques-1'
import { techniques2 } from './techniques-2'
import { techniques3 } from './techniques-3'
import { techniques4 } from './techniques-4'
import { glossaryA } from './glossary-a'
import { glossaryB } from './glossary-b'
import { glossaryC } from './glossary-c'
import { categories } from './categories'

export * from './categories'
export * from './references'
export * from './games'

export const techniques: Technique[] = [...techniques1, ...techniques2, ...techniques3, ...techniques4]
export const techniqueById = Object.fromEntries(techniques.map((t) => [t.id, t])) as Record<string, Technique>

export const terms: Term[] = [...glossaryA, ...glossaryB, ...glossaryC]
export const termById = Object.fromEntries(terms.map((t) => [t.id, t])) as Record<string, Term>

export const techniquesByCategory = (cid: string) =>
  techniques.filter((t) => t.category === cid)

export const allQuizIds = techniques.flatMap((t) => t.quiz.map((q) => q.id))

export const difficultyLabel = { 1: '初級', 2: '中級', 3: '上級' } as const

/** 各カテゴリの「学習すべき技法」（topicsから一意に取得、技法のカテゴリ所属も加える） */
export function categoryTechniqueIds(cid: string): string[] {
  const c = categories.find((x) => x.id === cid)
  const own = techniquesByCategory(cid).map((t) => t.id)
  const fromTopics = (c?.topics ?? []).map((t) => t.techniqueId).filter(Boolean) as string[]
  return Array.from(new Set([...own, ...fromTopics]))
}

