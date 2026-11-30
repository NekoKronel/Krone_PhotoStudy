// 写真の画像分析（Phase 5）。すべてブラウザ内の canvas で計算し、画像を外部へ送らない。
// AIによる理解ではなく、明暗・色・エッジ・コントラストに基づく「目安」の推定である。

export interface Cluster { rgb: [number, number, number]; share: number; h: number; s: number; v: number }
export interface Analysis {
  width: number; height: number
  histogram: number[] // 輝度 64 ビン（0..1 に正規化）
  meanLuma: number; stdLuma: number
  clipHigh: number; clipLow: number // 割合 0..1
  key: 'ハイキー' | 'ローキー' | '中間'
  satMean: number
  warmRatio: number; coolRatio: number // 有彩色ピクセル中の割合
  clusters: Cluster[] // 面積の大きい順
  colorGroups: number // 実質的な色の系統数
  harmony: '類似色' | '補色' | '多色' | '無彩色中心'
  accent?: Cluster
  tilt: number | null // 推定される水平の傾き（度）。十分な直線がなければ null
  lineStrength: number // 水平・垂直の直線の強さ 0..1
  focus: { x: number; y: number; strength: number } // 視線が集まりやすい位置（0..1）
  focusZone: '三分割の交点付近' | '中央付近' | '端寄り' | 'その他'
  borderClutter: number // 周辺部と中央部のエッジ密度比
  focalContrast: number // 視線の集まる場所の局所コントラスト（全体比）
  saliencyGrid: number[] // GW×GH（0..1）
}
export const GW = 24, GH = 16

const luma = (r: number, g: number, b: number) => (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255
export function rgbToHsv(r: number, g: number, b: number) {
  r /= 255; g /= 255; b /= 255
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn
  let h = 0
  if (d) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4
  h = (h * 60 + 360) % 360
  return { h, s: mx ? d / mx : 0, v: mx }
}
export const hueDist = (a: number, b: number) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d }
const isWarm = (h: number) => h < 70 || h >= 320
const isCool = (h: number) => h >= 160 && h < 280

export async function loadImageData(src: string, max = 480): Promise<ImageData> {
  const img = new Image()
  img.crossOrigin = 'anonymous'
  img.referrerPolicy = 'no-referrer'
  await new Promise<void>((res, rej) => { img.onload = () => res(); img.onerror = () => rej(new Error('画像を読み込めませんでした（外部URLの画像は分析できない場合があります）')); img.src = src })
  const k = Math.min(1, max / Math.max(img.width, img.height))
  const c = document.createElement('canvas')
  c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k))
  const ctx = c.getContext('2d', { willReadFrequently: true })!
  ctx.drawImage(img, 0, 0, c.width, c.height)
  try { return ctx.getImageData(0, 0, c.width, c.height) } catch { throw new Error('この画像は外部サイトの設定により分析できません。ファイルとして追加すると分析できます。') }
}

function kmeans(px: [number, number, number][], k: number, iters = 10) {
  // 初期値：最遠点法（決定的）。小さくても目立つ色（アクセント）を取りこぼさない
  const meanC = px.reduce((m, p) => [m[0] + p[0] / px.length, m[1] + p[1] / px.length, m[2] + p[2] / px.length], [0, 0, 0])
  let cents: [number, number, number][] = [px.reduce((best, p) => (Math.hypot(p[0] - meanC[0], p[1] - meanC[1], p[2] - meanC[2]) < Math.hypot(best[0] - meanC[0], best[1] - meanC[1], best[2] - meanC[2]) ? p : best))]
  while (cents.length < k) {
    let far = px[0], fd = -1
    for (const p of px) { const dmin = Math.min(...cents.map((c) => (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 + (p[2] - c[2]) ** 2)); if (dmin > fd) { fd = dmin; far = p } }
    if (fd <= 0) break
    cents.push([...far] as [number, number, number])
  }
  let assign = new Array(px.length).fill(0)
  for (let it = 0; it < iters; it++) {
    assign = px.map((p) => { let bi = 0, bd = Infinity; cents.forEach((c, i) => { const d = (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 + (p[2] - c[2]) ** 2; if (d < bd) { bd = d; bi = i } }); return bi })
    const sums = cents.map(() => [0, 0, 0, 0])
    px.forEach((p, i) => { const s = sums[assign[i]]; s[0] += p[0]; s[1] += p[1]; s[2] += p[2]; s[3]++ })
    cents = sums.map((s, i) => (s[3] ? [s[0] / s[3], s[1] / s[3], s[2] / s[3]] : cents[i]) as [number, number, number])
  }
  const counts = cents.map((_, i) => assign.filter((a) => a === i).length)
  return cents.map((c, i) => ({ c, n: counts[i] })).filter((x) => x.n > 0)
}

export function analyzePixels(data: ImageData): Analysis {
  const { width: w, height: h, data: d } = data
  const N = w * h
  const Y = new Float32Array(N)
  const hist = new Array(64).fill(0)
  let sum = 0, sum2 = 0, hi = 0, lo = 0, satSum = 0, warm = 0, cool = 0, colored = 0
  const samples: [number, number, number][] = []
  const step = Math.max(1, Math.floor(N / 4000))
  for (let i = 0; i < N; i++) {
    const r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2]
    const y = luma(r, g, b); Y[i] = y
    sum += y; sum2 += y * y; hist[Math.min(63, Math.floor(y * 64))]++
    if (y >= 0.98) hi++; if (y <= 0.02) lo++
    const hsv = rgbToHsv(r, g, b); satSum += hsv.s
    if (hsv.s > 0.2 && hsv.v > 0.15) { colored++; if (isWarm(hsv.h)) warm++; else if (isCool(hsv.h)) cool++ }
    if (i % step === 0) samples.push([r, g, b])
  }
  const mean = sum / N, std = Math.sqrt(Math.max(0, sum2 / N - mean * mean))
  const hmax = Math.max(...hist)

  // 色のクラスタ
  const raw = kmeans(samples, 6)
  // 近い色はまとめる
  const merged: { c: [number, number, number]; n: number }[] = []
  raw.sort((a, b) => b.n - a.n).forEach((x) => {
    const m = merged.find((y) => Math.hypot(x.c[0] - y.c[0], x.c[1] - y.c[1], x.c[2] - y.c[2]) < 38)
    if (m) { const t = m.n + x.n; m.c = m.c.map((v, i) => (v * m.n + x.c[i] * x.n) / t) as [number, number, number]; m.n = t } else merged.push({ ...x, c: [...x.c] as [number, number, number] })
  })
  const total = merged.reduce((a, x) => a + x.n, 0)
  const clusters: Cluster[] = merged.map((x) => { const hsv = rgbToHsv(...x.c); return { rgb: x.c.map(Math.round) as [number, number, number], share: x.n / total, ...hsv } }).sort((a, b) => b.share - a.share)
  const chroma = clusters.filter((c) => c.s > 0.22 && c.v > 0.18 && c.share > 0.04)
  // 色相のグループ数（40°以内は同系統）
  const hueGroups: number[] = []
  chroma.forEach((c) => { if (!hueGroups.some((g) => hueDist(g, c.h) < 40)) hueGroups.push(c.h) })
  const colorGroups = hueGroups.length + (clusters.some((c) => c.s <= 0.22 && c.share > 0.15) ? 1 : 0)
  let harmony: Analysis['harmony'] = '無彩色中心'
  if (chroma.length) {
    let maxD = 0
    for (const a of chroma) for (const b of chroma) maxD = Math.max(maxD, hueDist(a.h, b.h))
    harmony = maxD < 60 ? '類似色' : chroma.some((a) => chroma.some((b) => Math.abs(hueDist(a.h, b.h) - 180) < 35)) ? '補色' : '多色'
  }
  const dom = clusters[0]
  const accent = clusters.find((c) => c !== dom && c.share < 0.12 && c.share > 0.004 && c.s > 0.45 && c.v > 0.4 && hueDist(c.h, dom.h) > 60)

  // エッジ（Sobel）
  const mag = new Float32Array(N)
  let magSum = 0
  const hPts: number[] = [], vPts: number[] = [] // 水平寄り・垂直寄りのエッジ点（x,y の組）
  let lineSum = 0
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x
    const gx = Y[i - w + 1] + 2 * Y[i + 1] + Y[i + w + 1] - Y[i - w - 1] - 2 * Y[i - 1] - Y[i + w - 1]
    const gy = Y[i + w - 1] + 2 * Y[i + w] + Y[i + w + 1] - Y[i - w - 1] - 2 * Y[i - w] - Y[i - w + 1]
    const m = Math.hypot(gx, gy); mag[i] = m; magSum += m
    if (m < 0.35) continue
    if (Math.abs(gy) > Math.abs(gx) * 2.5) { hPts.push(x, y); lineSum += m } // 勾配がほぼ縦＝水平線
    else if (Math.abs(gx) > Math.abs(gy) * 2.5) { vPts.push(x, y); lineSum += m } // 垂直線
  }
  // 傾きの推定：候補角ごとにエッジ点を投影し、ヒストグラムが最も鋭くなる角度を選ぶ（投影プロファイル法）
  const lineStrength = magSum ? Math.min(1, (lineSum / magSum) * 1.6) : 0
  let tilt: number | null = null
  if ((hPts.length + vPts.length) / 2 > Math.max(w, h) * 0.6) {
    const scores: number[] = []
    for (let k = -40; k <= 40; k++) {
      const tn = Math.tan(((k / 4) * Math.PI) / 180)
      const binsH = new Map<number, number>(), binsV = new Map<number, number>()
      for (let p = 0; p < hPts.length; p += 2) { const b = Math.round(hPts[p + 1] - (hPts[p] - w / 2) * tn); binsH.set(b, (binsH.get(b) ?? 0) + 1) }
      for (let p = 0; p < vPts.length; p += 2) { const b = Math.round(vPts[p] + (vPts[p + 1] - h / 2) * tn); binsV.set(b, (binsV.get(b) ?? 0) + 1) }
      let sc = 0; binsH.forEach((c) => { sc += c * c }); binsV.forEach((c) => { sc += c * c })
      scores.push(sc)
    }
    const best = Math.max(...scores)
    const flat = scores.reduce((a, b) => a + b, 0) / scores.length
    // ピークが平均より十分鋭いときだけ採用。同点が続く場合はその中央を取る
    if (best > flat * 1.3) {
      const idx = scores.map((v, i) => (v >= best * 0.999 ? i : -1)).filter((i) => i >= 0)
      tilt = (idx[Math.floor(idx.length / 2)] - 40) / 4
    }
  }

  // 顕著性（簡易）：セルの平均色と全セルとの色差を距離で重み付け＋エッジ密度
  const cells = Array.from({ length: GW * GH }, () => [0, 0, 0, 0, 0]) // r,g,b,edge,n
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, cI = Math.min(GH - 1, Math.floor((y / h) * GH)) * GW + Math.min(GW - 1, Math.floor((x / w) * GW))
    const c = cells[cI]; c[0] += d[i * 4]; c[1] += d[i * 4 + 1]; c[2] += d[i * 4 + 2]; c[3] += mag[i]; c[4]++
  }
  const cm = cells.map((c) => [c[0] / c[4], c[1] / c[4], c[2] / c[4], c[3] / c[4]])
  const sal = cm.map((a, i) => {
    const ax = i % GW, ay = Math.floor(i / GW)
    let s = 0
    cm.forEach((b, j) => { if (i === j) return; const bx = j % GW, by = Math.floor(j / GW); const dd = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); s += dd * Math.exp(-((ax - bx) ** 2 + (ay - by) ** 2) / 60) })
    // 画面中央をわずかに優遇（人は中央から見始める傾向）
    const center = Math.exp(-(((ax + 0.5) / GW - 0.5) ** 2 + ((ay + 0.5) / GH - 0.5) ** 2) / 0.18)
    return s * (0.6 + 0.4 * center) * (1 + a[3] * 1.5)
  })
  const smax = Math.max(...sal), smin = Math.min(...sal)
  const saliencyGrid = sal.map((v) => (smax > smin ? (v - smin) / (smax - smin) : 0))
  const thr = [...saliencyGrid].sort((a, b) => b - a)[Math.floor(saliencyGrid.length * 0.06)]
  let fx = 0, fy = 0, fw = 0
  // 最も強いピークの周辺だけで重心を取る（離れた場所の強い要素に引っ張られないように）
  const pk = saliencyGrid.indexOf(1)
  const pkx = pk % GW, pky = Math.floor(pk / GW)
  saliencyGrid.forEach((v, i) => { const cx = i % GW, cy = Math.floor(i / GW); if (v >= thr && Math.hypot(cx - pkx, cy - pky) <= 3.2) { const wgt = v * v; fx += (cx + 0.5) / GW * wgt; fy += (cy + 0.5) / GH * wgt; fw += wgt } })
  const focus = { x: fx / fw, y: fy / fw, strength: thr }
  const anchors = [[1 / 3, 1 / 3], [2 / 3, 1 / 3], [1 / 3, 2 / 3], [2 / 3, 2 / 3]]
  const dThirds = Math.min(...anchors.map(([ax, ay]) => Math.hypot(focus.x - ax, focus.y - ay)))
  const dCenter = Math.hypot(focus.x - 0.5, focus.y - 0.5)
  const edgeDist = Math.min(focus.x, 1 - focus.x, focus.y, 1 - focus.y)
  const focusZone: Analysis['focusZone'] = edgeDist < 0.1 ? '端寄り' : dCenter < 0.1 ? '中央付近' : dThirds < 0.12 ? '三分割の交点付近' : 'その他'

  // 周辺部のごちゃつき：外側8%の帯と内側のエッジ密度比
  let bSum = 0, bN = 0, iSum = 0, iN = 0
  const bw = Math.max(2, Math.round(w * 0.08)), bh = Math.max(2, Math.round(h * 0.08))
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const m = mag[y * w + x]; if (x < bw || x >= w - bw || y < bh || y >= h - bh) { bSum += m; bN++ } else { iSum += m; iN++ } }
  const borderClutter = iSum ? (bSum / bN) / (iSum / iN) : 1

  // 視線の集まる場所の局所コントラスト
  const fxp = Math.round(focus.x * w), fyp = Math.round(focus.y * h), rad = Math.round(Math.min(w, h) * 0.12)
  let ls = 0, ls2 = 0, ln = 0
  for (let y = Math.max(0, fyp - rad); y < Math.min(h, fyp + rad); y++) for (let x = Math.max(0, fxp - rad); x < Math.min(w, fxp + rad); x++) { const v = Y[y * w + x]; ls += v; ls2 += v * v; ln++ }
  const lstd = ln ? Math.sqrt(Math.max(0, ls2 / ln - (ls / ln) ** 2)) : 0
  const focalContrast = std ? lstd / std : 0

  return {
    width: w, height: h, histogram: hist.map((v) => v / hmax), meanLuma: mean, stdLuma: std, clipHigh: hi / N, clipLow: lo / N,
    key: mean > 0.62 ? 'ハイキー' : mean < 0.33 ? 'ローキー' : '中間', satMean: satSum / N,
    warmRatio: colored ? warm / colored : 0, coolRatio: colored ? cool / colored : 0,
    clusters, colorGroups, harmony, accent, tilt, lineStrength, focus, focusZone, borderClutter, focalContrast, saliencyGrid,
  }
}

export async function analyzeImage(src: string) {
  return analyzePixels(await loadImageData(src))
}

/** 振り返りチェックリストの自動判定（推定）。判定できない項目は含めない */
export function autoChecks(a: Analysis): Record<string, { v: boolean; why: string }> {
  const out: Record<string, { v: boolean; why: string }> = {}
  if (a.tilt !== null) {
    const t = Math.abs(a.tilt)
    out['comp-horizon'] = t < 0.75 ? { v: true, why: `水平・垂直の線がほぼまっすぐ（約${a.tilt.toFixed(1)}°）` } : t <= 6 ? { v: false, why: `約${a.tilt.toFixed(1)}° の傾きを検出（意図的でなければ補正を）` } : { v: true, why: 'はっきり傾けた構図と推定' }
  }
  out['light-clip'] = a.clipHigh > 0.03 ? { v: false, why: `白飛びの可能性 ${(a.clipHigh * 100).toFixed(1)}%` } : a.clipLow > 0.2 ? { v: false, why: `黒つぶれの可能性 ${(a.clipLow * 100).toFixed(1)}%（ローキー表現なら問題なし）` } : { v: true, why: '白飛び・黒つぶれはごくわずか' }
  out['color-dominant'] = a.colorGroups <= 3 ? { v: true, why: `色は約${a.colorGroups}系統にまとまっている（${a.harmony}）` } : { v: false, why: `色が約${a.colorGroups}系統あり散らばり気味` }
  if (a.focusZone === '端寄り') out['comp-placement'] = { v: false, why: '最も目を引く場所が画面の端にある' }
  else if (a.focusZone !== 'その他') out['comp-placement'] = { v: true, why: `目を引く場所が${a.focusZone}にある` }
  if (a.borderClutter > 1.35) out['comp-edges'] = { v: false, why: `周辺部の細かさが中央の約${a.borderClutter.toFixed(1)}倍` }
  else if (a.borderClutter < 1.0) out['comp-edges'] = { v: true, why: '周辺部は中央より落ち着いている' }
  out['light-contrast'] = a.focalContrast >= 1.1 ? { v: true, why: '目を引く場所の明暗差が画面平均より大きい' } : { v: false, why: '目を引く場所の明暗差が画面平均と同程度以下' }
  if (a.accent) out['color-accent'] = { v: true, why: 'ドミナントと対比するアクセントカラーを検出' }
  return out
}
