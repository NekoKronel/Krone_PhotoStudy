// 写真分解の結果を「撮影に使える知識」に変換する（追加仕様 6・8・5-2）。
// - 撮影レシピの自動生成（再現方法 A 標準機能 / B ギミック / C 編集）
// - 既存の撮影レシピ（Photo Recipe Finder）との照合
// - 改善提案（唯一の正解ではなく、複数の方向性を示す）
// - Before / After 比較
// - 分析結果からのクイズ
import type { Decomposition, Finding } from './decompose'
import type { LayerId } from '../data/studio-types'
import { featureById, recipes, layerById } from '../data/studio'
import type { Recipe } from '../data/studio-types'

/** カード・レシピで「当たり前に毎回出る」項目。レシピの主な特徴からは外す */
const GENERIC = new Set(['color-palette', 'depth-layers', 'gaze-path', 'comp-balance', 'mood-overall', 'il-value', 'cam-medium', 'light-key'])
const LAYER_ORDER: LayerId[] = ['comp', 'camera', 'light', 'color', 'depth', 'fx', 'gaze', 'illust', 'mood']
const cw = (f: Finding) => (f.certainty === 'high' ? 1 : f.certainty === 'estimate' ? 0.65 : 0)
const uniq = <T,>(a: T[]) => Array.from(new Set(a))

/** 分析の主な特徴（重要度順） */
export function keyFindings(d: Decomposition, max = 8): Finding[] {
  const list = d.findings.filter((f) => !GENERIC.has(f.id) && f.certainty !== 'unknown')
  return list.sort((a, b) => cw(b) * (0.5 + b.score) - cw(a) * (0.5 + a.score) || LAYER_ORDER.indexOf(a.layer) - LAYER_ORDER.indexOf(b.layer)).slice(0, max)
}

/** 分析結果に関連する技法・ギミック・レシピの ID（保存データに持たせる。追加仕様 11） */
export function relatedIds(d: Decomposition) {
  const fs = d.findings.map((f) => featureById[f.id]).filter(Boolean)
  return {
    techniqueIds: uniq(fs.flatMap((f) => f.techniques)),
    gimmickIds: uniq(fs.flatMap((f) => f.gimmicks)),
    recipeIds: matchRecipes(d).slice(0, 5).map((m) => m.recipe.id),
  }
}

export interface RecipeMatch { recipe: Recipe; score: number; shared: string[] }
/** 分析結果と特徴が近い撮影レシピ */
export function matchRecipes(d: Decomposition): RecipeMatch[] {
  const weight = new Map(d.findings.map((f) => [f.id, cw(f) * (GENERIC.has(f.id) ? 0.3 : 1)]))
  return recipes
    .map((r) => { const shared = r.features.filter((id) => weight.has(id)); const s = shared.reduce((a, id) => a + (weight.get(id) ?? 0), 0) / Math.sqrt(r.features.length); return { recipe: r, score: s, shared } })
    .filter((m) => m.shared.length >= 2 || (m.shared.length === 1 && m.score > 0.5))
    .sort((a, b) => b.score - a.score)
}

/** 場所（ワールド）選びの手がかり */
const placeHint: Record<string, string> = {
  'light-back': '強い光源（夕日・ライト）を背にできる場所', 'light-lowkey': '暗く、一部だけ光が当たる場所', 'light-highkey': '白っぽく明るい場所',
  'light-multi': '色の違う光が混ざる場所（ネオン・ステージなど）', 'color-warm': '夕方や電球色の照明の場所', 'color-cool': '夜・水辺・雪など寒色の場所',
  'depth-atmos': '霧（フォグ）や遠景のある場所', 'comp-leading': '道・通路など奥へ伸びる線のある場所', 'cam-perspective': '奥へまっすぐ伸びる廊下や道',
  'fx-reflection': '水面・ミラー・光沢のある床のある場所', 'comp-symmetry': '左右対称な建物や通路', 'comp-negative': '空・海・霧など情報の少ない背景のある場所',
  'cam-low': '空や高い天井が見える開けた場所', 'fx-tiltshift': '街並みを見下ろせる高い場所', 'fx-littleplanet': '周りが開けた広場', 'depth-foreground': '花・葉・柵など手前に置ける物がある場所',
  'color-vivid': '色の鮮やかなワールド', 'color-muted': '曇り・霧など色の淡いワールド', 'depth-bokeh': '背景が遠くまで続く場所（ボケを大きくできる）',
}

export interface GeneratedRecipe {
  title: string
  features: { id: string; name: string; result: string; certainty: Finding['certainty'] }[]
  composition: string[]
  camera: string[]
  lighting: string[]
  color: string[]
  technique: string[]
  techniques: string[]
  gimmicks: string[]
  terms: string[]
  steps: string[]
  finishing: string[]
  methods: { key: 'A' | 'B' | 'C'; title: string; desc: string; items: { name: string; text: string }[] }[]
}

export function generateRecipe(d: Decomposition, kind: 'photo' | 'illust' = 'photo'): GeneratedRecipe {
  const keys = keyFindings(d)
  const feat = (f: Finding) => featureById[f.id]
  const byLayer = (ls: LayerId[]) => keys.filter((f) => ls.includes(f.layer))
  const first = (ls: LayerId[], n = 1) => uniq(byLayer(ls).flatMap((f) => feat(f).howTo.slice(0, n)))
  const names = keys.slice(0, 4).map((f) => feat(f).name.replace(/（.*?）/g, '').replace(/に近い配置|の可能性|らしい表現/g, ''))
  const pal = d.palette
  const main = pal.find((p) => p.role === 'main'), sub = pal.find((p) => p.role === 'sub'), acc = pal.find((p) => p.role === 'accent')
  const colorLines = [`パレットの目安：メイン ${main?.name ?? '-'}${sub ? `／サブ ${sub.name}` : ''}${acc ? `／アクセント ${acc.name}` : ''}（面積比はメインを大きく、アクセントを小さく）`, ...first(['color'])]
  const lightKey = d.findings.find((f) => f.id === 'light-key')
  const places = uniq(d.findings.map((f) => placeHint[f.id]).filter(Boolean)).slice(0, 3)
  const poseTips = uniq(d.findings.filter((f) => f.id === 'il-flow' || f.id === 'il-silhouette').flatMap((f) => feat(f).howTo.slice(0, 1)))

  const steps = [
    `場所（ワールド）を選ぶ：${places.length ? places.join('、') : '目指す雰囲気・色に近いワールド'}`,
    `主役の立ち位置と光：${lightKey ? lightKey.result.replace(/可能性があります。.*$/, '向きに合わせて、ワールドの光源に対する立ち位置を決める') : first(['light'])[0] ?? 'ワールドの光源に対して、顔に光が当たる向きを探す'}`,
    `ポーズ：${poseTips.length ? poseTips.join('、') : 'ミラーで、体の線（ラインオブアクション）と顔の向きを確認する'}（ポーズは自動では分析していません）`,
    ...first(['camera']).slice(0, 2).map((t) => `カメラ：${t}`),
    ...first(['comp', 'gaze']).slice(0, 2).map((t) => `構図：${t}`),
    ...first(['fx', 'depth']).slice(0, 2).map((t) => `撮影技法：${t}`),
    '撮影して確認：写真を小さく縮めても主役が最初に目に入るか確認し、元の画像と並べて比べる（Before / After）',
  ]
  const finishing = uniq(keys.map((f) => feat(f).methods.edit).filter(Boolean) as string[]).slice(0, 4)
  if (main) finishing.push(`色の仕上げ：全体を${main.name}寄り${acc ? `に、${acc.name}のアクセントを残す` : 'にそろえる'}`)

  const meth = (key: 'A' | 'B' | 'C', m: 'standard' | 'gimmick' | 'edit', title: string, desc: string) => ({
    key, title, desc,
    items: keys.map((f) => ({ name: feat(f).name, text: feat(f).methods[m] ?? (m === 'standard' ? 'この特徴は標準機能だけでは再現が難しい表現です（B・Cを参照）。' : '') })).filter((x) => x.text),
  })
  return {
    title: names.length ? `${names.join(' × ')} の撮影レシピ` : 'この写真の撮影レシピ',
    features: keys.map((f) => ({ id: f.id, name: feat(f).name, result: f.result, certainty: f.certainty })),
    composition: first(['comp', 'gaze'], 2).slice(0, 4),
    camera: first(['camera'], 2).slice(0, 4),
    lighting: lightKey ? [lightKey.result, ...first(['light'])].slice(0, 4) : first(['light'], 2).slice(0, 4),
    color: colorLines.slice(0, 4),
    technique: first(['fx', 'depth', 'illust']).slice(0, 4),
    techniques: uniq(d.findings.flatMap((f) => feat(f).techniques)).slice(0, 10),
    gimmicks: uniq(keys.flatMap((f) => feat(f).gimmicks)),
    terms: uniq(keys.flatMap((f) => feat(f).terms)).slice(0, 12),
    steps,
    finishing,
    methods: [
      meth('A', 'standard', '無料・標準機能中心', '標準カメラと、立ち位置・アングル・構図・ライティングの調整で近づける方法'),
      meth('B', 'gimmick', '専用ギミックを使用', '魚眼・被写界深度・フィルター・ライトなどのギミックで表現を強める方法'),
      meth('C', 'edit', '高度な編集', '撮影後の画像編集や、複数画像の合成を組み合わせる方法'),
    ].map((m) => (kind === 'illust' && m.key === 'B' ? { ...m, desc: `${m.desc}（イラストの表現を撮影で再現するときの手段です）` } : m)),
  }
}

// ---------------------------------------------------------------- 改善提案
export interface Suggestion { area: string; layer: LayerId; observation: string; options: { label: string; text: string; techniqueId: string }[] }

export function improvements(d: Decomposition): Suggestion[] {
  const has = (id: string) => d.findings.some((f) => f.id === id)
  const s = d.stats, fx = d.focus
  const out: Suggestion[] = []
  const edge = Math.min(fx.x, 1 - fx.x, fx.y, 1 - fx.y)
  if (edge < 0.1) out.push({ area: '主役の配置', layer: 'comp', observation: '最も目を引く場所が画面の端に近く、視線が画面の外へ逃げやすい配置です。', options: [
    { label: '整える', text: '主役を三分割の交点まで内側に寄せ、安定させる。', techniqueId: 'rule-of-thirds' },
    { label: '活かす', text: '端に置いたまま、主役の顔を画面の内側へ向け、反対側に大きな余白を作って「意図的な配置」にする。', techniqueId: 'negative-space' },
  ] })
  else if (has('comp-center') && !has('comp-symmetry')) out.push({ area: '主役の配置', layer: 'comp', observation: '主役が中央にあり、まっすぐ伝わる一方で、背景によっては単調に見えることがあります。', options: [
    { label: '強める', text: '背景も左右対称な場所にして、中央構図の力強さを活かす。', techniqueId: 'symmetry' },
    { label: '変化をつける', text: '主役を三分割の位置へずらし、視線の先に余白を作って物語性を出す。', techniqueId: 'rule-of-thirds' },
  ] })
  const lvl = d.findings.find((f) => f.id === 'cam-level')
  if (lvl && s.tilt !== null && Math.abs(s.tilt) >= 0.75) out.push({ area: '水平', layer: 'camera', observation: `約${Math.abs(s.tilt).toFixed(1)}°の小さな傾きがあります。中途半端な傾きはミスに見えやすいです。`, options: [
    { label: 'まっすぐにする', text: 'グリッド表示で撮り直すか、編集で回転補正する。', techniqueId: 'vrc-camera-basics' },
    { label: 'はっきり傾ける', text: '10°以上傾けたダッチアングルにして、動きや不安定さの表現にする。', techniqueId: 'camera-angle' },
  ] })
  if (s.clutter > 1.35) out.push({ area: '背景・周辺', layer: 'depth', observation: `画面の周辺部が中央より約${s.clutter.toFixed(1)}倍ごちゃついており、視線が分散しやすい状態です。`, options: [
    { label: '寄る・ぼかす', text: '主役に寄るか、背景をぼかして周辺の情報を減らす。', techniqueId: 'depth-of-field' },
    { label: '場所を変える', text: '空や壁など、シンプルな背景になる向きにカメラを向け直す。', techniqueId: 'negative-space' },
    { label: '編集で整える', text: '周辺を少し暗くする（ビネット）・邪魔な物をトリミングで外す。', techniqueId: 'finishing' },
  ] })
  if (!has('gaze-contrast') && !has('il-focal')) out.push({ area: '主役の目立ち方', layer: 'gaze', observation: '主役の周りの明暗差が画面全体と同じくらいで、主役が埋もれやすい状態です。', options: [
    { label: '光で', text: '主役だけに光が当たる位置に立つ（暗い背景の前・光源の近く）。', techniqueId: 'focal-contrast' },
    { label: '色で', text: '背景と対比する色の衣装・小物を主役の近くに入れる。', techniqueId: 'color-ratio' },
    { label: '編集で', text: '主役の周りを明るく、背景を少し暗くする。', techniqueId: 'basic-tone-adjust' },
  ] })
  const gaze = d.findings.find((f) => f.id === 'gaze-path')
  if (gaze?.result.includes('①は画面内の強い光源')) out.push({ area: '光源と主役', layer: 'gaze', observation: '画面内の強い光源（太陽・ライト）が、主役より先に目を引いている可能性があります。', options: [
    { label: '光源を隠す', text: '主役の頭や体の後ろに光源を隠し、輪郭を光らせる（逆光・リムライト）。', techniqueId: 'backlight' },
    { label: '光源を端へ', text: '光源を画面の端に寄せ、主役を三分割の位置に置いて目立つ順番を変える。', techniqueId: 'visual-hierarchy' },
    { label: '光源を主役に', text: '光そのものを主題にした写真として、主役を小さなシルエットにする。', techniqueId: 'silhouette' },
  ] })
  if (s.clipHigh > 0.03) out.push({ area: '白飛び', layer: 'light', observation: `明るい部分の約${Math.round(s.clipHigh * 100)}%が白く飛んでいます。`, options: [
    { label: '抑える', text: '光源から少し離れる・角度を変える・露出を下げて撮る。', techniqueId: 'exposure-triangle' },
    { label: '活かす', text: '白飛びを「光のまぶしさ」として使い、ハイキーやグローの表現にする。', techniqueId: 'value-structure' },
  ] })
  if (s.colorGroups > 3) out.push({ area: '色', layer: 'color', observation: `色が約${s.colorGroups}系統あり、まとまりが弱くなっています。`, options: [
    { label: '色を絞る', text: '衣装の色をワールドの色に寄せ、2〜3色にまとめる。', techniqueId: 'color-harmony' },
    { label: '主役だけ残す', text: '編集で背景の彩度を下げ、主役の色だけを残す。', techniqueId: 'color-ratio' },
    { label: 'にぎやかさを活かす', text: '多色の楽しさを狙うなら、主役を一番明るい場所に置いて埋もれないようにする。', techniqueId: 'focal-contrast' },
  ] })
  if (!has('depth-foreground') && !has('depth-bokeh') && !has('depth-atmos')) out.push({ area: '奥行き', layer: 'depth', observation: '前景・ボケ・霞みなど、奥行きを強める要素は見つかりませんでした。', options: [
    { label: '前景を入れる', text: '花・柵・カーテンなどを手前に入れて撮る。', techniqueId: 'fg-mg-bg' },
    { label: 'ボケを使う', text: 'フォーカス機能で背景をぼかし、主役と背景を分ける。', techniqueId: 'vrc-focus-dof' },
    { label: '平面を活かす', text: '奥行きを抑えたグラフィックな画面として、形と色で見せる。', techniqueId: 'shape-language' },
  ] })
  if (has('light-front') || !d.findings.some((f) => f.id === 'light-key')) out.push({ area: '光', layer: 'light', observation: '影が少なく、光の方向がはっきりしない画面です。明るく色はよく見えますが、立体感は弱めです。', options: [
    { label: '横から', text: '光源に対して体を横に向け、サイド光で立体感を出す。', techniqueId: 'light-direction' },
    { label: '後ろから', text: '光源を背にして、輪郭を光らせる（逆光・リムライト）。', techniqueId: 'backlight' },
    { label: 'そのまま', text: '色や衣装を見せたい写真なら、順光の明るさを活かす。', techniqueId: 'hard-soft-light' },
  ] })
  if (!has('il-silhouette')) out.push({ area: 'シルエット', layer: 'illust', observation: '主役と背景の明るさが近く、形（シルエット）が背景に溶け込みやすい状態です。', options: [
    { label: '背景で', text: '主役より明るい（または暗い）背景の前に立つ。', techniqueId: 'silhouette' },
    { label: 'ポーズで', text: '腕や脚を体から少し離し、形の外側に出す。', techniqueId: 'line-of-action' },
  ] })
  return out
}

// ---------------------------------------------------------------- Before / After
export interface CompareItem { key: string; label: string; score: number | null; before: string; after: string; hint: string; techniqueId: string }
const ids = (d: Decomposition, l: LayerId) => new Set(d.findings.filter((f) => f.layer === l).map((f) => f.id))
const jacc = (a: Set<string>, b: Set<string>) => { if (!a.size && !b.size) return 1; let i = 0; a.forEach((x) => b.has(x) && i++); return i / (a.size + b.size - i) }
const names = (s: Set<string>) => [...s].map((id) => featureById[id]?.name ?? id).join('・') || 'なし'
const pctS = (v: number) => Math.round(Math.max(0, Math.min(1, v)) * 100)

export function compareAnalyses(a: Decomposition, b: Decomposition): CompareItem[] {
  const out: CompareItem[] = []
  const dist = Math.hypot(a.focus.x - b.focus.x, a.focus.y - b.focus.y)
  const ca = ids(a, 'comp'), cb = ids(b, 'comp')
  out.push({ key: 'comp', label: '構図', score: pctS((1 - dist / 0.5) * 0.6 + jacc(ca, cb) * 0.4), before: `主役の位置（${pctS(a.focus.x)}%, ${pctS(a.focus.y)}%）／${names(ca)}`, after: `主役の位置（${pctS(b.focus.x)}%, ${pctS(b.focus.y)}%）／${names(cb)}`,
    hint: dist > 0.12 ? `主役の位置が画面の${Math.round(dist * 100)}%ずれています。${b.focus.x < a.focus.x - 0.05 ? 'もう少し右へ' : b.focus.x > a.focus.x + 0.05 ? 'もう少し左へ' : ''}${b.focus.y < a.focus.y - 0.05 ? '下へ' : b.focus.y > a.focus.y + 0.05 ? '上へ' : ''}寄せると近づきます。` : '主役の位置はよく似ています。', techniqueId: 'rule-of-thirds' })
  const ma = ids(a, 'camera'), mb = ids(b, 'camera')
  const ta = a.stats.tilt ?? 0, tb = b.stats.tilt ?? 0
  out.push({ key: 'camera', label: 'カメラ位置', score: pctS(jacc(ma, mb) * 0.7 + (1 - Math.min(1, Math.abs(ta - tb) / 15)) * 0.3), before: names(ma), after: names(mb),
    hint: [...ma].filter((x) => !mb.has(x)).map((x) => `「${featureById[x].name}」が見られません`).join('。') || 'カメラの高さ・傾き・距離感はよく似ています。', techniqueId: 'camera-angle' })
  const la = ids(a, 'light'), lb = ids(b, 'light')
  out.push({ key: 'light', label: '光源', score: pctS(jacc(la, lb) * 0.6 + (1 - Math.min(1, Math.abs(a.stats.meanLuma - b.stats.meanLuma) / 0.4)) * 0.4), before: `${names(la)}（明るさ ${pctS(a.stats.meanLuma)}）`, after: `${names(lb)}（明るさ ${pctS(b.stats.meanLuma)}）`,
    hint: [...la].filter((x) => !lb.has(x)).map((x) => `「${featureById[x].name}」を作るには：${featureById[x].howTo[0]}`).join('／') || (Math.abs(a.stats.meanLuma - b.stats.meanLuma) > 0.12 ? `全体の明るさを${b.stats.meanLuma > a.stats.meanLuma ? '下げる' : '上げる'}と近づきます。` : '光の当たり方はよく似ています。'), techniqueId: 'light-direction' })
  // 色：元画像の主要色それぞれについて、再現画像の最も近い色との距離（面積で重み付け）
  let cd = 0, cwt = 0
  a.palette.slice(0, 4).forEach((p) => { const near = Math.min(...b.palette.map((q) => Math.hypot(p.rgb[0] - q.rgb[0], p.rgb[1] - q.rgb[1], p.rgb[2] - q.rgb[2]))); cd += near * p.share; cwt += p.share })
  const colorSim = 1 - Math.min(1, cd / Math.max(1e-6, cwt) / 120)
  out.push({ key: 'color', label: '色彩', score: pctS(colorSim * 0.7 + (1 - Math.abs(a.stats.warm - b.stats.warm)) * 0.3), before: a.palette.slice(0, 3).map((p) => p.name).join('・'), after: b.palette.slice(0, 3).map((p) => p.name).join('・'),
    hint: colorSim < 0.7 ? `主要な色が違います。${a.stats.warm > b.stats.warm + 0.2 ? '暖色を増やす（夕方のワールド・暖色の衣装・編集で色温度を上げる）と近づきます。' : a.stats.cool > b.stats.cool + 0.2 ? '寒色を増やすと近づきます。' : 'ワールドや衣装の色を元の画像のパレットに寄せましょう。'}` : '色の組み合わせはよく似ています。', techniqueId: 'color-harmony' })
  const da = ids(a, 'depth'), db = ids(b, 'depth')
  out.push({ key: 'background', label: '背景', score: pctS(jacc(da, db) * 0.6 + (1 - Math.min(1, Math.abs(a.stats.clutter - b.stats.clutter))) * 0.4), before: `${names(da)}／周辺の細かさ ${a.stats.clutter.toFixed(1)}`, after: `${names(db)}／周辺の細かさ ${b.stats.clutter.toFixed(1)}`,
    hint: da.has('depth-bokeh') && !db.has('depth-bokeh') ? '元の画像は背景がぼけています。フォーカス機能やギミックで背景をぼかしましょう。' : b.stats.clutter > a.stats.clutter + 0.3 ? '背景が元の画像よりごちゃついています。シンプルな背景の向きを探しましょう。' : '背景の見え方はよく似ています。', techniqueId: 'fg-mg-bg' })
  out.push({ key: 'pose', label: 'ポーズ', score: null, before: '自動判定なし', after: '自動判定なし', hint: 'ポーズは自動では比較できません。2枚を並べて、体の線・顔の向き・手の形を目で比べ、「似ている／違う」のボタンで記録してください。', techniqueId: 'line-of-action' })
  const fa = ids(a, 'fx'), fb = ids(b, 'fx')
  out.push({ key: 'fx', label: '特殊技法', score: pctS(jacc(fa, fb)), before: names(fa), after: names(fb),
    hint: [...fa].filter((x) => !fb.has(x)).map((x) => `「${featureById[x].name}」：${featureById[x].methods.gimmick ?? featureById[x].methods.edit ?? featureById[x].howTo[0]}`).join('／') || '特殊技法の特徴はよく似ています。', techniqueId: 'finishing' })
  return out
}

// ---------------------------------------------------------------- クイズ
export interface StudioQuiz { q: string; choices: string[]; answer: number; explain: string; findingId: string }

export function buildQuiz(d: Decomposition, seed = 1, max = 5): StudioQuiz[] {
  let x = seed >>> 0 || 1
  const rnd = () => { x = (x * 1664525 + 1013904223) >>> 0; return x / 2 ** 32 }
  const shuffle = <T,>(a: T[]) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [b[i], b[j]] = [b[j], b[i]] } return b }
  const found = new Set(d.findings.map((f) => f.id))
  const cands = shuffle(keyFindings(d, 12))
  const used = new Set<LayerId>()
  const out: StudioQuiz[] = []
  const all = Object.values(featureById)
  for (const f of cands) {
    if (out.length >= max) break
    if (used.has(f.layer) && cands.length > max) continue
    const pool = all.filter((g) => g.layer === f.layer && !found.has(g.id) && !GENERIC.has(g.id))
    const extra = all.filter((g) => g.layer !== f.layer && !found.has(g.id) && !GENERIC.has(g.id))
    const wrong = shuffle(pool).slice(0, 3)
    while (wrong.length < 3) { const g = shuffle(extra)[0]; if (!wrong.includes(g)) wrong.push(g) }
    const choices = shuffle([featureById[f.id], ...wrong])
    out.push({
      q: `この画像の「${layerById[f.layer].name}」で見られる特徴はどれ？`,
      choices: choices.map((c) => c.name), answer: choices.findIndex((c) => c.id === f.id),
      explain: `${f.result}${f.certainty === 'estimate' ? '（分析では「推定」です）' : ''}`, findingId: f.id,
    })
    used.add(f.layer)
  }
  return out
}
