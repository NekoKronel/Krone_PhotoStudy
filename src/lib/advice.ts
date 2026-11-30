// 撮影アドバイス（Phase 5）。ルールベースで、すべての助言を技法ページに結びつける。
import type { Analysis } from './analyze'
import { hueDist, rgbToHsv } from './analyze'
import type { ShootPlan } from './store'

export interface Advice { level: 'good' | 'tip' | 'warn'; text: string; techniqueId?: string }

const hex = (h: string): [number, number, number] => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]
const tone = (rgb: [number, number, number]) => { const { h, s } = rgbToHsv(...rgb); return s < 0.2 ? 'neutral' : h < 70 || h >= 320 ? 'warm' : h >= 160 && h < 280 ? 'cool' : 'other' }

/** 雰囲気ごとの推奨（プランナーの選択肢の値と一致させる） */
const moodRules: Record<string, { comp?: string[]; angle?: string[]; light?: string[]; avoidLight?: string[]; avoidAngle?: string[]; key?: Analysis['key'][]; temp?: ('warm' | 'cool')[] }> = {
  'エモーショナル・切ない': { comp: ['ネガティブスペース', '三分割構図'], light: ['逆光', 'サイド光'], avoidLight: ['順光'], avoidAngle: ['ローアングル'], temp: ['warm', 'cool'] },
  '明るい・爽やか': { light: ['順光', '斜光（斜め前）'], avoidLight: ['トップライト'], key: ['ハイキー', '中間'] },
  '幻想的': { comp: ['ネガティブスペース', '三分割構図', 'フレーム内フレーム'], light: ['逆光', 'リムライト重視'], avoidLight: ['順光'] },
  'シネマティック': { comp: ['ネガティブスペース', '三分割構図', 'リーディングライン'], light: ['サイド光', '逆光', 'リムライト重視'], avoidLight: ['順光'], key: ['ローキー', '中間'] },
  'かっこいい・力強い': { comp: ['日の丸構図', '三分割構図', '対角線構図'], angle: ['ローアングル'], avoidAngle: ['ハイアングル', '俯瞰（真上近く）'], light: ['サイド光', 'リムライト重視', '逆光'] },
  '可愛い・ポップ': { angle: ['ハイアングル', 'アイレベル', '広角で近く'], avoidAngle: ['ローアングル'], light: ['順光', '斜光（斜め前）'], key: ['ハイキー', '中間'] },
  '静か・孤独': { comp: ['ネガティブスペース', 'シンメトリー'], avoidAngle: ['ローアングル'], temp: ['cool'] },
  'ミステリアス': { light: ['サイド光', '逆光'], avoidLight: ['順光'], key: ['ローキー'], temp: ['cool'] },
}
const techFor: Record<string, string> = { comp: 'rule-of-thirds', angle: 'camera-angle', light: 'light-direction' }
const lightTips: Record<string, Advice> = {
  '逆光': { level: 'tip', text: '逆光は顔が暗くなりやすい。白い床や壁の照り返しがある位置を探すか、シルエット表現に振り切るかを先に決めておきましょう。', techniqueId: 'backlight' },
  'サイド光': { level: 'tip', text: 'サイド光は顔の半分が影になります。影側を見せたいか（ドラマ）、少し起こしたいか（自然さ）を決めて立ち位置を調整しましょう。', techniqueId: 'key-fill-rim' },
  'リムライト重視': { level: 'tip', text: 'リムライトは暗い背景で最も効きます。背後に明るい光源がある、背景が暗い場所を選びましょう。', techniqueId: 'key-fill-rim' },
  'トップライト': { level: 'tip', text: '真上からの光は目の下に影ができやすい。顎を少し上げるか、屋根の下など光が柔らかい場所へ。', techniqueId: 'light-direction' },
}
const compTips: Record<string, Advice> = {
  'ネガティブスペース': { level: 'tip', text: '余白に他のプレイヤーやネームプレートが写り込まないよう、人の少ない方向・時間を選びましょう。', techniqueId: 'negative-space' },
  'シンメトリー': { level: 'tip', text: 'シンメトリーは少しのズレが目立ちます。カメラを中心線上に固定し、グリッドで水平・垂直を確認しましょう。', techniqueId: 'symmetry' },
  'リーディングライン': { level: 'tip', text: '線の始まりを画面の下の角に置き、線の到達点にアバターを立たせると誘導が確実になります。', techniqueId: 'leading-lines' },
  'フレーム内フレーム': { level: 'tip', text: '枠になる物の手前にカメラを置き、枠をボカすか暗くして主役との差をつけましょう。', techniqueId: 'frame-in-frame' },
}

/** 撮影前アドバイス：計画内の選択がテーマ・雰囲気と矛盾していないか */
export function planAdvice(p: ShootPlan): Advice[] {
  const out: Advice[] = []
  const f = p.fields
  if (!f.theme) out.push({ level: 'warn', text: 'テーマが未設定です。感情や物語を一言で決めると、すべての選択の基準になります。', techniqueId: 'project-workflow' })
  const r = moodRules[f.mood ?? '']
  if (!f.mood) out.push({ level: 'tip', text: '雰囲気を選ぶと、構図・光・アングルの組み合わせを点検できます。' })
  if (r) {
    const check = (key: 'comp' | 'angle' | 'light', val: string | undefined, label: string, good?: string[], avoid?: string[]) => {
      if (!val) return
      if (avoid?.includes(val)) out.push({ level: 'warn', text: `「${f.mood}」に「${val}」は逆の印象を与えやすい${label}です。${good?.length ? `「${good.join('」「')}」などを検討しましょう。` : ''}`, techniqueId: techFor[key] })
      else if (good?.includes(val)) out.push({ level: 'good', text: `${label}「${val}」は「${f.mood}」と相性が良い選択です。`, techniqueId: techFor[key] })
    }
    check('comp', f.composition, '構図', r.comp)
    check('angle', f.angle, 'アングル', r.angle, r.avoidAngle)
    check('light', f.lightDir, '光', r.light, r.avoidLight)
    if (r.temp) {
      const tMain = tone(hex(p.colors.main))
      if ((tMain === 'warm' || tMain === 'cool') && !r.temp.includes(tMain)) out.push({ level: 'warn', text: `メインカラーが${tMain === 'warm' ? '暖色' : '寒色'}です。「${f.mood}」なら${r.temp.map((t) => (t === 'warm' ? '暖色' : '寒色')).join('・')}寄りが合いやすいです。`, techniqueId: 'color-temperature-mood' })
    }
  }
  const tm = tone(hex(p.colors.main)), ta = tone(hex(p.colors.accent))
  if (tm !== 'neutral' && ta !== 'neutral') {
    const d = hueDist(rgbToHsv(...hex(p.colors.main)).h, rgbToHsv(...hex(p.colors.accent)).h)
    if (d < 40) out.push({ level: 'tip', text: 'アクセントカラーがメインカラーと近い色相です。主役を目立たせたいなら、色相を離すか彩度・明度の差をつけましょう。', techniqueId: 'color-ratio' })
  }
  if (f.lightDir && lightTips[f.lightDir]) out.push(lightTips[f.lightDir])
  if (f.composition && compTips[f.composition]) out.push(compTips[f.composition])
  if (!p.refImages.length && !p.sketch) out.push({ level: 'tip', text: '参考画像かラフスケッチがあると、撮影現場で迷いにくくなります。', techniqueId: 'moodboard' })
  if (!p.techniques.length) out.push({ level: 'tip', text: '「使用したい技法」を2〜4個選ぶと、撮影時のチェックポイントになります。' })
  return out
}

/** 撮影後アドバイス：画像分析の結果（と計画）から */
export function photoAdvice(a: Analysis, p?: ShootPlan): Advice[] {
  const out: Advice[] = []
  if (a.tilt !== null && Math.abs(a.tilt) >= 0.75 && Math.abs(a.tilt) <= 6) out.push({ level: 'warn', text: `水平・垂直の線が約${Math.abs(a.tilt).toFixed(1)}°${a.tilt > 0 ? '右下がり' : '右上がり'}に傾いています。意図的でなければ、編集で回転補正しましょう。`, techniqueId: 'diagonal' })
  if (a.clipHigh > 0.03) out.push({ level: 'warn', text: `画面の${(a.clipHigh * 100).toFixed(1)}%が白飛びしている可能性があります。光源の向きを変えるか、編集でハイライトを下げましょう（完全に白飛びした部分は戻せません）。`, techniqueId: 'basic-tone-adjust' })
  if (a.clipLow > 0.2 && a.key !== 'ローキー') out.push({ level: 'tip', text: `暗部の${(a.clipLow * 100).toFixed(0)}%が真っ黒です。シャドウを少し持ち上げると暗部の情報が戻ります。`, techniqueId: 'basic-tone-adjust' })
  if (a.colorGroups >= 5) out.push({ level: 'warn', text: `色が約${a.colorGroups}系統あり、散らかった印象になりやすい状態です。主役と関係ない色の彩度を下げるか、画角を狭めて色数を減らしましょう。`, techniqueId: 'color-ratio' })
  else if (a.colorGroups <= 3) out.push({ level: 'good', text: `色が約${a.colorGroups}系統（${a.harmony}）にまとまっています。`, techniqueId: 'color-harmony' })
  if (a.accent) out.push({ level: 'good', text: 'ドミナントカラーと対比するアクセントカラーがあります。主役の近くにあるか確認しましょう。', techniqueId: 'color-ratio' })
  if (a.focusZone === '端寄り') out.push({ level: 'warn', text: '画面で最も目を引く場所が端にあります。主役でなければ、その要素を外すか暗くしましょう。', techniqueId: 'visual-weight' })
  else if (a.focusZone !== 'その他') out.push({ level: 'good', text: `最も目を引く場所が${a.focusZone}にあります。そこが主役（顔）になっているか確認しましょう。`, techniqueId: a.focusZone === '中央付近' ? 'center-composition' : 'rule-of-thirds' })
  if (a.borderClutter > 1.35) out.push({ level: 'warn', text: '画面の周辺部が中央より細かく、視線が外へ逃げやすい状態です。四隅の不要物を外すか、ビネットで落ち着かせましょう。', techniqueId: 'finishing' })
  if (a.focalContrast < 0.9) out.push({ level: 'tip', text: '目を引く場所の明暗差が弱めです。主役の背後を暗く（または明るく）すると主役が浮き上がります。', techniqueId: 'focal-contrast' })
  if (p) {
    const mood = p.fields.mood ?? ''
    const r = moodRules[mood]
    if (r?.key && !r.key.includes(a.key)) out.push({ level: 'tip', text: `写真全体の明るさは「${a.key}」です。「${mood}」なら${r.key.join('・')}寄りが合いやすいので、露出やトーンカーブで調整を検討しましょう。`, techniqueId: 'value-structure' })
    if (r?.temp) {
      const t = a.warmRatio > 0.6 ? 'warm' : a.coolRatio > 0.6 ? 'cool' : null
      if (t && !r.temp.includes(t)) out.push({ level: 'tip', text: `写真の色は${t === 'warm' ? '暖色' : '寒色'}寄りです。「${mood}」に合わせるなら色温度の調整を検討しましょう。`, techniqueId: 'color-temperature-mood' })
    }
    const pct = paletteMatch(a, p)
    out.push({ level: pct >= 60 ? 'good' : 'tip', text: `計画した配色との一致度：約${pct}%。${pct >= 60 ? '計画に近い色で撮れています。' : 'グレーディングで計画の色へ寄せられます。'}`, techniqueId: 'color-grading' })
  }
  return out
}

/** 計画の3色が、写真の主要色にどれだけ近いか（0..100） */
export function paletteMatch(a: Analysis, p: ShootPlan) {
  const cols = [p.colors.main, p.colors.sub, p.colors.accent].map(hex)
  const w = [0.6, 0.3, 0.1]
  let score = 0
  cols.forEach((c, i) => {
    const d = Math.min(...a.clusters.map((k) => Math.hypot(k.rgb[0] - c[0], k.rgb[1] - c[1], k.rgb[2] - c[2])))
    score += w[i] * Math.max(0, 1 - d / 160)
  })
  return Math.round(score * 100)
}
