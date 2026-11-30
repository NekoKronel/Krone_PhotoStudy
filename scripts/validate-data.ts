import { readFileSync } from 'node:fs'
// 教材データの整合性チェック：npm run validate
import { techniques, techniqueById, terms, termById, categories, references, refById, games, gameById, challenges, recommendedPath, analysisFeatures, featureById, analysisLayers, recipes, gimmicks, gimmickById, unknownItems, poseChecklist } from '../src/data/studio.ts'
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

// ---- 更新履歴
{
  const { changelog } = await import('../src/data/changelog.ts')
  const routes = /^\/(learn|technique|techniques|glossary|games|references|progress|planner|review|works|studio|recipes|gimmicks|sync|changelog|simulator)?(\/[a-z0-9-]+)?$/
  let prev = '9999-99-99'
  for (const e of changelog) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(e.date)) err(`changelog「${e.title}」: 日付の形式が不正 ${e.date}`)
    if (e.date > prev) err(`changelog「${e.title}」: 新しいものから順に並んでいない`)
    prev = e.date
    if (!e.items.length) err(`changelog「${e.title}」: 内容がない`)
    for (const l of e.links ?? []) {
      if (!routes.test(l.to)) err(`changelog「${e.title}」: 不明なリンク ${l.to}`)
      const m = l.to.match(/^\/(technique|glossary|games|recipes|gimmicks|learn)\/(.+)$/)
      if (m && !({ technique: techniqueById, glossary: termById, games: gameById, recipes: Object.fromEntries(recipes.map((r) => [r.id, r])), gimmicks: gimmickById, learn: Object.fromEntries(categories.map((c) => [c.id, c])) } as Record<string, Record<string, unknown>>)[m[1]][m[2]]) err(`changelog「${e.title}」: リンク先が存在しない ${l.to}`)
    }
  }
}

// ---- 写真分解スタジオ・撮影レシピ・ギミック
dup('analysis feature', analysisFeatures.map((f) => f.id))
dup('recipe', recipes.map((r) => r.id))
dup('gimmick', gimmicks.map((g) => g.id))
const layerIds = new Set(analysisLayers.map((l) => l.id))
for (const f of analysisFeatures) {
  const w = `feature ${f.id}`
  if (!layerIds.has(f.layer)) err(`${w}: レイヤー不明 ${f.layer}`)
  f.techniques.forEach((id) => !techniqueById[id] && err(`${w}: 技法なし ${id}`))
  f.terms.forEach((id) => !termById[id] && err(`${w}: 用語なし ${id}`))
  f.gimmicks.forEach((id) => !gimmickById[id] && err(`${w}: ギミックなし ${id}`))
  if (!f.howTo.length || !f.impressions.length) err(`${w}: 再現方法または印象がない`)
  if (!f.methods.standard && !f.methods.gimmick && !f.methods.edit) err(`${w}: 再現方法A/B/Cがすべて空`)
  if (f.beginner.length < 25 || f.expert.length < 40 || f.illust.length < 30) err(`${w}: 解説が短すぎる`)
}
for (const r of recipes) {
  const w = `recipe ${r.id}`
  r.features.forEach((id) => !featureById[id] && err(`${w}: 分析項目なし ${id}`))
  r.techniques.forEach((id) => !techniqueById[id] && err(`${w}: 技法なし ${id}`))
  r.gimmicks.forEach((id) => !gimmickById[id] && err(`${w}: ギミックなし ${id}`))
  r.terms.forEach((id) => !termById[id] && err(`${w}: 用語なし ${id}`))
  if (!r.steps.length || !r.methods.standard.length) err(`${w}: 手順または標準の再現方法がない`)
}
for (const g of gimmicks) {
  g.techniques.forEach((id) => !techniqueById[id] && err(`gimmick ${g.id}: 技法なし ${id}`))
  g.terms.forEach((id) => !termById[id] && err(`gimmick ${g.id}: 用語なし ${id}`))
  if (!g.searchWords.length) err(`gimmick ${g.id}: 検索キーワードなし`)
}
poseChecklist.forEach((p) => !techniqueById[p.techniqueId] && err(`poseChecklist: 技法なし ${p.techniqueId}`))
if (!unknownItems.length) err('unknownItems が空')
// 分析エンジン（src/lib/decompose.ts）が出す所見 ID は、すべて知識データにあること
{
  const src = readFileSync(new URL('../src/lib/decompose.ts', import.meta.url), 'utf8')
  const ids = new Set([...src.matchAll(/add\(\{ id: '([a-z0-9-]+)'/g)].map((m) => m[1]))
  const harmony = src.match(/const harmonyId = \{([^}]+)\}/)?.[1] ?? ''
  for (const m of harmony.matchAll(/'([a-z0-9-]+)'/g)) ids.add(m[1])
  ids.forEach((id) => !featureById[id] && err(`decompose.ts: 知識データにない所見 ${id}`))
  analysisFeatures.forEach((f) => !ids.has(f.id) && err(`feature ${f.id}: 分析エンジンが出力しない（到達しないカード）`))
}


console.log(`分析項目 ${analysisFeatures.length} / レシピ ${recipes.length} / ギミック種別 ${gimmicks.length}`)
console.log(`技法 ${techniques.length} / 用語 ${terms.length} / クイズ ${techniques.reduce((a, t) => a + t.quiz.length, 0)} / 図解 ${diagramIds.length} / 参考資料 ${references.length} / ゲーム ${games.filter((g) => g.implemented).length}実装 ・${games.length}件`)
if (errors.length) { console.error(errors.join('\n')); console.error(`\n${errors.length}件のエラー`); process.exit(1) }
console.log('データ整合性チェック OK')
