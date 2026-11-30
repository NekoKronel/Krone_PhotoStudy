// 学習履歴の分析（Phase 5）：活動カレンダー・連続日数・カテゴリ別の理解度・おすすめ
import { categories, categoryTechniqueIds, gameById, games, recommendedPath, techniqueById, techniques } from '../data'
import type { AppState, HistoryEvent } from './store'

export const dayKey = (t: number) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }

export function activityByDay(h: HistoryEvent[]) {
  const m = new Map<string, number>()
  h.forEach((e) => m.set(dayKey(e.t), (m.get(dayKey(e.t)) ?? 0) + 1))
  return m
}

export function streaks(h: HistoryEvent[], now = Date.now()) {
  const days = new Set(h.map((e) => dayKey(e.t)))
  const DAY = 86400000
  let cur = 0
  let t = days.has(dayKey(now)) ? now : now - DAY // 今日まだ学習していなくても昨日まで続いていれば継続中
  while (days.has(dayKey(t))) { cur++; t -= DAY }
  const sorted = [...days].sort()
  let best = 0, run = 0, prev = ''
  for (const d of sorted) {
    const p = new Date(d); p.setDate(p.getDate() - 1)
    run = prev === dayKey(p.getTime()) ? run + 1 : 1
    best = Math.max(best, run); prev = d
  }
  return { current: cur, best, activeDays: days.size }
}

const quizCategory: Record<string, string> = Object.fromEntries(techniques.flatMap((t) => t.quiz.map((q) => [q.id, t.category])))
const quizTechnique: Record<string, string> = Object.fromEntries(techniques.flatMap((t) => t.quiz.map((q) => [q.id, t.id])))

export function categoryStats(s: AppState) {
  return categories.map((c) => {
    const ids = categoryTechniqueIds(c.id)
    const done = ids.filter((i) => s.completed[i]).length
    const qs = Object.entries(s.quiz).filter(([q]) => quizCategory[q] === c.id)
    const ok = qs.filter(([, v]) => v.correct).length
    const gs = c.relatedGames.map((g) => s.games[g]?.best).filter((v): v is number => v !== undefined)
    const completion = ids.length ? done / ids.length : 0
    const quizAcc = qs.length ? ok / qs.length : null
    const gameAvg = gs.length ? gs.reduce((a, b) => a + b, 0) / gs.length / 100 : null
    // 理解度：学習済み率・クイズ正答率・ゲーム成績の平均（未挑戦の要素は除く）
    const parts = [completion, quizAcc, gameAvg].filter((v): v is number => v !== null)
    const mastery = parts.reduce((a, b) => a + b, 0) / parts.length
    return { c, completion, quizAcc, quizN: qs.length, gameAvg, mastery }
  })
}

export function gameTrend(h: HistoryEvent[], gid: string, n = 12) {
  return h.filter((e) => e.type === 'game' && e.id === gid && e.v !== undefined).slice(-n).map((e) => e.v as number)
}

export interface Rec { text: string; to: string; label: string }
export function recommendations(s: AppState): Rec[] {
  const out: Rec[] = []
  // 1. 最後に間違えたクイズの技法を復習
  const wrong = Array.from(new Set(Object.entries(s.quiz).filter(([, v]) => !v.correct).sort((a, b) => b[1].at - a[1].at).map(([q]) => quizTechnique[q]).filter(Boolean)))
  wrong.slice(0, 3).forEach((t) => out.push({ text: 'クイズで間違えた技法を復習しましょう', to: `/technique/${t}#quiz`, label: techniqueById[t].name }))
  // 2. 理解度の低いカテゴリの、未学習の技法
  const stats = categoryStats(s).filter((x) => x.completion < 1).sort((a, b) => a.mastery - b.mastery)
  for (const st of stats.slice(0, 2)) {
    const next = categoryTechniqueIds(st.c.id).find((i) => !s.completed[i])
    if (next) out.push({ text: `理解度が低めの「${st.c.title}」から`, to: `/technique/${next}`, label: techniqueById[next].name })
  }
  // 3. 得点の低いゲームに再挑戦
  games.filter((g) => g.implemented && s.games[g.id] && s.games[g.id].best < 70).slice(0, 2).forEach((g) => out.push({ text: `最高点 ${s.games[g.id].best}点。もう一度挑戦`, to: `/games/${g.id}`, label: `GAME ${String(g.no).padStart(2, '0')}：${g.title}` }))
  // 4. まだ遊んでいないゲーム
  const unplayed = games.filter((g) => g.implemented && !s.games[g.id])
  if (unplayed.length) out.push({ text: 'まだ挑戦していないゲーム', to: `/games/${unplayed[0].id}`, label: gameById[unplayed[0].id].title })
  // 5. 学習を写真に活かす
  if (s.completed && Object.values(s.completed).filter(Boolean).length >= 5 && !s.plans.length) out.push({ text: '学んだ技法を使って撮影計画を立ててみましょう', to: '/planner', label: 'ビジュアルプランナー' })
  if (s.plans.some((p) => p.resultImage && !p.reviewId)) out.push({ text: '撮影済みの計画を振り返りましょう', to: '/review', label: '作品分析・振り返り' })
  // 6. おすすめ順の続き
  const nextPath = recommendedPath.find((i) => !s.completed[i])
  if (nextPath && !out.some((r) => r.to.startsWith(`/technique/${nextPath}`))) out.push({ text: 'おすすめ学習順の次', to: `/technique/${nextPath}`, label: techniqueById[nextPath].name })
  return out.slice(0, 7)
}
