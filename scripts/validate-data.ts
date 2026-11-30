// 教材データの整合性チェック：npm run validate
import { techniques, techniqueById, terms, termById, categories, references, refById, games, gameById, challenges, recommendedPath } from '../src/data/index.ts'
import { diagramIds } from '../src/components/diagrams.tsx'

const errors: string[] = []
const err = (m: string) => errors.push(m)
const TOKEN = /\{\{([a-z0-9-]+)(?:\|[^}]+)?\}\}/g
const scanText = (where: string, s: string) => { for (const m of s.matchAll(TOKEN)) if (!termById[m[1]]) err(`${where}: 未定義の用語 {{${m[1]}}}`) }
const dup = (name: string, ids: string[]) => { const seen = new Set<string>(); ids.forEach((id) => { if (seen.has(id)) err(`${name}: ID重複 ${id}`); seen.add(id) }) }

dup('technique', techniques.map((t) => t.id))
dup('term', terms.map((t) => t.id))
dup('quiz', techniques.flatMap((t) => t.quiz.map((q) => q.id)))
const diagrams = new Set(diagramIds)

for (const t of techniques) {
  const w = `technique ${t.id}`
  if (!categories.some((c) => c.id === t.category)) err(`${w}: カテゴリ不明 ${t.category}`)
  if (!diagrams.has(t.diagram)) err(`${w}: 図解なし ${t.diagram}`)
  if (t.compare) for (const d of [t.compare.good, t.compare.bad]) if (!diagrams.has(d)) err(`${w}: 比較図なし ${d}`)
  t.relatedTechniques.forEach((id) => !techniqueById[id] && err(`${w}: 関連技法なし ${id}`))
  t.relatedTerms.forEach((id) => !termById[id] && err(`${w}: 関連用語なし ${id}`))
  t.relatedGames.forEach((id) => !gameById[id] && err(`${w}: ゲームなし ${id}`))
  t.referenceIds.forEach((id) => !refById[id] && err(`${w}: 参考資料なし ${id}`))
  if (!t.quiz.length) err(`${w}: クイズなし`)
  t.quiz.forEach((q) => { if (q.answer < 0 || q.answer >= q.choices.length) err(`${w}: 正答番号が範囲外 ${q.id}`) })
  const texts = [t.oneLine, ...Object.values(t.levels), t.photoExample, t.illustExample, t.vrchat, t.vrchatLimits ?? '', t.exercise, ...t.steps, ...t.cautions]
  texts.forEach((s) => scanText(w, s))
  if (t.levels.beginner.length < 40 || t.levels.intermediate.length < 60 || t.levels.advanced.length < 60) err(`${w}: 説明が短すぎる`)
}
for (const t of terms) {
  if (t.techniqueId && !techniqueById[t.techniqueId]) err(`term ${t.id}: 技法なし ${t.techniqueId}`)
  t.related?.forEach((id) => !termById[id] && err(`term ${t.id}: 関連用語なし ${id}`))
}
for (const c of categories) {
  c.topics.forEach((tp) => {
    if (tp.techniqueId && !techniqueById[tp.techniqueId]) err(`category ${c.id}: 技法なし ${tp.techniqueId}`)
    if (tp.termId && !termById[tp.termId]) err(`category ${c.id}: 用語なし ${tp.termId}`)
    if (!tp.techniqueId && !tp.termId) err(`category ${c.id}: 項目「${tp.label}」の参照先なし`)
  })
  c.relatedGames.forEach((id) => !gameById[id] && err(`category ${c.id}: ゲームなし ${id}`))
  c.referenceIds.forEach((id) => !refById[id] && err(`category ${c.id}: 参考資料なし ${id}`))
}
games.forEach((g) => g.relatedTechniques.forEach((id) => !techniqueById[id] && err(`game ${g.id}: 技法なし ${id}`)))
challenges.forEach((c) => c.techniques.forEach((id) => !techniqueById[id] && err(`challenge ${c.id}: 技法なし ${id}`)))
recommendedPath.forEach((id) => !techniqueById[id] && err(`recommendedPath: 技法なし ${id}`))
references.forEach((r) => { if (!/^https:\/\//.test(r.url)) err(`reference ${r.id}: URL不正`) })

console.log(`技法 ${techniques.length} / 用語 ${terms.length} / クイズ ${techniques.reduce((a, t) => a + t.quiz.length, 0)} / 図解 ${diagramIds.length} / 参考資料 ${references.length} / ゲーム ${games.filter((g) => g.implemented).length}実装 ・${games.length}件`)
if (errors.length) { console.error(errors.join('\n')); console.error(`\n${errors.length}件のエラー`); process.exit(1) }
console.log('データ整合性チェック OK')
