import { categories, categoryTechniqueIds, allQuizIds, techniques, terms, games } from '../data'
import type { AppState } from './store'

export function categoryProgress(s: AppState, cid: string) {
  const ids = categoryTechniqueIds(cid)
  const done = ids.filter((id) => s.completed[id]).length
  return { done, total: ids.length, pct: ids.length ? Math.round((done / ids.length) * 100) : 0 }
}

export function overallProgress(s: AppState) {
  const done = techniques.filter((t) => s.completed[t.id]).length
  const quizAnswered = allQuizIds.filter((q) => s.quiz[q]).length
  const quizCorrect = allQuizIds.filter((q) => s.quiz[q]?.correct).length
  const playable = games.filter((g) => g.implemented)
  const gamesPlayed = playable.filter((g) => s.games[g.id]).length
  return {
    techniquesDone: done,
    techniquesTotal: techniques.length,
    pct: Math.round((done / techniques.length) * 100),
    quizAnswered,
    quizCorrect,
    quizTotal: allQuizIds.length,
    quizRate: quizAnswered ? Math.round((quizCorrect / quizAnswered) * 100) : 0,
    gamesPlayed,
    gamesTotal: playable.length,
    termsLearned: s.learnedTerms.length,
    termsTotal: terms.length,
    categories: categories.map((c) => ({ c, ...categoryProgress(s, c.id) })),
  }
}

export function recentVisited(s: AppState, n = 5) {
  return Object.entries(s.visited)
    .sort((a, b) => b[1] - a[1])
    .map(([id]) => id)
    .filter((id) => techniques.some((t) => t.id === id))
    .slice(0, n)
}
