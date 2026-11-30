// 主役（いちばん目を引く被写体）と注目点の推定。人物・顔を認識しているわけではなく、
// 次の手がかりを組み合わせた「目安」である。精度は npm run bench:decompose（合成シーン）で測る。
//  1. 色の差（周りと違う色・明るさのところは目を引く）… Lab 色空間で、近いセルほど重く比べる
//  2. 背景らしさ（画面の縁から、色の変化をほとんど越えずにたどり着ける領域は背景＝空・壁・床など）
//     … 縁のセルから「色の変化の積み重ね」（測地距離）を求める。ただし主役が接している縁
//       （胸から上の写真の下の辺など）は起点から外す。上の辺は空・天井が多いので常に起点にする
//  3. ピント（画面の一部がぼけているときは、くっきりした部分が主役になりやすい）
//  4. 白飛びした光源（太陽・照明・ボケ玉の芯）は最も目立つが主役ではないことが多いので割り引く
// 注目点は、目立つところのうち「細部が多く、肌に近い色を含むまとまり」に寄せる（人物写真では顔のあたりに相当しやすい）。
// 主役の領域は、注目点のまわりから背景でないセル・主役の色に近いセルをたどって広げる（人物なら体は顔の下に続く）。
import { GH, GW } from './analyze'

export interface SubjectInput {
  w: number; h: number
  rgba: Uint8ClampedArray
  Y: Float32Array // 輝度 0..1
  mag: Float32Array // 勾配の大きさ
  lap: Float32Array // さらにぼかしたときに失われる勾配（シャープさ）
}
export interface SubjectResult {
  /** 主役推定用の注目度（GW×GH、0..1。光源は割り引き済み） */
  sal: number[]
  /** 視線誘導用の注目度（GW×GH、0..1。光源も含む＝実際に目が向かいやすい場所） */
  attention: number[]
  subject: { x: number; y: number; w: number; h: number }
  /** 主役の領域（GW×GH の 0/1） */
  mask: Uint8Array
  /** 画素 (x, y) が主役の領域に入るか（細かいグリッドで判定） */
  inRegion: (x: number, y: number) => boolean
  focus: { x: number; y: number }
  /** 画面内の強い光源のセル（GW×GH） */
  light: boolean[]
  /** 背景から離れたセルの割合（寄りほど大きい） */
  fgFrac: number
  /** 注目点を含む肌に近い色のまとまりの大きさ（正規化。見つからなければ null） */
  skinBox: { w: number; h: number } | null
  /** 最も目立つのが光源だった */
  lightIsTop: boolean
  /** 画面の一部が大きくぼけているか（ピントの手がかりを使ったか） */
  usedFocusCue: boolean
  debug: Record<string, number>
}

// ---------------------------------------------------------------- 色
function srgbToLin(c: number) { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 }
const LIN = Array.from({ length: 256 }, (_, i) => srgbToLin(i))
function lab(r: number, g: number, b: number): [number, number, number] {
  const R = LIN[r], G = LIN[g], B = LIN[b]
  const X = (0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.9505, Yv = 0.2126 * R + 0.7152 * G + 0.0722 * B, Z = (0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.089
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116)
  const fx = f(X), fy = f(Yv), fz = f(Z)
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)]
}
/** 肌に近い色か（明るめの橙〜ピンク系で、彩度が低〜中）。アニメ調の明るい肌も含める。電灯の橙色（黄色寄り・高彩度）は除く */
function skinLike(r: number, g: number, b: number) {
  if (r < 120 || r < g || g < b * 0.75) return false
  const mx = r, mn = Math.min(g, b), s = (mx - mn) / mx
  if (s < 0.08 || s > 0.48) return false
  const h = mn === b ? 60 * ((g - b) / (mx - mn)) : 0 // 赤〜黄の範囲の色相（0..60）
  return h >= 5 && h <= 34 && r - g > 8
}

// ---------------------------------------------------------------- 小道具
function dijkstraFrom(seeds: number[], FW: number, FH: number, cost: (a: number, b: number) => number) {
  const n = FW * FH, dist = new Float64Array(n).fill(Infinity)
  // 二分ヒープ
  const heap: number[] = [], key: number[] = []
  const push = (v: number, k: number) => { heap.push(v); key.push(k); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (key[p] <= key[i]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; [key[p], key[i]] = [key[i], key[p]]; i = p } }
  const pop = () => { const v = heap[0], k = key[0]; const lv = heap.pop()!, lk = key.pop()!; if (heap.length) { heap[0] = lv; key[0] = lk; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && key[l] < key[m]) m = l; if (r < heap.length && key[r] < key[m]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; [key[m], key[i]] = [key[i], key[m]]; i = m } } return [v, k] }
  for (const s of seeds) { dist[s] = 0; push(s, 0) }
  while (heap.length) {
    const [v, k] = pop(); if (k > dist[v]) continue
    const x = v % FW, y = (v - x) / FW
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= FW || ny >= FH) continue
      const u = ny * FW + nx, nd = k + cost(v, u)
      if (nd < dist[u]) { dist[u] = nd; push(u, nd) }
    }
  }
  return dist
}
const norm01 = (a: ArrayLike<number>) => { let lo = Infinity, hi = -Infinity; for (let i = 0; i < a.length; i++) { lo = Math.min(lo, a[i]); hi = Math.max(hi, a[i]) } return Array.from(a, (v) => (hi > lo ? (v - lo) / (hi - lo) : 0)) }
const quantile = (a: number[], q: number) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.max(0, Math.floor(q * (s.length - 1))))] }

export function estimateSubject(inp: SubjectInput): SubjectResult {
  const { w, h, rgba: d, Y, mag, lap } = inp
  // 細かいグリッド（セルがほぼ正方形になるように）
  const aspect = w / h
  const FW = Math.max(12, Math.round(Math.sqrt(1600 * aspect))), FH = Math.max(12, Math.round(1600 / FW))
  const n = FW * FH
  const L = new Float64Array(n), A = new Float64Array(n), B = new Float64Array(n), cnt = new Float64Array(n)
  const edge = new Float64Array(n), skin = new Float64Array(n), clip = new Float64Array(n), lapS = new Float64Array(n), gS = new Float64Array(n), tex = new Float64Array(n)
  for (let y = 0; y < h; y++) {
    const fy = Math.min(FH - 1, Math.floor((y / h) * FH))
    for (let x = 0; x < w; x++) {
      const i = y * w + x, c = fy * FW + Math.min(FW - 1, Math.floor((x / w) * FW))
      const r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2]
      L[c] += r; A[c] += g; B[c] += b; cnt[c]++ // いったん RGB の合計をためて、あとでセルの平均色を Lab に変換する
      edge[c] += mag[i]
      if (skinLike(r, g, b)) skin[c]++
      if (Y[i] >= 0.93) clip[c]++
      if (mag[i] > 0.06) { lapS[c] += lap[i]; gS[c] += mag[i]; tex[c]++ }
    }
  }
  for (let c = 0; c < n; c++) { const k = Math.max(1, cnt[c]); const l = lab(Math.round(L[c] / k), Math.round(A[c] / k), Math.round(B[c] / k)); L[c] = l[0]; A[c] = l[1]; B[c] = l[2]; edge[c] /= k; skin[c] /= k; clip[c] /= k }
  const fx = (c: number) => ((c % FW) + 0.5) / FW, fy = (c: number) => (Math.floor(c / FW) + 0.5) / FH
  const cdist = (a: number, b: number) => Math.hypot(L[a] - L[b], A[a] - A[b], B[a] - B[b])

  // 1. 色の差（距離で重みを付けた全体比較）
  const sig = 0.22 // 画面の短辺に対する割合
  const sc = Math.min(FW, FH)
  const contrast = new Float64Array(n)
  const WT = new Float64Array(FW * FH) // 横・縦のずれ（絶対値）ごとの重み
  for (let dy = 0; dy < FH; dy++) for (let dx = 0; dx < FW; dx++) WT[dy * FW + dx] = Math.exp(-((dx * dx + dy * dy) / (sc * sc)) / (2 * sig * sig))
  for (let i = 0; i < n; i++) {
    const ix = i % FW, iy = (i - ix) / FW
    let s = 0, ws = 0
    for (let j = 0; j < n; j++) {
      if (i === j) continue
      const jx = j % FW, jy = (j - jx) / FW
      const wt = WT[Math.abs(iy - jy) * FW + Math.abs(ix - jx)]
      s += Math.sqrt((L[i] - L[j]) ** 2 + (A[i] - A[j]) ** 2 + (B[i] - B[j]) ** 2) * wt; ws += wt
    }
    contrast[i] = s / ws
  }
  const conN = norm01(contrast)

  // 2. 背景らしさ：4辺それぞれからの測地距離（小さな色の変化は無視する）
  const tau = 4
  const cost = (a: number, b: number) => Math.max(0, cdist(a, b) - tau)
  const sides = [
    Array.from({ length: FW }, (_, x) => x), // 上
    Array.from({ length: FW }, (_, x) => (FH - 1) * FW + x), // 下
    Array.from({ length: FH }, (_, y) => y * FW), // 左
    Array.from({ length: FH }, (_, y) => y * FW + FW - 1), // 右
  ]
  // 4辺それぞれから求めて、2番目に小さい値が大きい縁のセル（＝1辺からしか届かない、主役が縁に接している部分）を除き、
  // 残りの縁のセルすべてから改めて測地距離を求める（主役で分断された背景も、両側の縁から背景と判定できる）
  const geo = sides.map((s) => dijkstraFrom(s, FW, FH, cost))
  const second = (i: number) => geo.map((g) => g[i]).sort((a, b) => a - b)[1]
  const border = [...new Set(sides.flat())]
  const b2 = border.map(second)
  const seedThr = Math.max(12, quantile(b2, 0.3) * 2)
  // ただし、別の辺に同じ色の縁がある場合（主役で左右に分断された山並みなど）は背景として残す
  const sideOf = (c: number) => sides.map((sd, k) => (sd.includes(c) ? k : -1)).filter((k) => k >= 0)
  const bSides = border.map(sideOf)
  // 上の辺は常に背景として扱う（空・天井は上の辺だけに接することが多く、人物は下の辺に接することが多いため）
  const seeds = border.filter((c, k) => c < FW || b2[k] <= seedThr || border.some((o, j) => b2[j] > seedThr && !bSides[j].some((sd) => bSides[k].includes(sd)) && cdist(c, o) < 10))
  const bgDist = dijkstraFrom(seeds.length >= 4 ? seeds : border, FW, FH, cost)
  const gRef = Math.max(15, 0.6 * quantile(Array.from(bgDist), 0.99))
  const fg = Array.from(bgDist, (v) => Math.min(1, v / gRef))

  // 3. ピント：くっきりした部分ほど主役らしい（画面の一部が大きくぼけているときだけ使う）
  const sharp = Array.from({ length: n }, (_, c) => (tex[c] > cnt[c] * 0.03 && gS[c] ? lapS[c] / gS[c] : null))
  const sv = sharp.filter((v): v is number => v !== null)
  const sHi = sv.length ? quantile(sv, 0.9) : 0, sLo = sv.length ? quantile(sv, 0.3) : 0
  const usedFocusCue = sv.length > n * 0.15 && sHi > 0.25 && sLo < sHi * 0.45
  const sharpW = sharp.map((v) => (!usedFocusCue ? 1 : v === null ? 0.55 : 0.25 + 0.75 * Math.min(1, Math.max(0, (v - sLo) / Math.max(1e-6, sHi - sLo)))))

  // 4. 光源（白飛びした芯と、そのまわりの明るいにじみ）
  const meanL = L.reduce((a, b) => a + b, 0) / n
  const core = Array.from({ length: n }, (_, c) => clip[c] > 0.15 && L[c] > 75)
  const coreIdx = core.map((v, i) => (v ? i : -1)).filter((i) => i >= 0)
  const lightR = Math.max(2, sc * 0.08)
  const light = Array.from({ length: n }, (_, c) => core[c] || (L[c] > Math.max(60, meanL + 12) && coreIdx.some((j) => Math.hypot((j % FW) - (c % FW), Math.floor(j / FW) - Math.floor(c / FW)) <= lightR)))
  const lightFrac = light.filter(Boolean).length / n
  const discountLight = lightFrac > 0 && lightFrac < 0.25

  // 中央をわずかに優遇
  const center = Array.from({ length: n }, (_, c) => 0.7 + 0.3 * Math.exp(-(((fx(c) - 0.5) ** 2) + (fy(c) - 0.5) ** 2) / 0.18))
  const edgeN = norm01(edge)
  const att = Array.from({ length: n }, (_, c) => conN[c] * (0.25 + 0.75 * fg[c]) * (0.8 + 0.4 * edgeN[c]) * center[c] * sharpW[c])
  const attN = norm01(smooth(att, FW, FH))
  const sal0 = att.map((v, c) => (discountLight && light[c] ? v * 0.25 : v))
  const salF = norm01(smooth(sal0, FW, FH))

  // 目立つ中心部：ピークから、しきい値以上でつながる範囲
  const pk = salF.indexOf(1)
  const thr = Math.max(0.35, otsu(salF) * 0.9)
  const inF = new Uint8Array(n)
  const st = [pk]; inF[pk] = 1
  while (st.length) {
    const v = st.pop()!, x = v % FW, y = (v - x) / FW
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= FW || ny >= FH) continue
      const u = ny * FW + nx
      if (!inF[u] && salF[u] >= thr) { inF[u] = 1; st.push(u) }
    }
  }

  // 注目点：目立つところ（最大の0.3倍以上）の中で「細部が多く、肌に近い色を含む」ところ（人物なら顔のあたり）に寄せる。
  // 手より顔を選びやすいよう、画面の上の方をわずかに優先する
  const fScore = salF.map((v, c) => (v >= 0.3 ? v * (0.6 + 0.8 * edgeN[c]) * (1 + 2.5 * Math.min(1, skin[c] * 3) * Math.min(1, fg[c] * 2)) * (1.2 - 0.4 * fy(c)) : 0))
  const rad = Math.max(2, sc * 0.1)
  // 1セルではなく周りのまとまりで比べる（小さな手より、目や口などの細部を含む大きな顔のまとまりを選びやすくする）
  const agg = (sc0: number[]) => { const r2 = Math.max(1.5, rad * 0.5), R = Math.ceil(r2); return sc0.map((_, c) => { const x = c % FW, y = Math.floor(c / FW); let t = 0; for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= FW || ny >= FH || dx * dx + dy * dy > r2 * r2) continue; t += sc0[ny * FW + nx] } return t }) }
  const fAgg = agg(fScore)
  const fp = fAgg.indexOf(Math.max(...fAgg))
  let sx = 0, sy = 0, sw = 0
  const fMax = Math.max(...fScore.filter((_, c) => Math.hypot((c % FW) - (fp % FW), Math.floor(c / FW) - Math.floor(fp / FW)) <= rad))
  const near = (c: number) => Math.hypot((c % FW) - (fp % FW), Math.floor(c / FW) - Math.floor(fp / FW)) <= rad
  fScore.forEach((v, c) => { if (v >= fMax * 0.5 && near(c)) { const k = v * v; sx += fx(c) * k; sy += fy(c) * k; sw += k } })
  const focus = sw ? { x: sx / sw, y: sy / sw } : { x: fx(pk), y: fy(pk) }

  // 主役の領域：注目点のまわりの中心部から、背景ではない（縁から色の変化を越えないと届かない）セルや、
  // 背景より主役の色に近いセルをたどって広げる。背景の色見本＝画面の縁（主役が接している部分を除く）。
  // 広げる範囲は中心部の大きさの左右1.5倍・上3倍・下8倍まで（人物なら顔から下に体が続くため。中心部が体の途中でも顔まで届くよう上にも広げる）。光源と、ぼけた部分（画面の一部がぼけているとき）は含めない
  const coreM = Uint8Array.from({ length: n }, (_, c) => ((inF[c] || salF[c] >= thr * 0.8) && near(c) ? 1 : 0))
  coreM[fp] = 1
  let cx0 = FW, cx1 = 0, cy0 = FH, cy1 = 0
  coreM.forEach((v, c) => { if (v) { const x = c % FW, y = Math.floor(c / FW); cx0 = Math.min(cx0, x); cx1 = Math.max(cx1, x); cy0 = Math.min(cy0, y); cy1 = Math.max(cy1, y) } })
  const cW = Math.max(2, cx1 - cx0 + 1), cH = Math.max(2, cy1 - cy0 + 1)
  const reach = (c: number) => { const x = c % FW, y = Math.floor(c / FW); return x >= cx0 - cW * 1.5 && x <= cx1 + cW * 1.5 && y >= cy0 - cH * 3 && y <= cy1 + cH * 8 }
  const bgSamples = seeds.length >= 4 ? seeds : border.filter((c) => fg[c] < 0.35)
  let fgSamples = [...coreM.keys()].filter((c) => coreM[c])
  let region: Uint8Array = coreM
  const minD = (c: number, set: number[]) => { let m = Infinity; for (const j of set) { const v = cdist(c, j); if (v < m) m = v } return m }
  for (let it = 0; it < 2; it++) {
    const isFg = Array.from({ length: n }, (_, c) => {
      if (coreM[c]) return true
      if (!reach(c) || (discountLight && light[c]) || (usedFocusCue && sharpW[c] < 0.45)) return false
      if (fg[c] > 0.45) return true
      if (bgSamples.length < 4) return false
      const db = minD(c, bgSamples), df = minD(c, fgSamples)
      return df < db * 0.8 && db > 6 && fg[c] > 0.15
    })
    const r = new Uint8Array(n), q = fgSamples.filter((c) => coreM[c]); q.forEach((c) => { r[c] = 1 })
    while (q.length) {
      const v = q.pop()!, x = v % FW, y = (v - x) / FW
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= FW || ny >= FH) continue
        const u = ny * FW + nx
        if (!r[u] && isFg[u]) { r[u] = 1; q.push(u) }
      }
    }
    region = r
    // 色見本を主役の領域で更新（最大 300 個）
    const all = [...r.keys()].filter((c) => r[c])
    fgSamples = all.filter((_, k) => all.length <= 300 || k % Math.ceil(all.length / 300) === 0)
  }
  // 範囲の外接矩形（はみ出した小さな突起で大きくならないよう、行・列の 2% を切り落とす）
  const xs: number[] = [], ys: number[] = []
  region.forEach((v, c) => { if (v) { xs.push(c % FW); ys.push(Math.floor(c / FW)) } })
  xs.sort((a, b) => a - b); ys.sort((a, b) => a - b)
  const cut = (a: number[], q: number) => a[Math.min(a.length - 1, Math.max(0, Math.round(q * (a.length - 1))))]
  const x0 = cut(xs, 0.02), x1 = cut(xs, 0.98), y0 = cut(ys, 0.02), y1 = cut(ys, 0.98)
  const subject = { x: x0 / FW, y: y0 / FH, w: (x1 - x0 + 1) / FW, h: (y1 - y0 + 1) / FH }
  // 注目点を、広げた主役の領域全体で選び直す（顔が最初の中心部の外にあった場合のため）
  {
    // 領域の上の方をやや優先する（人物の顔は体より上にあるため）
    const s2 = salF.map((v, c) => (region[c] ? v * (0.6 + 0.8 * edgeN[c]) * (1 + 2.5 * Math.min(1, skin[c] * 3)) * (1.25 - 0.5 * Math.min(1, (Math.floor(c / FW) - y0) / Math.max(1, y1 - y0))) : 0))
    const a2 = agg(s2), p2 = a2.indexOf(Math.max(...a2)), m2 = Math.max(...s2.filter((_, c) => Math.hypot((c % FW) - (p2 % FW), Math.floor(c / FW) - Math.floor(p2 / FW)) <= rad))
    let ax = 0, ay = 0, aw = 0
    s2.forEach((v, c) => { if (v >= m2 * 0.5 && Math.hypot((c % FW) - (p2 % FW), Math.floor(c / FW) - Math.floor(p2 / FW)) <= rad) { const k = v * v; ax += fx(c) * k; ay += fy(c) * k; aw += k } })
    if (aw) { focus.x = ax / aw; focus.y = ay / aw }
  }

  // GW×GH へ縮める
  const down = (a: number[], mode: 'mean' | 'max') => {
    const out = new Float64Array(GW * GH), k = new Float64Array(GW * GH)
    for (let c = 0; c < n; c++) {
      const g = Math.min(GH - 1, Math.floor(fy(c) * GH)) * GW + Math.min(GW - 1, Math.floor(fx(c) * GW))
      if (mode === 'max') out[g] = Math.max(out[g], a[c]); else { out[g] += a[c]; k[g]++ }
    }
    return Array.from(out, (v, i) => (mode === 'mean' ? v / Math.max(1, k[i]) : v))
  }
  const sal = norm01(down(salF, 'mean'))
  const attention = norm01(down(attN, 'mean'))
  const maskG = down(Array.from(region), 'mean')
  const mask = Uint8Array.from(maskG, (v) => (v >= 0.4 ? 1 : 0))
  const lightG = down(light.map((v) => (v ? 1 : 0)), 'max').map((v) => v > 0)
  const topAtt = attN.indexOf(1)
  // 背景から離れた（主役側の）セルの割合。寄りの写真ほど大きい
  const fgFrac = fg.filter((v) => v > 0.5).length / n
  // 注目点を含む「肌に近い色」のまとまりの大きさ（人物なら顔や手の大きさの目安）
  let skinBox: { w: number; h: number } | null = null
  {
    const f0 = Math.min(FH - 1, Math.floor(focus.y * FH)) * FW + Math.min(FW - 1, Math.floor(focus.x * FW))
    let start = -1, best = Infinity
    for (let c = 0; c < n; c++) if (skin[c] > 0.3 && region[c]) { const dd = Math.hypot((c % FW) - (f0 % FW), Math.floor(c / FW) - Math.floor(f0 / FW)); if (dd < best) { best = dd; start = c } }
    if (start >= 0 && best <= 2) {
      const seen = new Uint8Array(n), q = [start]; seen[start] = 1
      let ax0 = FW, ax1 = 0, ay0 = FH, ay1 = 0
      while (q.length) { const v = q.pop()!, x = v % FW, y = (v - x) / FW; ax0 = Math.min(ax0, x); ax1 = Math.max(ax1, x); ay0 = Math.min(ay0, y); ay1 = Math.max(ay1, y)
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= FW || ny >= FH) continue; const u = ny * FW + nx; if (!seen[u] && skin[u] > 0.25 && region[u]) { seen[u] = 1; q.push(u) } } }
      // 画面の縁に接するまとまりは、肌ではなく壁や空の色の可能性が高いので使わない
      if (ax0 > 0 && ay0 > 0 && ax1 < FW - 1 && ay1 < FH - 1) skinBox = { w: (ax1 - ax0 + 1) / FW, h: (ay1 - ay0 + 1) / FH }
    }
  }
  return {
    sal, attention, subject, mask, focus, light: lightG, fgFrac, skinBox,
    inRegion: (x, y) => region[Math.min(FH - 1, Math.max(0, Math.floor((y / h) * FH))) * FW + Math.min(FW - 1, Math.max(0, Math.floor((x / w) * FW)))] === 1, lightIsTop: discountLight && light[topAtt], usedFocusCue,
    debug: { FW, FH, thr, sHi, sLo, lightFrac, focusCue: usedFocusCue ? 1 : 0 },
  }
}

function smooth(a: number[], FW: number, FH: number) {
  const out = new Array(a.length).fill(0)
  for (let y = 0; y < FH; y++) for (let x = 0; x < FW; x++) {
    let s = 0, k = 0
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= FW || ny >= FH) continue; const wt = dx || dy ? 1 : 2; s += a[ny * FW + nx] * wt; k += wt }
    out[y * FW + x] = s / k
  }
  return out
}
/** 大津の方法による 0..1 の値のしきい値 */
function otsu(a: number[]) {
  const bins = new Array(64).fill(0)
  for (const v of a) bins[Math.min(63, Math.floor(v * 64))]++
  const tot = a.length
  let sum = 0; bins.forEach((c, i) => { sum += i * c })
  let sB = 0, wB = 0, best = 0, th = 0
  for (let i = 0; i < 64; i++) {
    wB += bins[i]; if (!wB) continue
    const wF = tot - wB; if (!wF) break
    sB += i * bins[i]
    const mB = sB / wB, mF = (sum - sB) / wF, v = wB * wF * (mB - mF) ** 2
    if (v > best) { best = v; th = i }
  }
  return (th + 1) / 64
}
