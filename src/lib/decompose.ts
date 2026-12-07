// Photo Analysis Studio の画像分解（追加仕様 3・7）。
// すべてブラウザ内の canvas で計算し、画像を外部へ送らない。AIによる理解ではなく、
// 明暗・色・エッジ・直線・シャープネスの統計から「画像上の特徴」を推定する。
// 結果は「高い確度（画像上で明確に確認できる）／推定（可能性がある）／判断困難」に分け、
// 撮影者の意図や使用機材は断定しない。座標はすべて 0..1 の正規化座標（元画像のサイズに依存しない）。
import { analyzePixels, GH, GW, hueDist, rgbToHsv, type Analysis } from './analyze'
import { estimateSubject } from './subject'
import type { Certainty, LayerId } from '../data/studio-types'

export type Shape =
  | { t: 'line'; x1: number; y1: number; x2: number; y2: number; dash?: boolean; label?: string }
  | { t: 'arrow'; x1: number; y1: number; x2: number; y2: number; label?: string }
  | { t: 'circle'; x: number; y: number; r: number; label?: string }
  | { t: 'rect'; x: number; y: number; w: number; h: number; label?: string }
  | { t: 'poly'; pts: [number, number][]; closed?: boolean; label?: string }
  | { t: 'point'; x: number; y: number; label?: string }
  | { t: 'grid'; kind: 'thirds' | 'golden' | 'center' | 'diagonal' | 'spiral'; flip?: number }
  /** セル単位の領域。mask は GW×GH の '0'/'1' 文字列 */
  | { t: 'cells'; mask: string; label?: string }
  | { t: 'swatch'; x: number; y: number; rgb: [number, number, number]; label?: string }

export interface Finding {
  /** 分析項目 ID（data/analysis-features.ts） */
  id: string
  layer: LayerId
  certainty: Certainty
  /** 分析結果（画像に即した文章） */
  result: string
  /** 判断の根拠（専門モードで表示） */
  evidence: string
  shapes: Shape[]
  /** 強さ 0..1（並び順・照合の重み） */
  score: number
}

export interface PaletteColor { role: 'main' | 'sub' | 'accent' | 'other'; rgb: [number, number, number]; share: number; h: number; s: number; v: number; name: string }

export interface Decomposition {
  v: 1
  w: number
  h: number
  findings: Finding[]
  /** 画像だけでは判断できなかった項目（動的な理由つき） */
  unknown: { id: string; why: string }[]
  palette: PaletteColor[]
  /** 前景0・中景1・背景2（GW×GH の文字列） */
  depth: string
  /** 視線が集まりやすい度合い（GW×GH、0..1 を 2桁に丸めたもの） */
  saliency: number[]
  subject: { x: number; y: number; w: number; h: number }
  focus: { x: number; y: number }
  stats: {
    meanLuma: number; contrast: number; clipHigh: number; clipLow: number; tilt: number | null; key: Analysis['key']
    warm: number; cool: number; sat: number; tone: [number, number, number]; harmony: Analysis['harmony']; colorGroups: number
    blurRatio: number | null; vp: { x: number; y: number } | null; aspect: number; clutter: number
  }
}

// ---------------------------------------------------------------- 小道具
const r2 = (v: number) => Math.round(v * 100) / 100
const r3 = (v: number) => Math.round(v * 1000) / 1000
const pct = (v: number) => `${Math.round(v * 100)}%`
const clamp01 = (v: number) => Math.max(0, Math.min(1, v))
const median = (a: number[]) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)] }

/** HSV から日本語の色名（おおまかな目安） */
export function colorName(h: number, s: number, v: number): string {
  if (v < 0.16) return '黒'
  if (s < 0.12) return v > 0.85 ? '白' : v > 0.55 ? '明るい灰色' : '灰色'
  const light = v > 0.8 && s < 0.45, dark = v < 0.45
  let n: string
  if (h < 15 || h >= 345) n = '赤'
  else if (h < 40) n = dark ? '茶' : '橙'
  else if (h < 65) n = dark ? 'オリーブ' : '黄'
  else if (h < 90) n = '黄緑'
  else if (h < 150) n = '緑'
  else if (h < 185) n = '青緑'
  else if (h < 210) n = '水色'
  else if (h < 250) n = '青'
  else if (h < 290) n = '紫'
  else n = '赤紫'
  if (light) return n === '赤' || n === '赤紫' ? 'ピンク' : `淡い${n}`
  if (dark && n !== '茶' && n !== 'オリーブ') return `暗い${n}`
  return n
}

/** 方向ベクトル（画像座標、y は下向き）を「左上」などの言葉にする */
function dirWord(dx: number, dy: number) {
  const a = (Math.atan2(dy, dx) * 180) / Math.PI // 0=右, 90=下
  const words = ['右', '右下', '下', '左下', '左', '左上', '上', '右上']
  return words[Math.round(((a + 360) % 360) / 45) % 8]
}

interface Line { x1: number; y1: number; x2: number; y2: number; len: number; ang: number; a: number; b: number; c: number }

/** 直線検出（勾配方向を使うハフ変換＋支持区間の抽出）。ang は線の向き 0..180°（0=水平） */
function houghLines(w: number, h: number, mag: Float32Array, gxA: Float32Array, gyA: Float32Array, thr: number): Line[] {
  const NT = 90, diag = Math.ceil(Math.hypot(w, h)), NR = diag * 2 + 1
  const acc = new Float32Array(NT * NR)
  const cosT = new Float32Array(NT), sinT = new Float32Array(NT)
  for (let i = 0; i < NT; i++) { const t = (i / NT) * Math.PI; cosT[i] = Math.cos(t); sinT[i] = Math.sin(t) }
  const pts: number[] = []
  for (let y = 2; y < h - 2; y++) for (let x = 2; x < w - 2; x++) {
    const i = y * w + x
    if (mag[i] < thr) continue
    pts.push(i)
    let phi = Math.atan2(gyA[i], gxA[i]); if (phi < 0) phi += Math.PI
    const ti = Math.round((phi / Math.PI) * NT)
    for (let k = -3; k <= 3; k++) {
      const t = (ti + k + NT) % NT
      const rho = Math.round(x * cosT[t] + y * sinT[t]) + diag
      acc[t * NR + rho] += 1
    }
  }
  const minVotes = Math.max(18, Math.min(w, h) * 0.16)
  const peaks: { t: number; r: number; v: number }[] = []
  for (let t = 0; t < NT; t++) for (let r = 0; r < NR; r++) {
    const v = acc[t * NR + r]
    if (v < minVotes) continue
    let isMax = true
    for (let dt = -2; dt <= 2 && isMax; dt++) for (let dr = -5; dr <= 5; dr++) {
      if (!dt && !dr) continue
      const tt = (t + dt + NT) % NT, rr = r + dr
      if (rr < 0 || rr >= NR) continue
      if (acc[tt * NR + rr] > v) { isMax = false; break }
    }
    if (isMax) peaks.push({ t, r, v })
  }
  peaks.sort((a, b) => b.v - a.v)
  const lines: Line[] = []
  for (const p of peaks.slice(0, 24)) {
    const ct = cosT[p.t], st = sinT[p.t], rho = p.r - diag
    // 線上の支持点を線方向に投影し、最長の連続区間を取る
    const proj: number[] = []
    for (const i of pts) {
      const x = i % w, y = (i - x) / w
      if (Math.abs(x * ct + y * st - rho) > 1.5) continue
      proj.push(-x * st + y * ct)
    }
    if (proj.length < minVotes * 0.8) continue
    proj.sort((a, b) => a - b)
    let bestS = proj[0], bestE = proj[0], s = proj[0]
    for (let k = 1; k < proj.length; k++) {
      if (proj[k] - proj[k - 1] > 8) s = proj[k]
      if (proj[k] - s > bestE - bestS) { bestS = s; bestE = proj[k] }
    }
    const len = bestE - bestS
    if (len < Math.min(w, h) * 0.2) continue
    const px = rho * ct, py = rho * st
    const l: Line = { x1: px - bestS * st, y1: py + bestS * ct, x2: px - bestE * st, y2: py + bestE * ct, len, ang: 0, a: ct, b: st, c: -rho }
    l.ang = ((Math.atan2(l.y2 - l.y1, l.x2 - l.x1) * 180) / Math.PI + 180) % 180
    if (lines.some((o) => Math.abs(o.ang - l.ang) < 4 && Math.abs(o.c - l.c) < 6)) continue
    lines.push(l)
    if (lines.length >= 14) break
  }
  return lines
}

const isHoriz = (a: number) => a < 10 || a > 170
const isVert = (a: number) => a > 80 && a < 100
const isOblique = (a: number) => (a > 12 && a < 78) || (a > 102 && a < 168)
function intersect(p: Line, q: Line): [number, number] | null {
  const d = p.a * q.b - q.a * p.b
  if (Math.abs(d) < 1e-6) return null
  return [(p.b * q.c - q.b * p.c) / d, (q.a * p.c - p.a * q.c) / d]
}
const distToLine = (l: Line, x: number, y: number) => Math.abs(l.a * x + l.b * y + l.c)

/** 積分画像による箱型ぼかし（半径 r） */
function boxBlur(src: Float32Array, w: number, h: number, r: number) {
  const I = new Float64Array((w + 1) * (h + 1))
  for (let y = 0; y < h; y++) { let row = 0; for (let x = 0; x < w; x++) { row += src[y * w + x]; I[(y + 1) * (w + 1) + x + 1] = I[y * (w + 1) + x + 1] + row } }
  const out = new Float32Array(w * h)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const x0 = Math.max(0, x - r), x1 = Math.min(w, x + r + 1), y0 = Math.max(0, y - r), y1 = Math.min(h, y + r + 1)
    out[y * w + x] = (I[y1 * (w + 1) + x1] - I[y0 * (w + 1) + x1] - I[y1 * (w + 1) + x0] + I[y0 * (w + 1) + x0]) / ((x1 - x0) * (y1 - y0))
  }
  return out
}

/** 相関係数 */
function corr(a: number[], b: number[]) {
  const n = a.length; if (n < 4) return 0
  const ma = a.reduce((s, v) => s + v, 0) / n, mb = b.reduce((s, v) => s + v, 0) / n
  let sab = 0, saa = 0, sbb = 0
  for (let i = 0; i < n; i++) { const da = a[i] - ma, db = b[i] - mb; sab += da * db; saa += da * da; sbb += db * db }
  return saa > 1e-9 && sbb > 1e-9 ? sab / Math.sqrt(saa * sbb) : 0
}

// ---------------------------------------------------------------- 本体
/** 調整用の内部値（テストスクリプトで表示する） */
export const debugInfo: Record<string, number> = {}
export type ImageKind = 'photo' | 'illust'
/**
 * 画像を分解する。kind が 'illust'（イラスト）のときは、
 * ・レンズ・カメラ由来の所見（広角・望遠・ボケ・周辺減光・フレアなど）を「そう見える描き方」として読み替え、確度を「推定」までにする
 * ・手描きの線の曲がりと区別できないため、線の曲がりからの魚眼の判定をしない（円形の画面だけ判定する）
 * ・主線（輪郭線）と塗り方（アニメ塗り／グラデーションの多い塗り）を判定する
 * ・撮影機材・ワールド・照明設定など、イラストには当てはまらない「判断困難」の項目を出さない
 */
export function decompose(data: ImageData, layers?: LayerId[], kind: ImageKind = 'photo'): Decomposition {
  const want = (l: LayerId) => !layers || layers.includes(l)
  const illust = kind === 'illust'
  const base = analyzePixels(data)
  const { width: w, height: h, data: d } = data
  const N = w * h
  const aspect = w / h
  const Y = new Float32Array(N), S = new Float32Array(N), Hh = new Float32Array(N)
  for (let i = 0; i < N; i++) {
    const r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2]
    Y[i] = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255
    const hsv = rgbToHsv(r, g, b); S[i] = hsv.s; Hh[i] = hsv.h
  }
  // 勾配。シャープさは「さらにぼかしたとき勾配がどれだけ減るか」で測る（すでにぼけた部分はほとんど減らない）
  const gxA = new Float32Array(N), gyA = new Float32Array(N), mag = new Float32Array(N), lap = new Float32Array(N)
  const Yb = boxBlur(Y, w, h, 2)
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x
    const gx = Y[i - w + 1] + 2 * Y[i + 1] + Y[i + w + 1] - Y[i - w - 1] - 2 * Y[i - 1] - Y[i + w - 1]
    const gy = Y[i + w - 1] + 2 * Y[i + w] + Y[i + w + 1] - Y[i - w - 1] - 2 * Y[i - w] - Y[i - w + 1]
    gxA[i] = gx; gyA[i] = gy; mag[i] = Math.hypot(gx, gy)
    const bx = Yb[i - w + 1] + 2 * Yb[i + 1] + Yb[i + w + 1] - Yb[i - w - 1] - 2 * Yb[i - 1] - Yb[i + w - 1]
    const by = Yb[i + w - 1] + 2 * Yb[i + w] + Yb[i + w + 1] - Yb[i - w - 1] - 2 * Yb[i - w] - Yb[i - w + 1]
    lap[i] = Math.max(0, mag[i] - Math.hypot(bx, by)) // 追加のぼかしで失われる勾配
  }
  // セル統計
  const cell = (x: number, y: number) => Math.min(GH - 1, Math.floor((y / h) * GH)) * GW + Math.min(GW - 1, Math.floor((x / w) * GW))
  const C = GW * GH
  const cL = new Float64Array(C), cL2 = new Float64Array(C), cS = new Float64Array(C), cG = new Float64Array(C), cLap = new Float64Array(C), cGt = new Float64Array(C), cN = new Float64Array(C)
  const cTx = new Float64Array(C), cClip = new Float64Array(C)
  const cJxx = new Float64Array(C), cJyy = new Float64Array(C), cJxy = new Float64Array(C)
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x, c = cell(x, y)
    cL[c] += Y[i]; cL2[c] += Y[i] * Y[i]; cS[c] += S[i]; cG[c] += mag[i]; cN[c]++
    if (Y[i] >= 0.93) cClip[c]++
    if (mag[i] > 0.06) { cLap[c] += lap[i]; cGt[c] += mag[i]; cTx[c]++ }
    cJxx[c] += gxA[i] * gxA[i]; cJyy[c] += gyA[i] * gyA[i]; cJxy[c] += gxA[i] * gyA[i]
  }
  const cellL = Array.from(cL, (v, i) => v / Math.max(1, cN[i]))
  const cellStd = Array.from(cL2, (v, i) => Math.sqrt(Math.max(0, v / Math.max(1, cN[i]) - cellL[i] ** 2)))
  const cellS = Array.from(cS, (v, i) => v / Math.max(1, cN[i]))
  const cellG = Array.from(cG, (v, i) => v / Math.max(1, cN[i]))
  /** シャープさ 0..1（ぼけるほど小さい）。輪郭や模様がほとんどないセルは null */
  // 細かい輪郭はないが、なだらかな明暗の変化はあるセルは「大きくぼけている」とみなす（平らな壁などは null）
  const cellSharp = Array.from(cLap, (v, i) => (cTx[i] > cN[i] * 0.03 && cN[i] ? v / cGt[i] : cellStd[i] > 0.015 ? 0.05 : null))
  const meanG = cellG.reduce((a, b) => a + b, 0) / C
  const cx = (i: number) => ((i % GW) + 0.5) / GW, cy = (i: number) => (Math.floor(i / GW) + 0.5) / GH

  // 主題の領域：視線が集まりやすいセルのうち、ピークとつながる範囲。
  // 太陽・ライトなど白飛びした光源は最も目を引きやすいが「主役」ではないことが多いので、主役の推定では割り引く
  // 光源の芯（白飛びを含むセル）と、その周り2セル以内の明るいにじみを「光源の領域」とする
  const core = Array.from({ length: C }, (_, i) => cClip[i] > cN[i] * 0.08 && cellL[i] > 0.6)
  const lightArea = Array.from({ length: C }, (_, i) => core[i] || (cellL[i] > Math.max(0.5, base.meanLuma + 0.1) && core.some((c, j) => c && Math.hypot((j % GW) - (i % GW), Math.floor(j / GW) - Math.floor(i / GW)) <= 2.3)))
  const isLightCell = (i: number) => lightArea[i]
  // 主役と注目点の推定（色の差・背景らしさ・ピント・光源の割り引き。subject.ts）
  const est = estimateSubject({ w, h, rgba: d, Y, mag, lap })
  for (const [k, v] of Object.entries(est.debug)) debugInfo[`subj.${k}`] = v
  debugInfo['subj.skinH'] = est.skinBox ? est.skinBox.h : -1; debugInfo['subj.skinW'] = est.skinBox ? est.skinBox.w : -1; debugInfo['subj.fgFrac'] = est.fgFrac
  const sal = est.sal
  const attention = est.attention
  const pk = sal.indexOf(Math.max(...sal))
  const lightIsTop = est.lightIsTop
  const inSubj = est.mask
  const bx0 = Math.max(0, Math.floor(est.subject.x * GW + 0.01)), by0 = Math.max(0, Math.floor(est.subject.y * GH + 0.01))
  const bx1 = Math.min(GW - 1, Math.ceil((est.subject.x + est.subject.w) * GW - 0.01) - 1), by1 = Math.min(GH - 1, Math.ceil((est.subject.y + est.subject.h) * GH - 0.01) - 1)
  const subject = est.subject
  const inBox = (i: number) => { const x = i % GW, y = Math.floor(i / GW); return x >= bx0 && x <= bx1 && y >= by0 && y <= by1 }
  const nearBox = (i: number, m: number) => { const x = i % GW, y = Math.floor(i / GW); return !inBox(i) && x >= bx0 - m && x <= bx1 + m && y >= by0 - m && y <= by1 + m }
  const subjArea = subject.w * subject.h
  const focus = { ...est.focus, strength: 1 }
  // 注目点のまわりの明暗差（画面全体の明暗差に対する比）。analyze.ts と同じ式で、新しい注目点について求め直す
  const focalContrast = (() => {
    let gs = 0, gs2 = 0; for (let i = 0; i < N; i++) { gs += Y[i]; gs2 += Y[i] * Y[i] }
    const std = Math.sqrt(Math.max(0, gs2 / N - (gs / N) ** 2))
    const fxp = Math.round(focus.x * w), fyp = Math.round(focus.y * h), rad = Math.round(Math.min(w, h) * 0.12)
    let ls = 0, ls2 = 0, ln = 0
    for (let y = Math.max(0, fyp - rad); y < Math.min(h, fyp + rad); y++) for (let x = Math.max(0, fxp - rad); x < Math.min(w, fxp + rad); x++) { const v = Y[y * w + x]; ls += v; ls2 += v * v; ln++ }
    const lstd = ln ? Math.sqrt(Math.max(0, ls2 / ln - (ls / ln) ** 2)) : 0
    return std ? lstd / std : 0
  })()
  /** 主役の範囲を上下左右に 30% 広げた枠の中か（画素）。顔のアップなど主役が大きいときの髪や輪郭の線を、背景の線と区別するため */
  const nearSubject = (x: number, y: number) => { const mx = subject.w * 0.3, my = subject.h * 0.3, u = x / w, v = y / h; return u >= subject.x - mx && u <= subject.x + subject.w + mx && v >= subject.y - my && v <= subject.y + subject.h + my }
  // 距離感（寄り・引き）の目安。カメラの分析と、顔のアップでの魚眼の判定に使う
  const sb = est.skinBox
  const faceH = sb ? Math.min(sb.h * h, sb.w * w * 1.3) / h : null
  const shot = faceH !== null ? (faceH >= 0.28 ? 'close' : faceH < 0.05 && subject.h < 0.5 ? 'long' : 'medium') : subjArea > 0.32 ? 'close' : subjArea < 0.07 ? 'long' : 'medium'
  const distWhy = faceH !== null ? `主役の中の肌に近い色のまとまり（顔の可能性）の高さ：画面の約${pct(faceH)}／主役と推定した領域：画面の${pct(subjArea)}（人物や顔を認識しているわけではありません）` : `主役と推定した領域：画面の${pct(subjArea)}（人物を認識しているわけではありません）`

  // 直線は主役の領域の外のものだけを使う（アバターの髪・手足の輪郭を、建物や床の線と取り違えないため）。
  // ただし、寄りの写真でなければ、画面の対角線の3割より長い線は人物の輪郭とは考えにくいので残す
  const diagLen = Math.hypot(w, h)
  const lines = houghLines(w, h, mag, gxA, gyA, 0.35).filter((l) => (shot !== 'close' && l.len > diagLen * 0.3) || [0.25, 0.5, 0.75].filter((t) => est.inRegion(l.x1 + (l.x2 - l.x1) * t, l.y1 + (l.y2 - l.y1) * t)).length < 2)
  const nx = (x: number) => r3(x / w), ny = (y: number) => r3(y / h)
  const lineShape = (l: Line, dash = false): Shape => ({ t: 'line', x1: nx(l.x1), y1: ny(l.y1), x2: nx(l.x2), y2: ny(l.y2), dash })

  const F: Finding[] = []
  const unknown: Decomposition['unknown'] = []
  const add = (f: Finding) => F.push({ ...f, score: r2(clamp01(f.score)) })
  const focusShape: Shape = { t: 'circle', x: r3(focus.x), y: r3(focus.y), r: 0.06, label: '主役' }
  const subjRect: Shape = { t: 'rect', x: r3(subject.x), y: r3(subject.y), w: r3(subject.w), h: r3(subject.h), label: '主役の領域（推定）' }

  // 消失点（斜めの直線の交点が集まる場所）
  let vp: { x: number; y: number; lines: Line[] } | null = null
  {
    const obl = lines.filter((l) => isOblique(l.ang))
    const votes = new Map<number, { x: number; y: number; wt: number; set: Set<number> }>()
    for (let i = 0; i < obl.length; i++) for (let j = i + 1; j < obl.length; j++) {
      if (Math.abs(obl[i].ang - obl[j].ang) < 10) continue
      const p = intersect(obl[i], obl[j]); if (!p) continue
      const ux = p[0] / w, uy = p[1] / h
      if (ux < -1 || ux > 2 || uy < -1 || uy > 2) continue
      const key = Math.floor((ux + 1) * 10) * 100 + Math.floor((uy + 1) * 10)
      const wt = obl[i].len * obl[j].len
      const v = votes.get(key) ?? { x: 0, y: 0, wt: 0, set: new Set<number>() }
      v.x += ux * wt; v.y += uy * wt; v.wt += wt; v.set.add(i); v.set.add(j); votes.set(key, v)
    }
    let best: { x: number; y: number; wt: number; set: Set<number> } | null = null
    votes.forEach((v) => { if (v.set.size >= 3 && (!best || v.set.size > best.set.size || (v.set.size === best.set.size && v.wt > best.wt))) best = v })
    if (best) { const b = best as { x: number; y: number; wt: number; set: Set<number> }; vp = { x: b.x / b.wt, y: b.y / b.wt, lines: [...b.set].map((k) => obl[k]) } }
    // 3本そろわなくても、長い2本の線が画面内の1点に向かって集まって終わっている（V字）なら消失点とみなす。
    // 人物などに隠れて、部屋の四隅の線が2本しか見えないことが多いため。途中で交差しているだけの線（X字）は除く
    if (!vp) {
      const long = obl.filter((l) => l.len > Math.hypot(w, h) * 0.25).sort((a, b) => b.len - a.len)
      outer: for (let i = 0; i < long.length; i++) for (let j = i + 1; j < long.length; j++) {
        const a = long[i], b = long[j]
        if (Math.abs(a.ang - b.ang) < 40 || Math.abs(a.ang - b.ang) > 140) continue
        const p = intersect(a, b); if (!p) continue
        const ux = p[0] / w, uy = p[1] / h
        if (ux < 0.1 || ux > 0.9 || uy < 0.1 || uy > 0.9) continue
        const endNear = (l: Line) => Math.min(Math.hypot(l.x1 - p[0], l.y1 - p[1]), Math.hypot(l.x2 - p[0], l.y2 - p[1])) < Math.hypot(w, h) * 0.1
        if (endNear(a) && endNear(b)) { vp = { x: ux, y: uy, lines: [a, b] }; break outer }
      }
    }
  }

  // ======================================================== A. 構図
  if (want('comp')) {
    const anchors: [number, number][] = [[1 / 3, 1 / 3], [2 / 3, 1 / 3], [1 / 3, 2 / 3], [2 / 3, 2 / 3]]
    const near = anchors.map(([ax, ay]) => ({ ax, ay, d: Math.hypot(focus.x - ax, focus.y - ay) })).sort((a, b) => a.d - b.d)[0]
    const dLine = Math.min(Math.abs(focus.x - 1 / 3), Math.abs(focus.x - 2 / 3))
    const dCenter = Math.hypot(focus.x - 0.5, focus.y - 0.5)
    const phi = 0.382
    const gold = [[phi, phi], [1 - phi, phi], [phi, 1 - phi], [1 - phi, 1 - phi]].map(([ax, ay]) => ({ ax, ay, d: Math.hypot(focus.x - ax, focus.y - ay) })).sort((a, b) => a.d - b.d)[0]
    if (near.d < 0.12) add({ id: 'comp-thirds', layer: 'comp', certainty: near.d < 0.06 ? 'high' : 'estimate', score: 1 - near.d / 0.12,
      result: `目を引く場所が三分割の交点（${near.ax < 0.5 ? '左' : '右'}${near.ay < 0.5 ? '上' : '下'}）付近にあり、三分割法に近い配置が見られます。撮影者が意図して使ったかどうかは画像からは判断できません。`,
      evidence: `視線が集まりやすい位置（${pct(focus.x)}, ${pct(focus.y)}）と最寄りの交点の距離：画面の${pct(near.d)}`,
      shapes: [{ t: 'grid', kind: 'thirds' }, focusShape, { t: 'point', x: r3(near.ax), y: r3(near.ay), label: '交点' }] })
    else if (dLine < 0.05 && dCenter > 0.1) add({ id: 'comp-thirds', layer: 'comp', certainty: 'estimate', score: 0.5,
      result: `目を引く場所が三分割の縦線（${focus.x < 0.5 ? '左' : '右'}）の近くにあり、三分割法に近い配置が見られます。`,
      evidence: `縦の三分割線との距離：画面幅の${pct(dLine)}`, shapes: [{ t: 'grid', kind: 'thirds' }, focusShape] })
    if (gold.d < 0.05 && gold.d < near.d - 0.02) add({ id: 'comp-golden', layer: 'comp', certainty: 'estimate', score: 1 - gold.d / 0.05,
      result: '目を引く場所が黄金比の分割線の交点付近にあります。三分割よりやや中央寄りの、黄金比に近い配置です。',
      evidence: `黄金比の交点との距離：${pct(gold.d)}（三分割の交点は${pct(near.d)}）`, shapes: [{ t: 'grid', kind: 'golden' }, { t: 'grid', kind: 'spiral', flip: (gold.ax > 0.5 ? 1 : 0) + (gold.ay > 0.5 ? 2 : 0) }, focusShape] })
    // 全身・半身の人物では顔が画面の上の方に来るため、注目点だけでなく「主役と注目点が左右の中央にある」場合も中央構図とみなす
    const subjCx = subject.x + subject.w / 2
    const centeredBody = Math.abs(subjCx - 0.5) < 0.06 && Math.abs(focus.x - 0.5) < 0.06 && focus.y > 0.08 && focus.y < 0.92 && subject.w < 0.6
    if (dCenter < 0.1) add({ id: 'comp-center', layer: 'comp', certainty: dCenter < 0.06 ? 'high' : 'estimate', score: 1 - dCenter / 0.1,
      result: '目を引く場所が画面の中央付近にあり、中央構図（日の丸構図）に近い配置です。',
      evidence: `中央からの距離：${pct(dCenter)}`, shapes: [{ t: 'grid', kind: 'center' }, focusShape] })
    else if (centeredBody) add({ id: 'comp-center', layer: 'comp', certainty: 'estimate', score: 1 - Math.abs(subjCx - 0.5) / 0.06,
      result: '主役が画面の左右の中央に置かれており、中央構図（日の丸構図）に近い配置です。',
      evidence: `主役と推定した範囲の中心の横位置：${pct(subjCx)}、目を引く場所の横位置：${pct(focus.x)}`, shapes: [{ t: 'grid', kind: 'center' }, subjRect, focusShape] })

    // 対角線：長い斜めの直線、または主要な要素が対角線上に並ぶ
    const diag = lines.filter((l) => (l.ang > 25 && l.ang < 65) || (l.ang > 115 && l.ang < 155)).filter((l) => l.len > Math.min(w, h) * 0.35)
    if (diag.length) {
      const L = diag.sort((a, b) => b.len - a.len)[0]
      add({ id: 'comp-diagonal', layer: 'comp', certainty: L.len > Math.hypot(w, h) * 0.45 ? 'high' : 'estimate', score: Math.min(1, L.len / Math.hypot(w, h) / 0.5),
        result: `画面を斜めに横切る長い線（約${Math.round(L.ang > 90 ? 180 - L.ang : L.ang)}°）があり、対角線構図に近い要素が見られます。斜めの線は画面に動きや奥行きを与えます。`,
        evidence: `検出した斜めの直線 ${diag.length}本、最長は対角線長の${pct(L.len / Math.hypot(w, h))}`, shapes: [{ t: 'grid', kind: 'diagonal' }, ...diag.slice(0, 3).map((l) => lineShape(l))] })
    }

    // 視線が集まりやすいピーク（構図・視線誘導の両方で使う）
    const peaks: { i: number; v: number }[] = []
    const order = sal.map((v, i) => ({ v, i })).sort((a, b) => b.v - a.v)
    for (const p of order) {
      if (p.v < 0.35 || peaks.length >= 4) break
      if (peaks.some((q) => Math.hypot((q.i % GW) - (p.i % GW), Math.floor(q.i / GW) - Math.floor(p.i / GW)) < 4.5)) continue
      peaks.push(p)
    }
    if (peaks.length >= 3) {
      const P = peaks.slice(0, 3).map((p) => [cx(p.i), cy(p.i)] as [number, number])
      const area = Math.abs((P[1][0] - P[0][0]) * (P[2][1] - P[0][1]) - (P[2][0] - P[0][0]) * (P[1][1] - P[0][1])) / 2
      if (area > 0.05) add({ id: 'comp-triangle', layer: 'comp', certainty: 'estimate', score: Math.min(1, area / 0.15),
        result: '目を引く要素が3か所に分かれて三角形を作っており、三角形構図に近い配置の可能性があります。',
        evidence: `上位3つの注目点が作る三角形の面積：画面の${pct(area)}`, shapes: [{ t: 'poly', pts: P.map(([x, y]) => [r3(x), r3(y)]), closed: true, label: '三角形' }] })
    }

    // 左右対称
    const SGW = 48, SGH = 32
    const sg = new Float32Array(SGW * SGH), se = new Float32Array(SGW * SGH), sn = new Float32Array(SGW * SGH)
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const k = Math.min(SGH - 1, Math.floor((y / h) * SGH)) * SGW + Math.min(SGW - 1, Math.floor((x / w) * SGW)); sg[k] += Y[y * w + x]; se[k] += mag[y * w + x]; sn[k]++ }
    for (let k = 0; k < sg.length; k++) { sg[k] /= sn[k] || 1; se[k] /= sn[k] || 1 }
    const A: number[] = [], B: number[] = [], EA: number[] = [], EB: number[] = []
    for (let y = 0; y < SGH; y++) for (let x = 0; x < SGW / 2; x++) { A.push(sg[y * SGW + x]); B.push(sg[y * SGW + SGW - 1 - x]); EA.push(se[y * SGW + x]); EB.push(se[y * SGW + SGW - 1 - x]) }
    const symL = corr(A, B), symE = corr(EA, EB)
    if (symL > 0.75 && symE > 0.45) add({ id: 'comp-symmetry', layer: 'comp', certainty: symL > 0.88 && symE > 0.6 ? 'high' : 'estimate', score: (symL + symE) / 2,
      result: '画面の左右がよく似た明暗・形になっており、左右対称（シンメトリー）に近い構成です。',
      evidence: `左右反転したときの一致度：明暗 ${symL.toFixed(2)} ／ 輪郭 ${symE.toFixed(2)}（1に近いほど対称）`, shapes: [{ t: 'line', x1: 0.5, y1: 0, x2: 0.5, y2: 1, dash: true, label: '対称軸' }] })

    // リーディングライン：主役の方向へ伸びる直線
    const toFocus = lines.filter((l) => !isHoriz(l.ang) && !isVert(l.ang) && distToLine(l, focus.x * w, focus.y * h) < Math.hypot(w, h) * 0.07)
    if (toFocus.length >= 2 || (vp && Math.hypot(vp.x - focus.x, vp.y - focus.y) < 0.15)) {
      const ls = toFocus.length >= 2 ? toFocus : vp!.lines
      add({ id: 'comp-leading', layer: 'comp', certainty: ls.length >= 3 ? 'high' : 'estimate', score: Math.min(1, ls.length / 4),
        result: `${ls.length}本の線が目を引く場所の方向へ伸びており、リーディングライン（線による視線誘導）として働いている可能性があります。`,
        evidence: `主役の位置から線までの距離が画面対角の7%以内の直線：${toFocus.length}本${vp ? `／消失点（${pct(vp.x)}, ${pct(vp.y)}）` : ''}`,
        shapes: [...ls.slice(0, 4).map((l) => { const d1 = Math.hypot(l.x1 / w - focus.x, l.y1 / h - focus.y), d2 = Math.hypot(l.x2 / w - focus.x, l.y2 / h - focus.y); return (d1 > d2 ? { t: 'arrow', x1: nx(l.x1), y1: ny(l.y1), x2: nx(l.x2), y2: ny(l.y2) } : { t: 'arrow', x1: nx(l.x2), y1: ny(l.y2), x2: nx(l.x1), y2: ny(l.y1) }) as Shape }), focusShape] })
    }

    // 余白（ネガティブスペース）：細部が少なく注目度も低いセル
    const empty = sal.map((v, i) => v < 0.2 && cellG[i] < meanG * 0.6)
    const emptyFrac = empty.filter(Boolean).length / C
    if (emptyFrac > 0.42) {
      const lx = empty.reduce((a, e, i) => a + (e ? cx(i) - 0.5 : 0), 0) / Math.max(1, empty.filter(Boolean).length)
      add({ id: 'comp-negative', layer: 'comp', certainty: emptyFrac > 0.58 ? 'high' : 'estimate', score: emptyFrac,
        result: `画面の約${pct(emptyFrac)}が細部の少ない落ち着いた領域で、余白（ネガティブスペース）を大きく取った構成です${Math.abs(lx) > 0.08 ? `。余白は主に画面の${lx < 0 ? '左' : '右'}側にあります` : ''}。`,
        evidence: '注目度が低く、輪郭（エッジ）も少ないセルの割合で計算', shapes: [{ t: 'cells', mask: empty.map((e) => (e ? '1' : '0')).join(''), label: '余白' }, focusShape] })
    }

    // 視覚的な重心
    let wx = 0, wy = 0, ws = 0
    sal.forEach((v, i) => { const k = v * v; wx += cx(i) * k; wy += cy(i) * k; ws += k })
    wx /= ws; wy /= ws
    const off = wx - 0.5
    add({ id: 'comp-balance', layer: 'comp', certainty: 'estimate', score: Math.min(1, Math.abs(off) * 4 + 0.3),
      result: Math.abs(off) < 0.06 ? '目を引く要素の重さ（視覚的重心）は左右ほぼ中央にあり、安定したバランスです。' : `視覚的な重心は画面の${off < 0 ? '左' : '右'}寄りにあります。反対側の余白や小さな要素とのつり合い（非対称バランス）で画面が成り立っています。`,
      evidence: `注目度で重み付けした重心：（${pct(wx)}, ${pct(wy)}）`, shapes: [{ t: 'point', x: r3(wx), y: r3(wy), label: '重心' }, { t: 'line', x1: 0.5, y1: 0, x2: 0.5, y2: 1, dash: true }] })
  }

  // ======================================================== B. 視点・カメラ
  let angleClass: 'low' | 'high' | 'eye' | null = null
  if (want('camera')) {
    const t = base.tilt
    const horizY = vp ? vp.y : null
    if (t !== null) {
      const at = Math.abs(t)
      const sh: Shape[] = [{ t: 'line', x1: 0, y1: r3(0.5 + (Math.tan((t * Math.PI) / 180) * -0.5 * w) / h), x2: 1, y2: r3(0.5 + (Math.tan((t * Math.PI) / 180) * 0.5 * w) / h), label: '検出した水平' }, { t: 'line', x1: 0, y1: 0.5, x2: 1, y2: 0.5, dash: true, label: '基準' }]
      if (at < 0.75) add({ id: 'cam-level', layer: 'camera', certainty: base.lineStrength > 0.25 ? 'high' : 'estimate', score: 0.6, result: `水平・垂直の線がほぼまっすぐ（約${t.toFixed(1)}°）で、カメラは傾いていないと考えられます。`, evidence: `投影プロファイル法による傾き ${t.toFixed(2)}°、直線の強さ ${base.lineStrength.toFixed(2)}`, shapes: sh })
      else if (at <= 5) add({ id: 'cam-level', layer: 'camera', certainty: 'estimate', score: 0.4, result: `わずかに傾いています（約${at.toFixed(1)}° ${t > 0 ? '右下がり' : '右上がり'}）。意図した傾きでなければ、撮影時か編集で補正すると安定します。`, evidence: `投影プロファイル法による傾き ${t.toFixed(2)}°`, shapes: sh })
      else add({ id: 'cam-dutch', layer: 'camera', certainty: 'estimate', score: Math.min(1, at / 20), result: `画面がはっきり傾いています（約${at.toFixed(0)}°）。ダッチアングル（意図的な傾き）による不安定さや動きの表現の可能性があります。`, evidence: `投影プロファイル法による傾き ${t.toFixed(1)}°`, shapes: sh })
    }
    // 縦線の収束（あおり・ふかん）
    const vert = lines.filter((l) => l.ang > 65 && l.ang < 115 && Math.abs(l.ang - 90) > 1.2 && !nearSubject((l.x1 + l.x2) / 2, (l.y1 + l.y2) / 2))
    let up = 0, down = 0
    for (let i = 0; i < vert.length; i++) for (let j = i + 1; j < vert.length; j++) {
      // 同じ物の両側の輪郭（脚・柱の左右など）ではなく、横に離れた線どうしの組だけを数える
      if (Math.abs((vert[i].x1 + vert[i].x2) / 2 - (vert[j].x1 + vert[j].x2) / 2) < w * 0.15) continue
      const p = intersect(vert[i], vert[j]); if (!p) continue
      if (p[1] < 0 && p[1] > -6 * h) up++
      else if (p[1] > h && p[1] < 7 * h) down++
    }
    const vsh = vert.slice(0, 4).map((l) => lineShape(l))
    if (up >= 1 && up > down * 2) angleClass = 'low'
    else if (down >= 1 && down > up * 2) angleClass = 'high'
    else if (horizY !== null && horizY > 0.68 && horizY < 1.6) angleClass = 'low'
    else if (horizY !== null && horizY < 0.32 && horizY > -0.6) angleClass = 'high'
    else if (horizY !== null && horizY >= 0.36 && horizY <= 0.64) angleClass = 'eye'
    const why = up || down ? `縦方向の線が画面の${up > down ? '上' : '下'}で集まる（${Math.max(up, down)}組）` : horizY !== null ? `消失点（目線の高さ）が画面の上から${pct(horizY)}の位置` : ''
    const vpShape: Shape[] = vp ? [{ t: 'point', x: r3(clamp01(vp.x)), y: r3(clamp01(vp.y)), label: vp.y < 0 || vp.y > 1 || vp.x < 0 || vp.x > 1 ? '消失点（画面外の方向）' : '消失点' }, ...vp.lines.slice(0, 4).map((l) => lineShape(l, true))] : []
    if (angleClass === 'low') add({ id: 'cam-low', layer: 'camera', certainty: 'estimate', score: 0.7, result: '被写体を下から見上げる視点（ローアングル）が使われている可能性があります。', evidence: why, shapes: [...vsh, ...vpShape] })
    else if (angleClass === 'high') add({ id: 'cam-high', layer: 'camera', certainty: 'estimate', score: 0.7, result: '被写体を上から見下ろす視点（ハイアングル）が使われている可能性があります。', evidence: why, shapes: [...vsh, ...vpShape] })
    else if (angleClass === 'eye') add({ id: 'cam-eye', layer: 'camera', certainty: 'estimate', score: 0.5, result: '目線の高さが画面の中ほどにあり、アイレベル（目の高さ）に近い視点と考えられます。', evidence: why, shapes: vpShape })
    else unknown.push({ id: 'cam-height', why: '遠近感を示す直線（建物の縦線や床の線など）が少ないため、カメラの高さ・見上げ／見下ろしは画像から判断できませんでした。' })

    if (vp) {
      const conv = vp.lines.length
      add({ id: 'cam-perspective', layer: 'camera', certainty: conv >= 4 ? 'high' : 'estimate', score: Math.min(1, conv / 5),
        result: `${conv}本の線が1点（消失点）に向かって集まっており、パース（遠近法）がはっきり見える画面です。消失点の高さが「目線の高さ（アイレベル）」の目安になります。`,
        evidence: `消失点：（${pct(vp.x)}, ${pct(vp.y)}）、収束する直線 ${conv}本`, shapes: vpShape })
    }
    // 広角・望遠らしさ
    const subjSharp = cellSharp.filter((v, i) => v !== null && inBox(i)) as number[]
    const outSharp = cellSharp.filter((v, i) => v !== null && !inBox(i)) as number[]
    const blurRatio = subjSharp.length >= 2 && outSharp.length >= 6 ? median(subjSharp) / Math.max(1e-6, median(outSharp)) : null
    const strongPersp = vp && vp.lines.length >= 3 && vp.x > -0.2 && vp.x < 1.2 && vp.y > -0.2 && vp.y < 1.2
    if (strongPersp && subjArea > 0.12) add({ id: 'cam-wide', layer: 'camera', certainty: 'estimate', score: 0.6, result: '強い遠近感（線の集まり）と近い距離感から、広角らしい表現の可能性があります。正確な画角（焦点距離）は画像だけでは確定できません。', evidence: `消失点に集まる直線 ${vp!.lines.length}本、主役の領域 ${pct(subjArea)}`, shapes: vpShape })
    else if (!vp && blurRatio !== null && blurRatio > 1.8 && lines.filter((l) => isOblique(l.ang)).length <= 2) add({ id: 'cam-tele', layer: 'camera', certainty: 'estimate', score: Math.min(1, blurRatio / 3), result: '遠近感（線の集まり）が弱く、背景が大きくぼけていることから、望遠らしい（圧縮された）表現の可能性があります。正確な画角は画像だけでは確定できません。', evidence: `主役と周囲のシャープさの比 ${blurRatio.toFixed(2)}、斜めの直線がほとんどない`, shapes: [subjRect] })
    // 距離感：主役の中に「肌に近い色のまとまり」があれば、その高さ（人物なら顔の大きさ）を主な目安にする。
    // 見つからないとき（人型でないアバター・後ろ姿など）は、主役と推定した領域の面積で判断する
    if (shot === 'close') add({ id: 'cam-close', layer: 'camera', certainty: 'estimate', score: faceH !== null ? Math.min(1, faceH * 2) : subjArea, result: '主役が画面の大きな割合を占めており、被写体に近づいた「寄り」の距離感です。', evidence: distWhy, shapes: [subjRect] })
    else if (shot === 'long') add({ id: 'cam-long', layer: 'camera', certainty: 'estimate', score: faceH !== null ? 0.7 : 1 - subjArea * 10, result: '主役が小さく、周囲の空間が広く写った「引き」の距離感です。', evidence: distWhy, shapes: [subjRect] })
    else add({ id: 'cam-medium', layer: 'camera', certainty: 'estimate', score: 0.4, result: '主役と周囲の空間が両方見える、中くらいの距離感です。', evidence: distWhy, shapes: [subjRect] })
    if (!illust) unknown.push({ id: 'lens', why: '正確な焦点距離・カメラの位置は、完成画像からは確定できません（広角・望遠「らしさ」の推定のみ）。' })
  }

  // ======================================================== C. 光と影
  if (want('light')) {
    let Ls = 0, Ln = 0, Lr = 0, Rn = 0, Ll = 0, Lln = 0, Lrr = 0, Lrn = 0, Lt = 0, Ltn = 0, Lb = 0, Lbn = 0
    const midX = (bx0 + bx1 + 1) / 2, midY = (by0 + by1 + 1) / 2
    for (let i = 0; i < C; i++) {
      const x = i % GW, y = Math.floor(i / GW)
      if (inBox(i) && isLightCell(i)) { Lr += cellL[i]; Rn++ }
      else if (inBox(i)) { Ls += cellL[i]; Ln++; if (x < midX) { Ll += cellL[i]; Lln++ } else { Lrr += cellL[i]; Lrn++ } if (y < midY) { Lt += cellL[i]; Ltn++ } else { Lb += cellL[i]; Lbn++ } }
      else if (nearBox(i, 2)) { Lr += cellL[i]; Rn++ }
    }
    Ls /= Math.max(1, Ln); Lr /= Math.max(1, Rn)
    const lr = Lln && Lrn ? Ll / Lln - Lrr / Lrn : 0, tb = Ltn && Lbn ? Lt / Ltn - Lb / Lbn : 0
    // 画面全体の明るさの偏り
    let vx = 0, vy = 0
    for (let i = 0; i < C; i++) { vx += (cellL[i] - base.meanLuma) * (cx(i) - 0.5); vy += (cellL[i] - base.meanLuma) * (cy(i) - 0.5) }
    vx /= C; vy /= C
    const vmag = Math.hypot(vx, vy)
    // 最も明るい画素の色（光の色）
    const sorted = Array.from(Y).map((v, i) => [v, i]).sort((a, b) => b[0] - a[0]).slice(0, Math.max(20, Math.floor(N * 0.02)))
    let lrS = 0, lgS = 0, lbS = 0
    sorted.forEach(([, i]) => { lrS += d[i * 4]; lgS += d[i * 4 + 1]; lbS += d[i * 4 + 2] })
    const lc: [number, number, number] = [Math.round(lrS / sorted.length), Math.round(lgS / sorted.length), Math.round(lbS / sorted.length)]
    const lhsv = rgbToHsv(...lc)
    const lightTemp = lhsv.s < 0.08 ? '白っぽい（中性）' : lhsv.h < 70 || lhsv.h >= 320 ? '暖色系' : lhsv.h >= 160 && lhsv.h < 280 ? '寒色系' : '緑〜紫系'
    let bxS = 0, byS = 0; sorted.forEach(([, i]) => { bxS += (i % w) / w; byS += Math.floor(i / w) / h }); bxS /= sorted.length; byS /= sorted.length

    // 画面内の光源が主役のすぐ後ろ・周りにある
    const lightNear = core.some((c, i) => c && nearBox(i, 3)) || core.some((c, i) => c && inBox(i))
    const back = Lr - Ls > 0.12 || (lightNear && Lr - Ls > 0.0) || (Lr - Ls > 0.06 && base.clipHigh > 0.01 && !(bxS > subject.x && bxS < subject.x + subject.w && byS > subject.y && byS < subject.y + subject.h))
    // リムライト：主役の領域内で、暗い側と隣り合う明るい輪郭
    let rim = 0, rimEdge = 0
    const X0 = Math.floor(subject.x * w), X1 = Math.floor((subject.x + subject.w) * w), Y0 = Math.floor(subject.y * h), Y1 = Math.floor((subject.y + subject.h) * h)
    for (let y = Math.max(3, Y0); y < Math.min(h - 3, Y1); y++) for (let x = Math.max(3, X0); x < Math.min(w - 3, X1); x++) {
      const i = y * w + x
      if (mag[i] < 0.3) continue
      rimEdge++
      if (Y[i] < 0.7) continue
      const m = mag[i], ux = gxA[i] / m, uy = gyA[i] / m // 明るい方向
      const j = Math.round(y - uy * 3) * w + Math.round(x - ux * 3)
      if (Y[j] < 0.35) rim++
    }
    const rimFrac = rimEdge ? rim / rimEdge : 0
    const sideAmt = Math.abs(lr) - Math.abs(tb) * 0.5
    const side = !back && Math.abs(lr) > 0.1 && sideAmt > 0.05
    const front = !back && !side && Ls >= Lr - 0.02 && Ls > base.meanLuma

    // 主光源の推定
    let keyDir = '', ax = 0, ay = 0
    if (back) { keyDir = '被写体の後ろ側（画面の奥）'; ax = bxS - focus.x; ay = byS - focus.y }
    else if (side) { keyDir = lr > 0 ? '画面の左側' : '画面の右側'; ax = lr > 0 ? -1 : 1; ay = tb > 0.05 ? -0.4 : 0 }
    else if (vmag > 0.012) { keyDir = `画面の${dirWord(vx, vy)}側`; ax = vx; ay = vy }
    if (keyDir) {
      const L = Math.hypot(ax, ay) || 1
      const sx = clamp01(focus.x + (ax / L) * 0.32), sy = clamp01(focus.y + (ay / L) * 0.32)
      add({ id: 'light-key', layer: 'light', certainty: 'estimate', score: 0.8,
        result: `主光源（キーライト）は${keyDir}から当たっている可能性があります。光の色は${lightTemp}です。影は主に光と反対の${dirWord(-ax, -ay)}側に落ちると考えられます。`,
        evidence: `主役の領域の明るさ：左右差 ${lr.toFixed(2)}、上下差 ${tb.toFixed(2)}／主役 ${Ls.toFixed(2)}・周囲 ${Lr.toFixed(2)}／最も明るい部分の平均色 rgb(${lc.join(',')})`,
        shapes: [{ t: 'arrow', x1: r3(sx), y1: r3(sy), x2: r3(focus.x + (sx - focus.x) * 0.25), y2: r3(focus.y + (sy - focus.y) * 0.25), label: '主光源（推定）' }, { t: 'swatch', x: r3(sx), y: r3(sy), rgb: lc, label: '光の色' }] })
    } else unknown.push({ id: 'light-direction', why: '画面内の明るさの偏りが小さく、主光源の方向は判断できませんでした（曇り空のような拡散光の可能性があります）。' })

    if (back) add({ id: 'light-back', layer: 'light', certainty: Lr - Ls > 0.22 ? 'high' : 'estimate', score: Math.min(1, (Lr - Ls) / 0.3 + 0.3),
      result: `主役の周囲が主役より明るく（周囲 ${pct(Lr)}・主役 ${pct(Ls)}）、逆光で撮影されている可能性があります。`,
      evidence: `主役の領域と、その周囲2セルの平均明るさの差 ${(Lr - Ls).toFixed(2)}`, shapes: [subjRect, { t: 'point', x: r3(bxS), y: r3(byS), label: '明るい部分' }] })
    if (rimFrac > 0.08 && (back || side)) add({ id: 'light-rim', layer: 'light', certainty: rimFrac > 0.18 ? 'high' : 'estimate', score: Math.min(1, rimFrac * 4),
      result: '主役の輪郭に沿って明るい線（暗い部分と接する明るい縁）があり、リムライト（輪郭光）が当たっている可能性があります。',
      evidence: `主役の領域内の輪郭のうち、明るい縁の割合 ${pct(rimFrac)}`, shapes: [subjRect] })
    if (side) add({ id: 'light-side', layer: 'light', certainty: Math.abs(lr) > 0.2 ? 'high' : 'estimate', score: Math.min(1, Math.abs(lr) * 3),
      result: `主役の${lr > 0 ? '左' : '右'}側が明るく反対側が暗い、サイド光（横からの光）に近い当たり方です。立体感や陰影が強調されます。`,
      evidence: `主役の領域の左右の明るさの差 ${lr.toFixed(2)}`, shapes: [subjRect, { t: 'arrow', x1: r3(lr > 0 ? Math.max(0.02, subject.x - 0.15) : Math.min(0.98, subject.x + subject.w + 0.15)), y1: r3(focus.y), x2: r3(lr > 0 ? subject.x : subject.x + subject.w), y2: r3(focus.y), label: '光' }] })
    if (front) add({ id: 'light-front', layer: 'light', certainty: 'estimate', score: 0.5,
      result: '主役が周囲と同じかそれ以上に明るく、影が目立たないことから、順光（正面からの光）に近い当たり方の可能性があります。',
      evidence: `主役 ${Ls.toFixed(2)}・周囲 ${Lr.toFixed(2)}、左右差 ${lr.toFixed(2)}`, shapes: [subjRect] })

    // 複数の光源：色の異なる明るい領域
    const groups: { h: number; n: number; x: number; y: number; rgb: [number, number, number] }[] = []
    let brightCol = 0
    for (let i = 0; i < N; i += 2) {
      if (Y[i] < 0.6 || S[i] < 0.28) continue
      brightCol++
      let g = groups.find((q) => hueDist(q.h, Hh[i]) < 35)
      if (!g) { g = { h: Hh[i], n: 0, x: 0, y: 0, rgb: [0, 0, 0] }; groups.push(g) }
      g.n++; g.x += (i % w) / w; g.y += Math.floor(i / w) / h; g.rgb[0] += d[i * 4]; g.rgb[1] += d[i * 4 + 1]; g.rgb[2] += d[i * 4 + 2]
    }
    const big = groups.filter((g) => g.n > brightCol * 0.15 && g.n > (N / 2) * 0.004).map((g) => ({ ...g, x: g.x / g.n, y: g.y / g.n, rgb: g.rgb.map((v) => Math.round(v / g.n)) as [number, number, number] }))
    if (big.length >= 2) {
      const far = big.some((a) => big.some((b) => Math.hypot(a.x - b.x, a.y - b.y) > 0.25))
      if (far) add({ id: 'light-multi', layer: 'light', certainty: 'estimate', score: Math.min(1, big.length / 3),
        result: `色の異なる明るい領域が${big.length}か所あり、複数の光源（または色の違う光の反射）がある可能性があります。候補を矢印で示しています。`,
        evidence: big.map((b) => `${colorName(b.h, 0.6, 0.8)}系の明るい部分（${pct(b.x)}, ${pct(b.y)}）`).join('／'),
        shapes: big.slice(0, 3).flatMap((b, k) => [{ t: 'arrow', x1: r3(b.x), y1: r3(b.y), x2: r3(b.x + (focus.x - b.x) * 0.5), y2: r3(b.y + (focus.y - b.y) * 0.5), label: `光源候補${k + 1}` } as Shape, { t: 'swatch', x: r3(b.x), y: r3(b.y), rgb: b.rgb } as Shape]) })
    }
    const p95 = sorted.length ? sorted[Math.floor(sorted.length * 0.5)][0] : 1
    if (base.key === 'ローキー') add({ id: 'light-lowkey', layer: 'light', certainty: base.meanLuma < 0.25 ? 'high' : 'estimate', score: 1 - base.meanLuma * 2,
      result: `画面全体が暗く（平均の明るさ ${pct(base.meanLuma)}）、暗い部分が大半を占めるローキーの表現です。明るい部分が限られるため、照らされた場所に目が向きます。`,
      evidence: `平均輝度 ${base.meanLuma.toFixed(2)}、黒つぶれ ${pct(base.clipLow)}、明るい部分の輝度 ${p95.toFixed(2)}`, shapes: [] })
    if (base.key === 'ハイキー') add({ id: 'light-highkey', layer: 'light', certainty: base.meanLuma > 0.72 ? 'high' : 'estimate', score: base.meanLuma,
      result: `画面全体が明るく（平均の明るさ ${pct(base.meanLuma)}）、ハイキーの表現です。軽さ・柔らかさ・清潔感が出やすい明るさです。${base.clipHigh > 0.03 ? `白飛びしている部分が約${pct(base.clipHigh)}あります。` : ''}`,
      evidence: `平均輝度 ${base.meanLuma.toFixed(2)}、白飛び ${pct(base.clipHigh)}`, shapes: [] })
    if (!illust) unknown.push({ id: 'light-setting', why: 'ワールドのライト設定・アバターのシェーダー設定など、撮影時の正確な照明設定は画像からは確定できません。' })
  }

  // ======================================================== D. 色彩
  const palette: PaletteColor[] = []
  {
    const cl = base.clusters
    const dom = cl[0]
    cl.forEach((c, k) => {
      const role: PaletteColor['role'] = k === 0 ? 'main' : c === base.accent ? 'accent' : palette.some((p) => p.role === 'sub') ? 'other' : 'sub'
      palette.push({ role, rgb: c.rgb, share: r3(c.share), h: Math.round(c.h), s: r2(c.s), v: r2(c.v), name: colorName(c.h, c.s, c.v) })
    })
    if (want('color') && dom) {
      add({ id: 'color-palette', layer: 'color', certainty: 'high', score: 1,
        result: `主要な色は ${palette.slice(0, 4).map((p) => `${p.name}（${pct(p.share)}）`).join('・')} です。メインカラーは${palette[0].name}${palette.find((p) => p.role === 'sub') ? `、サブカラーは${palette.find((p) => p.role === 'sub')!.name}` : ''}${base.accent ? `、アクセントカラーは${colorName(base.accent.h, base.accent.s, base.accent.v)}` : ''}と考えられます。`,
        evidence: `k-means 法で抽出した${cl.length}色の面積比。色の系統：約${base.colorGroups}`, shapes: [] })
      const wr = base.warmRatio, cr = base.coolRatio
      if (wr > 0.6 && wr > cr * 2) add({ id: 'color-warm', layer: 'color', certainty: wr > 0.75 ? 'high' : 'estimate', score: wr, result: `色のついた部分の約${pct(wr)}が暖色（赤・橙・黄）で、全体として暖かい色温度の画面です。`, evidence: `暖色 ${pct(wr)} ／ 寒色 ${pct(cr)}`, shapes: [] })
      else if (cr > 0.6 && cr > wr * 2) add({ id: 'color-cool', layer: 'color', certainty: cr > 0.75 ? 'high' : 'estimate', score: cr, result: `色のついた部分の約${pct(cr)}が寒色（青緑・青・紫寄り）で、全体として涼しい・冷たい色温度の画面です。`, evidence: `暖色 ${pct(wr)} ／ 寒色 ${pct(cr)}`, shapes: [] })
      const harmonyId = { 類似色: 'color-analogous', 補色: 'color-complementary', 多色: 'color-multi', 無彩色中心: 'color-mono' }[base.harmony]
      const chroma = cl.filter((c) => c.s > 0.22 && c.v > 0.18 && c.share > 0.04)
      const hRes = {
        類似色: `色相の近い色（${[...new Set(chroma.map((c) => colorName(c.h, c.s, c.v)))].slice(0, 3).join('・')}）でまとまった、類似色の配色です。`,
        補色: '色相環で反対に近い色どうし（補色の関係）が同時に使われており、色の対比がはっきりした配色です。',
        多色: `色相の離れた色が${chroma.length}色ほど使われた、にぎやかな多色の配色です。`,
        無彩色中心: '彩度の低い色（白・黒・灰色など）が中心の、落ち着いた配色です。',
      }[base.harmony]
      add({ id: harmonyId, layer: 'color', certainty: base.harmony === '無彩色中心' ? 'high' : 'estimate', score: 0.7, result: hRes, evidence: `有彩色クラスタ ${chroma.length}色の色相：${chroma.map((c) => `${Math.round(c.h)}°`).join('・') || 'なし'}`, shapes: [] })
      if (base.accent) {
        const ac = base.accent
        let ax2 = 0, ay2 = 0, an = 0
        for (let i = 0; i < N; i += 2) { const dr = d[i * 4] - ac.rgb[0], dg = d[i * 4 + 1] - ac.rgb[1], db = d[i * 4 + 2] - ac.rgb[2]; if (dr * dr + dg * dg + db * db < 1600) { ax2 += (i % w) / w; ay2 += Math.floor(i / w) / h; an++ } }
        if (an) add({ id: 'color-accent', layer: 'color', certainty: 'high', score: 0.8, result: `${colorName(ac.h, ac.s, ac.v)}が小さな面積（約${pct(ac.share)}）で使われ、メインカラーと対比するアクセントカラーになっています。`, evidence: `メインカラーとの色相差 ${Math.round(hueDist(ac.h, dom.h))}°、彩度 ${pct(ac.s)}`, shapes: [{ t: 'circle', x: r3(ax2 / an), y: r3(ay2 / an), r: 0.05, label: 'アクセント' }, { t: 'swatch', x: r3(ax2 / an), y: r3(ay2 / an), rgb: ac.rgb }] })
      }
      if (base.satMean > 0.45) add({ id: 'color-vivid', layer: 'color', certainty: base.satMean > 0.55 ? 'high' : 'estimate', score: base.satMean, result: `平均の彩度が高く（${pct(base.satMean)}）、鮮やかで元気な印象の画面です。`, evidence: `平均彩度 ${base.satMean.toFixed(2)}`, shapes: [] })
      else if (base.satMean < 0.18) add({ id: 'color-muted', layer: 'color', certainty: base.satMean < 0.12 ? 'high' : 'estimate', score: 1 - base.satMean * 3, result: `平均の彩度が低く（${pct(base.satMean)}）、くすんだ・落ち着いた色調の画面です。`, evidence: `平均彩度 ${base.satMean.toFixed(2)}`, shapes: [] })
    }
  }

  // ======================================================== E. 奥行き
  let blurRatio: number | null = null
  const depthArr = new Array(C).fill(1)
  {
    const subjSharp = cellSharp.filter((v, i) => v !== null && inBox(i)) as number[]
    const outSharp = cellSharp.filter((v, i) => v !== null && !inBox(i)) as number[]
    blurRatio = subjSharp.length >= 2 && outSharp.length >= 6 ? median(subjSharp) / Math.max(1e-6, median(outSharp)) : null
    const sharpRef = subjSharp.length ? median(subjSharp) : median(outSharp)
    const horizon = vp && vp.y > 0.1 && vp.y < 0.9 ? vp.y : null
    const bottomOfSubj = subject.y + subject.h
    for (let i = 0; i < C; i++) {
      const y = cy(i), x = cx(i), s = cellSharp[i]
      if (inBox(i)) { depthArr[i] = 1; continue }
      const blurred = s !== null ? s < sharpRef * 0.6 : cellG[i] < meanG * 0.35
      const edgeOfFrame = x < 0.12 || x > 0.88 || y > 0.82
      if (blurred && edgeOfFrame && cellL[i] < base.meanLuma * 0.85 && y > subject.y) depthArr[i] = 0
      else if (y > bottomOfSubj + 0.08 && !(blurred && y < 0.5)) depthArr[i] = 0
      else if (blurred || (horizon !== null && y < horizon) || y < subject.y) depthArr[i] = 2
      else depthArr[i] = 1
    }
    if (want('depth')) {
      const share = [0, 1, 2].map((k) => depthArr.filter((v) => v === k).length / C)
      const mask = (k: number) => depthArr.map((v) => (v === k ? '1' : '0')).join('')
      add({ id: 'depth-layers', layer: 'depth', certainty: 'estimate', score: 0.6,
        result: `画面を前景・中景・背景に分けると、およそ 前景 ${pct(share[0])}・中景（主役の面） ${pct(share[1])}・背景 ${pct(share[2])} と推定されます。${share[0] > 0.08 && share[2] > 0.15 ? '3つの層がそろっており、奥行きを感じやすい構成です。' : share[0] < 0.05 ? '手前の層（前景）はほとんどありません。' : ''}`,
        evidence: 'シャープさ（ぼけの度合い）・画面内の高さ・消失点・主役の位置から各セルを分類（距離を測ったものではありません）',
        shapes: [{ t: 'cells', mask: mask(0), label: '前景' }, { t: 'cells', mask: mask(1), label: '中景' }, { t: 'cells', mask: mask(2), label: '背景' }] })
      if (blurRatio !== null && blurRatio > 1.6) add({ id: 'depth-bokeh', layer: 'depth', certainty: blurRatio > 2.4 ? 'high' : 'estimate', score: Math.min(1, blurRatio / 3),
        result: `主役の周辺がシャープで、周囲がぼけています（シャープさの差 約${blurRatio.toFixed(1)}倍）。被写界深度の浅い表現（背景ボケ）が使われている可能性があります。`,
        evidence: `シャープさ（0〜1、追加のぼかしで失われる輪郭の割合）の中央値：主役 ${median(subjSharp).toFixed(2)}・周囲 ${median(outSharp).toFixed(2)}`, shapes: [subjRect, { t: 'cells', mask: mask(2), label: 'ぼけた背景' }] })
      else if (blurRatio !== null && blurRatio < 1.25 && outSharp.length > C * 0.3 && outSharp.filter((v) => v < sharpRef * 0.5).length < outSharp.length * 0.15) add({ id: 'depth-deep', layer: 'depth', certainty: 'estimate', score: 0.5,
        result: '主役も背景も同じくらいシャープで、画面全体にピントが合ったパンフォーカスに近い表現です。背景の情報（ワールドの様子）がよく伝わります。',
        evidence: `シャープさの比 ${blurRatio.toFixed(2)}`, shapes: [] })
      const fgBlur = depthArr.filter((v, i) => v === 0 && cellSharp[i] !== null && (cellSharp[i] as number) < sharpRef * 0.6).length / C
      if (share[0] > 0.08 && (fgBlur > 0.04 || share[0] > 0.18)) add({ id: 'depth-foreground', layer: 'depth', certainty: 'estimate', score: Math.min(1, share[0] * 4),
        result: `画面の手前（${share[0] > 0.18 ? '下側や端' : '端'}）に前景と考えられる要素があり、${fgBlur > 0.04 ? 'ぼけた前景（前ボケ）として' : ''}奥行きを強めている可能性があります。`,
        evidence: `前景と分類したセル ${pct(share[0])}、そのうちぼけているセル ${pct(fgBlur)}`, shapes: [{ t: 'cells', mask: mask(0), label: '前景' }] })
      // 空気遠近法：上（遠く）ほど低コントラスト・明るい・低彩度
      const band = (y0: number, y1: number) => { const ids = [...Array(C).keys()].filter((i) => cy(i) >= y0 && cy(i) < y1 && !inBox(i)); const m = (a: number[]) => ids.reduce((s, i) => s + a[i], 0) / Math.max(1, ids.length); return { L: m(cellL), std: m(cellStd), S: m(cellS) } }
      const top = band(0, 0.4), mid = band(0.4, 0.7)
      if (top.std < mid.std * 0.65 && top.L > mid.L + 0.04 && top.S <= mid.S + 0.02 && top.L < 0.97) add({ id: 'depth-atmos', layer: 'depth', certainty: 'estimate', score: Math.min(1, (mid.std - top.std) * 8),
        result: '画面の上側（遠く）ほど明るく・コントラストが低く・色が淡くなっており、空気遠近法（霧や空気による霞み）で遠さを感じさせている可能性があります。',
        evidence: `上側：明るさ ${top.L.toFixed(2)}・局所コントラスト ${top.std.toFixed(3)}・彩度 ${top.S.toFixed(2)}／中段：${mid.L.toFixed(2)}・${mid.std.toFixed(3)}・${mid.S.toFixed(2)}`, shapes: [{ t: 'rect', x: 0, y: 0, w: 1, h: 0.4, label: '霞んで見える領域' }] })
    }
  }

  // ======================================================== F. 視線誘導
  if (want('gaze')) {
    const peaks: { i: number; v: number }[] = []
    const order = attention.map((v, i) => ({ v, i })).sort((a, b) => b.v - a.v)
    for (const p of order) {
      if (p.v < 0.3 || peaks.length >= 4) break
      if (peaks.some((q) => Math.hypot((q.i % GW) - (p.i % GW), Math.floor(q.i / GW) - Math.floor(p.i / GW)) < 4.5)) continue
      peaks.push(p)
    }
    const stops = peaks.map((p, k) => ({ x: k === 0 && !lightIsTop ? focus.x : cx(p.i), y: k === 0 && !lightIsTop ? focus.y : cy(p.i), v: p.v }))
    const sh: Shape[] = stops.map((s, k) => ({ t: 'point', x: r3(s.x), y: r3(s.y), label: String(k + 1) }))
    for (let k = 0; k + 1 < stops.length; k++) sh.push({ t: 'arrow', x1: r3(stops[k].x), y1: r3(stops[k].y), x2: r3(stops[k + 1].x), y2: r3(stops[k + 1].y) })
    add({ id: 'gaze-path', layer: 'gaze', certainty: 'estimate', score: 0.9,
      result: `最初に目が向かいやすいのは${stops[0].x < 0.4 ? '左' : stops[0].x > 0.6 ? '右' : '中央'}${stops[0].y < 0.4 ? '上' : stops[0].y > 0.6 ? '下' : ''}の①で、${stops.length > 1 ? `そこから${stops.slice(1).map((_, k) => ['②', '③', '④'][k]).join('→')}へと視線が移ると推定されます。` : '他に強く目を引く場所は少なく、視線は①に集中しやすい画面です。'}${lightIsTop ? '①は画面内の強い光源で、主役より先に目が向かう可能性があります。' : ''}実際の人の視線を計測したものではなく、明暗・色・輪郭の差から推定した経路です。`,
      evidence: `注目度の上位：${stops.map((s, k) => `${k + 1}（${pct(s.x)}, ${pct(s.y)}・${s.v.toFixed(2)}）`).join('／')}`, shapes: sh })
    if (focalContrast > 1.2) add({ id: 'gaze-contrast', layer: 'gaze', certainty: focalContrast > 1.5 ? 'high' : 'estimate', score: Math.min(1, focalContrast / 2),
      result: `目を引く場所の明暗差が画面平均の約${focalContrast.toFixed(1)}倍あり、明暗のコントラストで視線を集めています。`,
      evidence: `注目点周辺の輝度の標準偏差／画面全体の標準偏差 = ${focalContrast.toFixed(2)}`, shapes: [focusShape] })
    let sIn = 0, sInN = 0, sOut = 0, sOutN = 0
    for (let i = 0; i < C; i++) { if (inBox(i)) { sIn += cellS[i]; sInN++ } else { sOut += cellS[i]; sOutN++ } }
    sIn /= Math.max(1, sInN); sOut /= Math.max(1, sOutN)
    const accentNear = F.find((f) => f.id === 'color-accent')?.shapes.find((s) => s.t === 'circle') as { x: number; y: number } | undefined
    if (sIn - sOut > 0.12 || (accentNear && Math.hypot(accentNear.x - focus.x, accentNear.y - focus.y) < 0.18)) add({ id: 'gaze-color', layer: 'gaze', certainty: 'estimate', score: 0.6,
      result: sIn - sOut > 0.12 ? `主役の周辺が周囲より鮮やか（彩度 ${pct(sIn)}・周囲 ${pct(sOut)}）で、色の差でも視線を集めている可能性があります。` : 'アクセントカラーが目を引く場所の近くにあり、色で視線を誘導している可能性があります。',
      evidence: `主役の領域の平均彩度 ${sIn.toFixed(2)}、周囲 ${sOut.toFixed(2)}`, shapes: [subjRect] })
    const lead = F.find((f) => f.id === 'comp-leading')
    if (lead) add({ id: 'gaze-line', layer: 'gaze', certainty: lead.certainty, score: lead.score, result: '画面内の線が目を引く場所へ向かって伸びており、線による視線誘導が働いている可能性があります。', evidence: lead.evidence, shapes: lead.shapes })
    else if (vp && vp.x > 0 && vp.x < 1 && vp.y > 0 && vp.y < 1) add({ id: 'gaze-line', layer: 'gaze', certainty: 'estimate', score: 0.5, result: '画面内の線が消失点へ集まっており、視線が画面の奥へ引き込まれる構成です。', evidence: `消失点（${pct(vp.x)}, ${pct(vp.y)}）`, shapes: [{ t: 'point', x: r3(vp.x), y: r3(vp.y), label: '消失点' }, ...vp.lines.slice(0, 4).map((l) => lineShape(l, true))] })
    unknown.push({ id: 'gaze-pose', why: 'アバターの顔の向き・視線・指さしなど「ポーズによる視線誘導」は、人物を認識していないため自動では判定していません。' })
  }

  // ======================================================== G. 特殊撮影技法
  if (want('fx')) {
    const ccx = w / 2, ccy = h / 2, hd = Math.hypot(ccx, ccy)
    // 周辺減光
    const cw = Math.round(w * 0.14), chh = Math.round(h * 0.14)
    const corner = (x0: number, y0: number) => { let s = 0, s2 = 0, n = 0; for (let y = y0; y < y0 + chh; y++) for (let x = x0; x < x0 + cw; x++) { const v = Y[y * w + x]; s += v; s2 += v * v; n++ } const m = s / n; return { m, sd: Math.sqrt(Math.max(0, s2 / n - m * m)) } }
    const cs = [corner(0, 0), corner(w - cw, 0), corner(0, h - chh), corner(w - cw, h - chh)]
    let cen = 0, cn = 0
    for (let y = Math.round(h * 0.3); y < Math.round(h * 0.7); y++) for (let x = Math.round(w * 0.3); x < Math.round(w * 0.7); x++) { cen += Y[y * w + x]; cn++ }
    cen /= cn
    const cMean = cs.reduce((a, c) => a + c.m, 0) / 4
    const rings = [0, 0, 0, 0], rn = [0, 0, 0, 0]
    for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) { const r = Math.hypot(x - ccx, y - ccy) / hd; const k = Math.min(3, Math.floor(r * 4)); rings[k] += Y[y * w + x]; rn[k]++ }
    const rm = rings.map((v, k) => v / Math.max(1, rn[k]))
    // 円周魚眼：四隅が一様に黒く、対角線上で黒から急に明るくなる境目（円の縁）がある
    const jumpAt = (sx: number, sy: number) => { let best = 0; const steps = 60; let prev = -1; for (let k = 0; k <= steps * 0.6; k++) { const t = k / steps; const x = Math.round(sx + (ccx - sx) * t), y = Math.round(sy + (ccy - sy) * t); let v = 0, n = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = Math.min(w - 1, Math.max(0, x + dx)), yy = Math.min(h - 1, Math.max(0, y + dy)); v += Y[yy * w + xx]; n++ } v /= n; if (prev >= 0) best = Math.max(best, v - prev); prev = v } return best }
    const circular = cs.every((c) => c.m < 0.05 && c.sd < 0.03) && cen > 0.12 && [jumpAt(0, 0), jumpAt(w - 1, 0), jumpAt(0, h - 1), jumpAt(w - 1, h - 1)].every((j) => j > 0.1)
    const patch = (x0: number, y0: number) => { let s2 = 0, n = 0; for (let y = y0; y < y0 + chh; y++) for (let x = x0; x < x0 + cw; x++) { s2 += Y[y * w + x]; n++ } return s2 / n }
    const edgeT = patch(Math.round(w / 2 - cw / 2), 0), edgeB = patch(Math.round(w / 2 - cw / 2), h - chh), edgeL = patch(0, Math.round(h / 2 - chh / 2)), edgeR = patch(w - cw, Math.round(h / 2 - chh / 2))
    // 周辺減光は四隅が最も暗い：各隅が、隣り合う辺の中央より暗いこと（空や地面が暗いだけの写真と区別する）
    const cornerDarkest = [[cs[0], edgeT, edgeL], [cs[1], edgeT, edgeR], [cs[2], edgeB, edgeL], [cs[3], edgeB, edgeR]].every(([c, a, b2]) => (c as { m: number }).m < (a as number) * 0.88 && (c as { m: number }).m < (b2 as number) * 0.88)
    const vignette = !circular && cornerDarkest && cs.every((c) => c.m < cen * 0.82) && cMean < cen * 0.68 && rm[3] < rm[2] && rm[2] <= rm[1] + 0.03 && Math.max(...cs.map((c) => c.m)) - Math.min(...cs.map((c) => c.m)) < 0.2
    if (vignette) add({ id: 'fx-vignette', layer: 'fx', certainty: cMean < cen * 0.5 ? 'high' : 'estimate', score: 1 - cMean / cen,
      result: `画面の四隅が中央より暗く（中央の約${pct(cMean / cen)}の明るさ）、周辺減光（ビネット）がかかっています。レンズの特性か、編集で加えたものかは判断できません。`,
      evidence: `四隅の平均輝度 ${cMean.toFixed(2)}／中央 ${cen.toFixed(2)}、中心からの距離別の明るさ ${rm.map((v) => v.toFixed(2)).join('→')}`, shapes: [{ t: 'circle', x: 0.5, y: 0.5, r: 0.55, label: '明るい中央' }] })

    // 魚眼：周辺部の輪郭が中心を囲む円弧の向きに並ぶ（直線が曲がる）
    // 主役（アバター）の髪・顔の丸い輪郭は数えない
    let tang = 0, tot = 0, tangAll = 0, totAll = 0, totN = 0
    const qT = [0, 0, 0, 0], qN = [0, 0, 0, 0]
    for (let y = 2; y < h - 2; y += 1) for (let x = 2; x < w - 2; x += 1) {
      const i = y * w + x
      if (mag[i] < 0.3) continue
      const dx = x - ccx, dy = y - ccy, r = Math.hypot(dx, dy) / hd
      if (r < 0.45 || est.inRegion(x, y) || nearSubject(x, y)) continue
      const alpha = Math.atan2(dy, dx), phiG = Math.atan2(gyA[i], gxA[i])
      let diff = Math.abs(((phiG - alpha) % Math.PI + Math.PI) % Math.PI); diff = Math.min(diff, Math.PI - diff)
      // cos(2·差)：輪郭が中心を囲む向き=+1、中心へ向かう向き=-1、縦横の線を斜め方向から見ると 0
      const tv = Math.cos(2 * diff) * mag[i]
      totAll += mag[i]; tangAll += tv
      if (Math.abs(Math.sin(2 * alpha)) > 0.7) { tot += mag[i]; tang += tv; totN++; const q = (dx > 0 ? 1 : 0) + (dy > 0 ? 2 : 0); qT[q] += tv; qN[q] += mag[i] }
    }
    // 魚眼なら四隅の方向のどこでも線が曲がる。3方向以上で中心を囲む向きにそろっていること
    const qOk = qT.filter((t, k) => qN[k] > 0 && t / qN[k] > 0.12).length >= 3
    const tangFrac = tot ? tang / tot : 0, tangAllFrac = totAll ? tangAll / totAll : 0
    if (circular) add({ id: 'fx-fisheye', layer: 'fx', certainty: 'high', score: 1, result: '画面の四隅が黒く、円形に写った画像です。円周魚眼、または画像処理による円形の魚眼風表現が使われている可能性が高いです（実際の機材やギミックは画像からは判断できません）。', evidence: `四隅の平均輝度 ${cs.map((c) => c.m.toFixed(2)).join('・')}`, shapes: [{ t: 'circle', x: 0.5, y: 0.5, r: 0.5, label: '写っている円' }] })
    else if (!illust && totN > 250 && tangFrac > 0.22 && qOk && shot !== 'close') add({ id: 'fx-fisheye', layer: 'fx', certainty: 'estimate', score: Math.min(1, tangFrac),
      result: '画面の周辺で線が中心を囲むように曲がって見えます。魚眼レンズ、または画像処理による魚眼風の歪曲表現が使われている可能性があります。',
      evidence: `周辺部（斜め方向）の輪郭が中心を囲む向きにそろう度合い ${tangFrac.toFixed(2)}（通常の写真では 0 前後、中心へ向かう線が多いと負）`, shapes: [{ t: 'circle', x: 0.5, y: 0.5, r: 0.42, label: '歪みが出やすい周辺部' }] })
    if (!circular && illust) unknown.push({ id: 'fx-fisheye-illust', why: 'イラストの線は手描きで曲がることが多く、魚眼の歪みと区別できないため、線の曲がりからの魚眼の判定はしていません（円形の画面だけ判定します）。' })
    else if (!circular && shot === 'close') unknown.push({ id: 'fx-fisheye-close', why: '主役が画面の大部分を占める寄りの写真のため、髪や顔の丸い輪郭と区別できず、魚眼（周辺の歪み）かどうかは判断していません。背景の直線が曲がっているかを目で確認してください。' })
    // パノラマ
    if (aspect >= 2.2 || aspect <= 1 / 2.2) add({ id: 'fx-panorama', layer: 'fx', certainty: 'high', score: 1, result: `画面比率が約${(aspect >= 1 ? aspect : 1 / aspect).toFixed(1)}:1 の非常に${aspect >= 1 ? '横' : '縦'}長の画像です。パノラマ撮影、または大きなトリミングの可能性があります（どちらかは画像だけでは判断できません）。`, evidence: `画像サイズ ${w}×${h}（分析用に縮小）`, shapes: [] })
    // リトルプラネット：正方形に近く、全方向で輪郭が同心円状
    if (aspect > 0.8 && aspect < 1.25 && totN > 300 && tangAllFrac > 0.45 && tangFrac > 0.45 && qOk) add({ id: 'fx-littleplanet', layer: 'fx', certainty: 'estimate', score: tangAllFrac,
      result: '正方形に近い画面で、周辺の輪郭が全方向に同心円状に並んでいます。リトルプラネット（360°画像を小さな惑星のように変換した表現）に近い特徴です。',
      evidence: `全方向の周辺部で輪郭が中心を囲む向きにそろう度合い ${tangAllFrac.toFixed(2)}`, shapes: [{ t: 'circle', x: 0.5, y: 0.5, r: 0.3 }] })
    // ティルトシフト：中央の帯だけ横いっぱいにシャープ
    const bandSharp = (y0: number, y1: number, x0 = 0, x1 = 1) => { const a = cellSharp.filter((v, i) => v !== null && cy(i) >= y0 && cy(i) < y1 && cx(i) >= x0 && cx(i) < x1) as number[]; return a.length >= 3 ? median(a) : null }
    const sTop = bandSharp(0, 0.25), sMid = bandSharp(0.38, 0.62), sBot = bandSharp(0.75, 1)
    const midL = bandSharp(0.38, 0.62, 0, 0.33), midR = bandSharp(0.38, 0.62, 0.67, 1)
    Object.assign(debugInfo, { sTop, sMid, sBot, midL, midR, tangFrac, tangAllFrac, totN, q0: qN[0] ? qT[0] / qN[0] : 0, q1: qN[1] ? qT[1] / qN[1] : 0, q2: qN[2] ? qT[2] / qN[2] : 0, q3: qN[3] ? qT[3] / qN[3] : 0 })
    if (sTop !== null && sBot !== null && sMid !== null && midL !== null && midR !== null && sMid > 0.3 && sMid > sTop * 1.6 + 0.05 && sMid > sBot * 1.6 + 0.05 && midL > sMid * 0.65 && midR > sMid * 0.65) add({ id: 'fx-tiltshift', layer: 'fx', certainty: 'estimate', score: Math.min(1, (sMid - Math.max(sTop, sBot)) * 2),
      result: '画面中央の横帯だけが左右いっぱいにシャープで、上下がぼけています。ティルトシフト（ミニチュア風）の表現に近い特徴です。',
      evidence: `シャープさ（0〜1）：上 ${sTop.toFixed(2)}・中央 ${sMid.toFixed(2)}・下 ${sBot.toFixed(2)}`, shapes: [{ t: 'rect', x: 0, y: 0.38, w: 1, h: 0.24, label: 'ピントの合った帯' }] })
    // グロー・ブルーム／光源の写り込み
    const clip = new Float32Array(N); let clipN = 0
    // 主役の領域の中の白飛び（瞳のハイライト・白い服など）は光源として扱わない
    for (let i = 0; i < N; i++) if (Y[i] >= 0.96 && !est.inRegion(i % w, Math.floor(i / w))) { clip[i] = 1; clipN++ }
    if (clipN > N * 0.0008 && clipN < N * 0.15) {
      const near = boxBlur(clip, w, h, 3), farB = boxBlur(clip, w, h, 12)
      let ringL = 0, ringG = 0, ringN = 0, cxs = 0, cys = 0
      for (let i = 0; i < N; i++) { if (clip[i]) { cxs += (i % w) / w; cys += Math.floor(i / w) / h } if (farB[i] > 0.02 && near[i] === 0) { ringL += Y[i]; ringG += mag[i]; ringN++ } }
      cxs /= clipN; cys /= clipN
      if (ringN > 30) {
        ringL /= ringN; ringG /= ringN
        const meanMag = mag.reduce((a, b) => a + b, 0) / N
        if (ringL > Math.max(0.6, base.meanLuma + 0.22) && ringG < meanMag * 1.2) add({ id: 'fx-bloom', layer: 'fx', certainty: 'estimate', score: Math.min(1, (ringL - base.meanLuma) * 2),
          result: '明るい部分の周りが柔らかく光ってにじんでおり、グロー／ブルーム（光のにじみ）の表現の可能性があります。ワールドやカメラの画像処理によるものか、編集によるものかは判断できません。',
          evidence: `白飛び部分の周囲の平均輝度 ${ringL.toFixed(2)}（画面平均 ${base.meanLuma.toFixed(2)}）、周囲の輪郭の強さ ${ringG.toFixed(3)}`, shapes: [{ t: 'circle', x: r3(cxs), y: r3(cys), r: 0.08, label: '光のにじみ' }] })
        add({ id: 'fx-flare', layer: 'fx', certainty: 'estimate', score: 0.4,
          result: '画面内に強い光源（白飛びした明るい部分）が写っています。レンズフレア・光芒・にじみが出やすい状況です。光の輪や筋（フレア）が実際に写っているかは、画像を見て確認してください。',
          evidence: `白飛び ${pct(clipN / N)}、中心（${pct(cxs)}, ${pct(cys)}）`, shapes: [{ t: 'point', x: r3(cxs), y: r3(cys), label: '光源' }] })
      }
    }
    // 色収差：無彩色の境目に出る色のにじみ（周辺部）
    let ca = 0, caT = 0
    for (let y = 4; y < h - 4; y++) for (let x = 4; x < w - 4; x++) {
      const i = y * w + x
      if (mag[i] < 0.35 || Math.hypot(x - ccx, y - ccy) / hd < 0.5) continue
      const m = mag[i], ux = gxA[i] / m, uy = gyA[i] / m
      const a = Math.round(y + uy * 3) * w + Math.round(x + ux * 3), b = Math.round(y - uy * 3) * w + Math.round(x - ux * 3)
      if (S[a] > 0.15 || S[b] > 0.15) continue
      caT++
      const hh = Hh[i]
      if (S[i] > 0.28 && ((hh > 250 && hh < 330) || (hh > 80 && hh < 170) || hh < 20 || (hh > 170 && hh < 210))) ca++
    }
    if (caT > 120 && ca / caT > 0.14) add({ id: 'fx-ca', layer: 'fx', certainty: 'estimate', score: Math.min(1, (ca / caT) * 3),
      result: '画面の周辺で、白黒の境目に紫・緑などの色のにじみが見られます。色収差（またはそれを模したエフェクト）の可能性があります。',
      evidence: `周辺部の無彩色の境目 ${caT}か所のうち、色づいたもの ${pct(ca / caT)}`, shapes: [{ t: 'circle', x: 0.5, y: 0.5, r: 0.5, label: '周辺部' }] })
    // モーションブラー：ぼけたセルの輪郭が同じ向きにそろう
    const coh: { a: number; i: number }[] = []
    let textured = 0
    for (let i = 0; i < C; i++) {
      if (cellSharp[i] === null) continue
      textured++
      const jxx = cJxx[i], jyy = cJyy[i], jxy = cJxy[i], tr = jxx + jyy
      if (tr < 1e-6) continue
      const c = Math.sqrt((jxx - jyy) ** 2 + 4 * jxy * jxy) / tr
      if (c > 0.78) coh.push({ a: ((0.5 * Math.atan2(2 * jxy, jxx - jyy)) * 180) / Math.PI, i })
    }
    const sharpMed = median(cellSharp.filter((v) => v !== null) as number[])
    if (coh.length > textured * 0.35 && textured > 30 && base.lineStrength < 0.3) {
      const ref = median(coh.map((c) => (c.a + 180) % 180))
      const same = coh.filter((c) => hueDist(((c.a + 180) % 180) * 2, ref * 2) < 30 && (cellSharp[c.i] as number) < sharpMed * 1.05)
      if (same.length > textured * 0.3) add({ id: 'fx-motion', layer: 'fx', certainty: 'estimate', score: same.length / textured,
        result: `画面の多くの部分で、ぼけが同じ方向（約${Math.round((ref + 90) % 180)}°）に流れています。モーションブラー（動きによるぶれ・流し撮り風）の可能性があります。`,
        evidence: `方向のそろったぼけたセル ${same.length}／テクスチャのあるセル ${textured}`, shapes: [{ t: 'cells', mask: Array.from({ length: C }, (_, i) => (same.some((s) => s.i === i) ? '1' : '0')).join(''), label: '流れている部分' }] })
    }
    // ソフトフォーカス：主役もふくめて全体が柔らかい＋明るい部分のにじみ
    const allSharp = cellSharp.filter((v) => v !== null) as number[]
    const maxSharp = allSharp.length ? [...allSharp].sort((a, b) => b - a)[Math.floor(allSharp.length * 0.1)] : 0
    if (allSharp.length > 20 && maxSharp < 0.4 && (blurRatio === null || blurRatio < 1.5)) add({ id: 'fx-softfocus', layer: 'fx', certainty: 'estimate', score: 0.5,
      result: '主役をふくめて画面全体の輪郭が柔らかく、ソフトフォーカス（ふんわりとにじませた表現）の可能性があります。単にピントが合っていない場合もあります。',
      evidence: `最もシャープな部分（上位10%）でもシャープさ ${maxSharp.toFixed(2)}（0〜1）`, shapes: [] })
    // 反射・ミラー：上下対称
    let bestR = 0, bestAxis = 0.5
    const RGH = 32, RGW = 32
    const rg = new Float32Array(RGW * RGH), rgn = new Float32Array(RGW * RGH), re = new Float32Array(RGW * RGH)
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const k = Math.min(RGH - 1, Math.floor((y / h) * RGH)) * RGW + Math.min(RGW - 1, Math.floor((x / w) * RGW)); rg[k] += Y[y * w + x]; re[k] += mag[y * w + x]; rgn[k]++ }
    for (let k = 0; k < rg.length; k++) { rg[k] /= rgn[k] || 1; re[k] /= rgn[k] || 1 }
    // 行ごとの平均を引き、上下方向のなだらかな明るさの変化（空のグラデーションなど）で一致しないようにする
    for (let y = 0; y < RGH; y++) { let m = 0, me = 0; for (let x = 0; x < RGW; x++) { m += rg[y * RGW + x]; me += re[y * RGW + x] } m /= RGW; me /= RGW; for (let x = 0; x < RGW; x++) { rg[y * RGW + x] -= m; re[y * RGW + x] -= me } }
    // 列ごとの平均も引く：縦に長い物（立っている人物・柱・木）は、上下で同じ列が明るい／暗いだけで一致してしまうため。
    // 映り込みなら、列の中の上下の並び（建物の上端・人物の頭と足など）が反転して一致する
    for (let x = 0; x < RGW; x++) { let m = 0; for (let y = 0; y < RGH; y++) m += rg[y * RGW + x]; m /= RGH; for (let y = 0; y < RGH; y++) rg[y * RGW + x] -= m }
    // 上下だけでなく左右にも対称な画像（放射状・格子など）は、映り込みではなく対称な構図とみなす
    const LA: number[] = [], LB: number[] = []
    for (let y = 0; y < RGH; y++) for (let x = 0; x < RGW / 2; x++) { LA.push(re[y * RGW + x]); LB.push(re[y * RGW + RGW - 1 - x]) }
    const lrSym = F.some((f) => f.id === 'comp-symmetry') || corr(LA, LB) > 0.6
    for (let ax = 11; ax <= 22 && !lrSym; ax++) {
      const n = Math.min(ax, RGH - ax); if (n < 8) continue
      const A: number[] = [], B: number[] = [], EA: number[] = [], EB: number[] = []
      for (let k = 0; k < n; k++) for (let x = 0; x < RGW; x++) { A.push(rg[(ax - 1 - k) * RGW + x]); B.push(rg[(ax + k) * RGW + x]); EA.push(re[(ax - 1 - k) * RGW + x]); EB.push(re[(ax + k) * RGW + x]) }
      // 反射は暗く・ぼけることが多いので、列ごとの形の一致を重視する
      const cl = corr(A, B), ce = corr(EA, EB), c = Math.min(cl, ce) * 0.5 + (cl + ce) * 0.25
      if (c > bestR) {
        // 同じ模様の繰り返し（タイル・格子など）は、反転しなくても一致する。平行移動でも一致するなら映り込みとはみなさない
        const T: number[] = [], U: number[] = []
        for (let k = 0; k < n; k++) for (let x = 0; x < RGW; x++) { T.push(re[(ax - n + k) * RGW + x]); U.push(re[(ax + k) * RGW + x]) }
        const tr = corr(T, U)
        Object.assign(debugInfo, { reflL: cl, reflE: ce, reflT: tr })
        if (tr < ce - 0.15) { bestR = c; bestAxis = ax / RGH }
      }
    }
    if (bestR > 0.66) add({ id: 'fx-reflection', layer: 'fx', certainty: bestR > 0.78 ? 'high' : 'estimate', score: bestR,
      result: `画面の上下が、高さ約${pct(bestAxis)}の線を境に鏡に映したように似ています。水面・床・ミラーなどへの映り込み（リフレクション）を使った表現の可能性があります。`,
      evidence: `上下反転したときの一致度 ${bestR.toFixed(2)}（明暗と輪郭の平均）`, shapes: [{ t: 'line', x1: 0, y1: r3(bestAxis), x2: 1, y2: r3(bestAxis), dash: true, label: '映り込みの境目（推定）' }] })
    if (!illust) unknown.push({ id: 'fx-gimmick', why: '使用したカメラ・ギミックの名前、長時間露光や多重露光を実際に使ったかどうかは、完成画像からは確定できません。' })
  }

  // ======================================================== H. イラスト技法
  if (want('illust')) {
    let ringL = 0, ringN = 0, inL = 0, inN = 0
    for (let i = 0; i < C; i++) { if (inSubj[i]) { inL += cellL[i]; inN++ } else if (nearBox(i, 1)) { ringL += cellL[i]; ringN++ } }
    inL /= Math.max(1, inN); ringL /= Math.max(1, ringN)
    const sep = Math.abs(inL - ringL)
    if (sep > 0.18) add({ id: 'il-silhouette', layer: 'illust', certainty: sep > 0.3 ? 'high' : 'estimate', score: Math.min(1, sep * 2.5),
      result: `主役と背景の明るさがはっきり違い（差 ${pct(sep)}）、形（シルエット）が読み取りやすい画面です。`,
      evidence: `主役の中心領域 ${inL.toFixed(2)}・すぐ外側 ${ringL.toFixed(2)}`, shapes: [{ t: 'cells', mask: Array.from(inSubj, (v) => (v ? '1' : '0')).join(''), label: 'シルエット' }] })
    let dk = 0, md = 0, lt = 0
    for (let i = 0; i < N; i++) { if (Y[i] < 0.33) dk++; else if (Y[i] > 0.66) lt++; else md++ }
    const tone: [number, number, number] = [dk / N, md / N, lt / N]
    const domT = Math.max(...tone)
    add({ id: 'il-value', layer: 'illust', certainty: 'high', score: domT,
      result: `明暗を3段階に分けると、暗 ${pct(tone[0])}・中 ${pct(tone[1])}・明 ${pct(tone[2])} です。${domT > 0.5 ? `「${['暗', '中', '明'][tone.indexOf(domT)]}」が画面の大半を占め、明暗の設計がはっきりしています。` : '3つの明るさが比較的均等で、明暗の主役が決まりにくい配分です。'}`,
      evidence: '輝度 0.33 / 0.66 で3階調に分けた面積比（3階調表示で確認できます）', shapes: [] })
    const meanMag = cellG.reduce((a, b) => a + b, 0) / C
    if (meanMag < 0.1 && base.colorGroups <= 3) add({ id: 'il-simplify', layer: 'illust', certainty: 'estimate', score: 1 - meanMag * 6,
      result: '細かい模様や輪郭が少なく、色も少数にまとまっており、形と情報量が整理された（単純化された）画面です。',
      evidence: `平均の輪郭の強さ ${meanMag.toFixed(3)}、色の系統 約${base.colorGroups}`, shapes: [] })
    let gi = 0, gin = 0, go = 0, gon = 0
    for (let i = 0; i < C; i++) { if (inBox(i)) { gi += cellG[i]; gin++ } else { go += cellG[i]; gon++ } }
    const dens = gon && gin ? gi / gin / Math.max(1e-6, go / gon) : 1
    if (dens > 1.5) add({ id: 'il-density', layer: 'illust', certainty: dens > 2.2 ? 'high' : 'estimate', score: Math.min(1, dens / 3),
      result: `主役の周辺に細部（輪郭）が集まり、周囲は情報が少なめです（密度の差 ${dens > 10 ? '10倍以上' : `約${dens.toFixed(1)}倍`}）。密度のコントロールで主役を目立たせています。`,
      evidence: '主役の領域と周囲の、セルごとの平均エッジ強度の比', shapes: [{ t: 'cells', mask: cellG.map((g) => (g > meanG * 1.4 ? '1' : '0')).join(''), label: '情報が密な部分' }] })
    const second = (() => { const o = [...sal].map((v, i) => ({ v, i })).sort((a, b) => b.v - a.v); return o.find((p) => Math.hypot((p.i % GW) - (pk % GW), Math.floor(p.i / GW) - Math.floor(pk / GW)) > 5)?.v ?? 0 })()
    if (second < 0.65 && focalContrast > 1.05) add({ id: 'il-focal', layer: 'illust', certainty: second < 0.45 ? 'high' : 'estimate', score: 1 - second,
      result: '目を引く場所が1か所にはっきり決まっており、フォーカルポイント（画面の焦点）が明確です。2番目に目立つ場所とは十分な差があります。',
      evidence: `2番目に目立つ場所の注目度 ${second.toFixed(2)}（最大 1.00）`, shapes: [focusShape] })
    // 画面の流れ（ラインオブアクション）：主役の領域の主な輪郭の向き
    let jxx = 0, jyy = 0, jxy = 0
    for (let i = 0; i < C; i++) if (inBox(i)) { jxx += cJxx[i]; jyy += cJyy[i]; jxy += cJxy[i] }
    const tr = jxx + jyy
    if (tr > 0) {
      const coh = Math.sqrt((jxx - jyy) ** 2 + 4 * jxy * jxy) / tr
      const gAng = (0.5 * Math.atan2(2 * jxy, jxx - jyy) * 180) / Math.PI
      const flow = (gAng + 90 + 180) % 180 // 線の向き
      if (coh > 0.3 && ((flow > 20 && flow < 70) || (flow > 110 && flow < 160))) {
        const rad = (flow * Math.PI) / 180, L = Math.max(subject.w, subject.h) * 0.6
        add({ id: 'il-flow', layer: 'illust', certainty: 'estimate', score: coh,
          result: '主役の領域の輪郭が斜めの一方向にそろっており、ポーズや形の流れ（ラインオブアクション）が斜めに通っている可能性があります。ポーズそのものは認識していません。',
          evidence: `主役の領域の輪郭の向き 約${Math.round(flow)}°、方向のそろい具合 ${coh.toFixed(2)}`, shapes: [{ t: 'arrow', x1: r3(focus.x - (Math.cos(rad) * L) / 2), y1: r3(focus.y - ((Math.sin(rad) * L) / 2) * aspect), x2: r3(focus.x + (Math.cos(rad) * L) / 2), y2: r3(focus.y + ((Math.sin(rad) * L) / 2) * aspect), label: '流れ' }] })
      }
    }
    if (illust) {
      // 主線：左右（または上下）2px 先より明らかに暗い、細い暗い線の画素
      const lineCell = new Float64Array(C)
      const lm = new Uint8Array(N)
      for (let y = 2; y < h - 2; y++) for (let x = 2; x < w - 2; x++) {
        const i = y * w + x, v = Y[i]
        if (v > 0.5) continue
        // 線の幅は 1〜4px 程度を想定し、2px 先と 3px 先の両方で確かめる
        const dh = Math.max(Math.min(Y[i - 2], Y[i + 2]), x > 2 && x < w - 3 ? Math.min(Y[i - 3], Y[i + 3]) : 0) - v
        const dv = Math.max(Math.min(Y[i - 2 * w], Y[i + 2 * w]), y > 2 && y < h - 3 ? Math.min(Y[i - 3 * w], Y[i + 3 * w]) : 0) - v
        if (Math.max(dh, dv) > 0.2) lm[i] = 1
      }
      // 細長くつながったものだけを線とみなす（点や小さな模様は除く）：長さ 15px 以上・平均の太さ 3.5px 以下
      let lineN = 0
      const stack: number[] = [], comp: number[] = []
      for (let s0 = 0; s0 < N; s0++) {
        if (lm[s0] !== 1) continue
        lm[s0] = 2; stack.push(s0); comp.length = 0
        let x0 = w, x1 = 0, y0 = h, y1 = 0
        while (stack.length) {
          const i = stack.pop()!, x = i % w, y = (i - x) / w
          comp.push(i); if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y
          for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const j = i + dy * w + dx; if (j >= 0 && j < N && lm[j] === 1) { lm[j] = 2; stack.push(j) } }
        }
        const ext = Math.max(x1 - x0, y1 - y0) + 1
        if (ext >= 15 && comp.length / ext <= 3.5) for (const i of comp) { lineN++; const x = i % w; lineCell[cell(x, (i - x) / w)]++ }
      }
      const lineFrac = lineN / N
      const lineCells = Array.from(lineCell, (v, i) => v / Math.max(1, cN[i]))
      const lineSpread = lineCells.filter((v) => v > 0.03).length / C
      if (lineFrac > 0.004 && lineSpread > 0.04) add({ id: 'il-lineart', layer: 'illust', certainty: lineFrac > 0.015 ? 'high' : 'estimate', score: Math.min(1, lineFrac * 60),
        result: `形の輪郭が暗い細い線（主線）でなぞられています（線の画素 ${(lineFrac * 100).toFixed(1)}%、画面の ${pct(lineSpread)} の区画に分布）。線画のあるイラストに近い画面です。`,
        evidence: `両側（2〜3px 先）より 0.2 以上暗く、長さ 15px 以上の細長い線の画素の割合 ${(lineFrac * 100).toFixed(1)}%、線を含む区画 ${pct(lineSpread)}`,
        shapes: [{ t: 'cells', mask: lineCells.map((v) => (v > 0.03 ? '1' : '0')).join(''), label: '主線' }] })
      // 塗り方：主役の範囲で、平らな面・なだらかな変化（グラデーション）・くっきりした境目の割合
      let flat = 0, soft = 0, hard = 0
      for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
        if (!inBox(cell(x, y))) continue
        const m = mag[y * w + x]
        if (m < 0.025) flat++; else if (m < 0.25) soft++; else hard++
      }
      const tot = flat + soft + hard
      if (tot > 500) {
        const fF = flat / tot, fS = soft / tot
        if (fF > 0.6 && fS < 0.2) add({ id: 'il-shading', layer: 'illust', certainty: fF > 0.75 && fS < 0.12 ? 'high' : 'estimate', score: fF,
          result: `主役の範囲は平らに塗られた面が多く（${pct(fF)}）、なだらかな色の変化は少なめ（${pct(fS)}）です。くっきりした境目で明暗を塗り分ける「アニメ塗り（セル塗り）」に近い塗り方です。`,
          evidence: `主役の範囲の画素：平ら ${pct(fF)}・なだらか ${pct(fS)}・くっきりした境目 ${pct(hard / tot)}`, shapes: [subjRect] })
        else if (fS > 0.4) add({ id: 'il-shading', layer: 'illust', certainty: fS > 0.55 ? 'high' : 'estimate', score: fS,
          result: `主役の範囲は、なだらかな色・明るさの変化（グラデーション）が多い（${pct(fS)}）塗り方です。厚塗り・ブラシ塗りなど、面の丸みや空気感を出す塗りに近い画面です。`,
          evidence: `主役の範囲の画素：平ら ${pct(fF)}・なだらか ${pct(fS)}・くっきりした境目 ${pct(hard / tot)}`, shapes: [subjRect] })
      }
    }
    unknown.push({ id: 'pose', why: 'ポーズ（体の向き・手足の形・表情）は人物を認識していないため自動判定していません。カードの確認ポイントを見ながら目で確認してください。' })
  }

  // ======================================================== 全体の雰囲気
  if (want('mood')) {
    const words: string[] = []
    const warm = base.warmRatio > 0.6, cool = base.coolRatio > 0.6
    if (base.key === 'ローキー') words.push(...(cool ? ['静か', 'ミステリアス', '夜'] : warm ? ['ノスタルジック', 'ドラマチック'] : ['重厚', '緊張感']))
    else if (base.key === 'ハイキー') words.push(...(base.satMean < 0.25 ? ['柔らかい', '儚い', '透明感'] : ['明るい', '爽やか']))
    else words.push(warm ? 'あたたかい' : cool ? '涼しい' : '自然')
    if (base.satMean > 0.45) words.push('ポップ', '元気')
    if (base.satMean < 0.15) words.push('落ち着いた')
    if (base.harmony === '補色') words.push('印象的なコントラスト')
    if (F.some((f) => f.id === 'fx-vignette')) words.push('映画的')
    if (F.some((f) => f.id === 'comp-negative')) words.push('余韻')
    if (F.some((f) => f.id === 'light-back' || f.id === 'light-rim')) words.push('幻想的')
    if (F.some((f) => f.id === 'cam-low')) words.push('力強い')
    if (F.some((f) => f.id === 'cam-dutch')) words.push('不安定・動き')
    const uniq = [...new Set(words)].slice(0, 6)
    add({ id: 'mood-overall', layer: 'mood', certainty: 'estimate', score: 0.5,
      result: `明るさ（${base.key}）・色温度・彩度・構図の特徴から、「${uniq.join('・')}」といった雰囲気が感じられやすい画面です。印象は見る人によって異なります。`,
      evidence: `平均輝度 ${base.meanLuma.toFixed(2)}・暖色 ${pct(base.warmRatio)}・寒色 ${pct(base.coolRatio)}・彩度 ${base.satMean.toFixed(2)}・配色 ${base.harmony}`, shapes: [] })
    if (!illust) unknown.push({ id: 'world', why: '撮影したワールドや時間設定は、画像からは特定できません。' })
  }

  if (illust) for (const f of F) {
    const t = ILLUST_READING[f.id]
    if (!t) continue
    f.result = t
    if (f.certainty === 'high' && !(f.id === 'fx-fisheye')) f.certainty = 'estimate'
  }

  let tdk = 0, tlt = 0
  for (let i = 0; i < N; i++) { if (Y[i] < 0.33) tdk++; else if (Y[i] > 0.66) tlt++ }
  return {
    v: 1, w, h, findings: F, unknown, palette,
    depth: depthArr.join(''), saliency: sal.map((v) => r2(v)), subject: { x: r3(subject.x), y: r3(subject.y), w: r3(subject.w), h: r3(subject.h) }, focus: { x: r3(focus.x), y: r3(focus.y) },
    stats: {
      meanLuma: r3(base.meanLuma), contrast: r3(base.stdLuma), clipHigh: r3(base.clipHigh), clipLow: r3(base.clipLow), tilt: base.tilt, key: base.key,
      warm: r3(base.warmRatio), cool: r3(base.coolRatio), sat: r3(base.satMean), tone: [r3(tdk / N), r3(1 - tdk / N - tlt / N), r3(tlt / N)], harmony: base.harmony, colorGroups: base.colorGroups,
      blurRatio: blurRatio === null ? null : r2(blurRatio), vp: vp ? { x: r3(vp.x), y: r3(vp.y) } : null, aspect: r3(aspect), clutter: r2(base.borderClutter),
    },
  }
}

/** イラストのときの読み替え：レンズ・カメラ由来の所見を「そう見える描き方」として説明する */
const ILLUST_READING: Record<string, string> = {
  'cam-wide': '線が1点に強く集まる遠近の描き方で、広角レンズで撮ったような迫力のあるパースに近い画面です。',
  'cam-tele': '遠近（線の集まり）が弱く背景がぼかして描かれており、望遠レンズで撮ったような圧縮感のある描き方に近い画面です。',
  'depth-bokeh': '主役がくっきり、背景がぼかして描かれています。写真のボケ（浅い被写界深度）を取り入れた描写に近い画面です。',
  'depth-deep': '手前から奥まで同じくらいくっきり描かれており、写真のパンフォーカスのように全体を見せる描き方です。',
  'fx-vignette': '画面の周辺が暗く描かれて（または加工されて）おり、周辺減光のように中央へ視線を集める処理に近い画面です。',
  'fx-fisheye': '画面が円形に描かれており、円周魚眼のような見せ方を取り入れた可能性があります。',
  'fx-ca': '輪郭に赤・青などの色ずれがあり、色収差を模した色ずれの加工・描写の可能性があります。',
  'fx-motion': '一方向に流れるような筆致・ぼかしがあり、写真のぶれ（モーションブラー）を取り入れた動きの表現の可能性があります。',
  'fx-softfocus': '全体の輪郭が柔らかくにじんでおり、ソフトフォーカスのような柔らかい描写・加工の可能性があります。',
  'fx-flare': '強い光の周りに光の輪や筋が描かれており、レンズフレアを取り入れた光の演出の可能性があります。',
  'fx-tiltshift': '画面の上下がぼかされ、中央の帯だけがくっきりしています。ティルトシフト（ミニチュア風）の描写の可能性があります。',
}

export const angleOf = (d: Decomposition): 'low' | 'high' | 'eye' | null =>
  d.findings.some((f) => f.id === 'cam-low') ? 'low' : d.findings.some((f) => f.id === 'cam-high') ? 'high' : d.findings.some((f) => f.id === 'cam-eye') ? 'eye' : null
