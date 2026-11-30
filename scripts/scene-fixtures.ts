// 画像分解の精度測定用の「VRChat の写真に近い」合成シーン。
// 実際の VRChat の写真・UI は使わない方針（CLAUDE.md）のため、アニメ調のアバターと背景をコードで描く。
// 各シーンは正解（主役の範囲・顔の位置）と、出るべき所見・出てはいけない所見を持つ。
// npm run bench:decompose で、主役の推定位置の当たり具合と、カメラ・特殊効果の誤検出を集計する。
import { blur, canvas, type Img } from './decompose-fixtures.ts'

type RGB = [number, number, number]
type Fn = (x: number, y: number) => RGB | null

function rng(seed: number) { return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32 } }
const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
const mul = (a: RGB, k: number): RGB => [a[0] * k, a[1] * k, a[2] * k]
const sstep = (e0: number, e1: number, x: number) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t) }
/** 値ノイズ（なめらかな模様） */
function noise2(seed: number, scale: number) {
  const r = rng(seed); const G = 64; const v = Array.from({ length: G * G }, () => r())
  const at = (i: number, j: number) => v[((j % G + G) % G) * G + ((i % G + G) % G)]
  return (x: number, y: number) => {
    const fx = x / scale, fy = y / scale, i = Math.floor(fx), j = Math.floor(fy), tx = fx - i, ty = fy - j
    const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty)
    return (at(i, j) * (1 - sx) + at(i + 1, j) * sx) * (1 - sy) + (at(i, j + 1) * (1 - sx) + at(i + 1, j + 1) * sx) * sy
  }
}

/** 画像の上に描く（2×2 のスーパーサンプリングで輪郭をなめらかに） */
function paint(img: Img, fn: Fn): Img {
  const { width: w, height: h } = img
  const out = new Uint8ClampedArray(img.data)
  const offs = [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]]
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let r = 0, g = 0, b = 0, n = 0
    for (const [ox, oy] of offs) { const c = fn(x + ox, y + oy); if (c) { r += c[0]; g += c[1]; b += c[2]; n++ } }
    if (!n) continue
    const i = (y * w + x) * 4, a = n / 4
    out[i] = out[i] * (1 - a) + (r / n) * a; out[i + 1] = out[i + 1] * (1 - a) + (g / n) * a; out[i + 2] = out[i + 2] * (1 - a) + (b / n) * a
  }
  return { ...img, data: out }
}
/** 明るい点光源を加算で重ねる（ボケ玉・街灯など）。soft は縁のぼけ幅（半径に対する割合） */
function addGlow(img: Img, spots: { x: number; y: number; r: number; c: RGB; soft?: number }[]): Img {
  const { width: w, height: h } = img
  const out = new Uint8ClampedArray(img.data)
  for (const s of spots) {
    const R = s.r * 1.2
    for (let y = Math.max(0, Math.floor(s.y - R)); y < Math.min(h, s.y + R); y++) for (let x = Math.max(0, Math.floor(s.x - R)); x < Math.min(w, s.x + R); x++) {
      const d = Math.hypot(x + 0.5 - s.x, y + 0.5 - s.y) / s.r
      const a = 1 - sstep(1 - (s.soft ?? 0.15), 1, d)
      if (a <= 0) continue
      const i = (y * w + x) * 4
      out[i] += s.c[0] * a; out[i + 1] += s.c[1] * a; out[i + 2] += s.c[2] * a
    }
  }
  return { ...img, data: out }
}

// ---------------------------------------------------------------- アバター（アニメ調の人物）
export interface AvatarOpt {
  cx: number; top: number; h: number // 中心x・頭のてっぺん・全身の高さ（画素）
  hair: RGB; skin?: RGB; cloth: RGB; cloth2: RGB; legs?: RGB; eye: RGB
  light?: number // 光の向き（-1 左から … 1 右から）
  dark?: number // 全体の明るさ（逆光なら小さく）
  rim?: RGB // 輪郭光
}
const ell = (u: number, v: number, cu: number, cv: number, ru: number, rv: number) => ((u - cu) / ru) ** 2 + ((v - cv) / rv) ** 2
export function avatar(o: AvatarOpt): Fn {
  const skin = o.skin ?? [250, 222, 205], legs = o.legs ?? [45, 40, 55], L = o.light ?? 0.4, K = o.dark ?? 1
  const shade = (c: RGB, u: number, half: number): RGB => mul(c, K * (1 + 0.28 * L * Math.max(-1, Math.min(1, u / half))))
  const part = (u: number, t: number): RGB | null => {
    // 髪（後ろ）
    const back = ell(u, t, 0, 0.1, 0.085, 0.1) < 1 || (Math.abs(u) < 0.082 - (t - 0.1) * 0.05 && t > 0.1 && t < 0.44 - Math.abs(u) * 0.6)
    // 顔
    const face = ell(u, t, 0, 0.098, 0.058, 0.068) < 1
    if (face) {
      const bangs = t < 0.07 + 0.012 * Math.abs(Math.sin(u * 95)) + Math.abs(u) * 0.25
      if (bangs) return shade(mul(o.hair, 0.95 + 0.08 * Math.sin(u * 700)), u, 0.06)
      for (const s of [-1, 1]) {
        const e = ell(u, t, s * 0.025, 0.106, 0.013, 0.018)
        if (e < 1) {
          if (ell(u, t, s * 0.025 - 0.005, 0.099, 0.0045, 0.0045) < 1) return [255, 255, 255]
          return t < 0.096 ? [30, 25, 40] : mix(o.eye, [20, 20, 30], Math.max(0, 0.6 - (t - 0.096) * 30))
        }
        if (e < 1.35 && t < 0.1) return [40, 30, 40] // まつげ
      }
      if (Math.abs(u) < 0.006 && Math.abs(t - 0.138) < 0.0018) return [190, 90, 100]
      const blush = ell(u, t, Math.sign(u) * 0.032, 0.124, 0.012, 0.006) < 1
      return shade(blush ? mix(skin, [245, 150, 150], 0.35) : skin, u, 0.06)
    }
    if (back && t < 0.16) return shade(mul(o.hair, 0.85 + 0.1 * Math.sin(u * 500)), u, 0.085)
    // 首
    if (Math.abs(u) < 0.014 && t >= 0.16 && t < 0.185) return shade(mul(skin, 0.85), u, 0.014)
    // 腕（袖と手）
    for (const s of [-1, 1]) {
      const au = u - s * (0.06 + (t - 0.19) * 0.06)
      if (Math.abs(au) < 0.014 && t > 0.19 && t < 0.42) return shade(t < 0.33 ? o.cloth : skin, u, 0.075)
    }
    // 胴
    if (Math.abs(u) < 0.048 + (t < 0.2 ? (t - 0.18) * 0.8 : 0) && t >= 0.18 && t < 0.35) {
      if (Math.abs(u) < 0.012 && t < 0.23) return [245, 245, 250] // 襟
      if (Math.abs(u) < 0.008 && t > 0.21 && t < 0.25) return [210, 40, 60] // リボン
      return shade(o.cloth, u, 0.05)
    }
    // スカート
    if (t >= 0.34 && t < 0.53 && Math.abs(u) < 0.05 + (t - 0.34) * 0.35) return shade(mul(o.cloth2, 0.92 + 0.08 * Math.sin(u * 160)), u, 0.1)
    // 長い髪（体の横に垂れる）
    if (back && Math.abs(u) > 0.048) return shade(mul(o.hair, 0.8 + 0.1 * Math.sin(u * 500)), u, 0.085)
    // 脚・靴
    for (const s of [-1, 1]) if (Math.abs(u - s * 0.022) < 0.015 - (t - 0.5) * 0.008 && t >= 0.52 && t < 1) return t > 0.965 ? [60, 35, 30] : shade(legs, u, 0.04)
    return null
  }
  const rimC = o.rim
  return (x, y) => {
    const u = (x - o.cx) / o.h, t = (y - o.top) / o.h
    if (t < -0.01 || t > 1.01 || Math.abs(u) > 0.12) return null
    const c = part(u, t)
    if (!c || !rimC) return c
    // 輪郭光：少し外側が空なら縁を明るく
    const d = 0.006
    const edge = !part(u - d, t) || !part(u + d, t) || !part(u, t - d)
    return edge ? mix(c, rimC, 0.85) : c
  }
}
/** アバターの正解の範囲（正規化）と顔の中心 */
function truth(o: AvatarOpt, w: number, h: number) {
  const x0 = Math.max(0, o.cx - 0.1 * o.h), x1 = Math.min(w, o.cx + 0.1 * o.h)
  const y0 = Math.max(0, o.top), y1 = Math.min(h, o.top + o.h)
  return { box: { x: x0 / w, y: y0 / h, w: (x1 - x0) / w, h: (y1 - y0) / h }, face: { x: o.cx / w, y: (o.top + 0.1 * o.h) / h } }
}

// ---------------------------------------------------------------- 背景
function sky(top: RGB, bottom: RGB, horizon: number): Fn { return (_x, y) => mix(top, bottom, Math.min(1, y / horizon)) }
function cityWindows(seed: number, w: number, h: number, horizon: number): Fn {
  const r = rng(seed); const blds = Array.from({ length: 14 }, (_, i) => ({ x0: (i / 14) * w - 10, x1: ((i + 1) / 14) * w + 10 * r(), top: horizon - 40 - r() * 140, c: 20 + r() * 30 }))
  return (x, y) => {
    for (const b of blds) if (x >= b.x0 && x < b.x1 && y >= b.top) {
      const wx = Math.floor((x - b.x0) / 9), wy = Math.floor((y - b.top) / 12)
      const lit = (wx * 7 + wy * 13 + seed) % 5 === 0
      const inWin = (x - b.x0) % 9 > 3 && (y - b.top) % 12 > 4
      return inWin && lit ? [255, 210, 140] : [b.c, b.c + 5, b.c + 25]
    }
    return null
  }
}
function over(...fns: Fn[]): (x: number, y: number) => RGB { return (x, y) => { for (const f of fns) { const c = f(x, y); if (c) return c } return [0, 0, 0] } }

// ---------------------------------------------------------------- シーン
export interface Scene {
  img: () => Img
  /** 主役（アバター）の範囲と顔の位置（正規化） */
  subject: { box: { x: number; y: number; w: number; h: number }; face: { x: number; y: number } }
  expect: string[]
  forbid: string[]
  note: string
}
// 一般的な写真で出てはいけない特殊効果（その効果を描いていないシーンの共通の禁止）
const NO_FX = ['fx-fisheye', 'fx-littleplanet', 'fx-reflection', 'fx-tiltshift', 'fx-motion', 'fx-ca', 'fx-panorama']
const without = (a: string[], ...rm: string[]) => a.filter((x) => !rm.includes(x))

function mk(w: number, h: number, av: AvatarOpt, bg: () => Img, rest: Omit<Scene, 'img' | 'subject'>): Scene {
  return { ...rest, subject: truth(av, w, h), img: () => paint(bg(), avatar(av)) }
}

const PINK: RGB = [245, 160, 200], SILVER: RGB = [215, 220, 235], BLUE: RGB = [90, 130, 220], BLACK: RGB = [45, 40, 55], ORANGE: RGB = [240, 150, 70]

export const scenes: Record<string, Scene> = (() => {
  const W = 480, H = 320
  const S: Record<string, Scene> = {}

  // 1. 夜の街：背景は大きくぼけ、色とりどりのボケ玉。人物は左三分割の胸から上
  {
    const av: AvatarOpt = { cx: 165, top: 40, h: 620, hair: SILVER, cloth: [60, 70, 110], cloth2: BLACK, eye: [120, 90, 220], light: 0.5 }
    S.nightBokeh = mk(W, H, av, () => {
      const r = rng(4)
      const bg = canvas(W, H, over(cityWindows(3, W, H, 300), sky([10, 15, 40], [40, 30, 70], 200)))
      const spots = Array.from({ length: 26 }, () => ({ x: r() * W, y: r() * H * 0.8, r: 10 + r() * 18, c: [[255, 180, 90], [120, 180, 255], [255, 120, 180], [150, 255, 200]][Math.floor(r() * 4)].map((v) => v * 0.55) as RGB, soft: 0.25 }))
      return addGlow(blur(bg, 10), spots)
    }, { expect: ['depth-bokeh'], forbid: [...NO_FX, 'cam-long', 'depth-deep'], note: '夜景ポートレート（ボケ玉）' })
  }
  // 2. 草原の引き：小さな全身の人物が右三分割
  {
    const av: AvatarOpt = { cx: 330, top: 120, h: 130, hair: PINK, cloth: [250, 250, 250], cloth2: [120, 170, 230], legs: [240, 235, 235], eye: [80, 160, 120], light: -0.5 }
    S.meadowWide = mk(W, H, av, () => {
      const n = noise2(2, 18), n2 = noise2(9, 4), cl = noise2(5, 40)
      return canvas(W, H, (x, y) => {
        const mtn = 150 - 30 * n(x, 0) - 12 * Math.sin(x / 40)
        if (y < mtn) { const c = cl(x, y * 2); return c > 0.6 ? mix([140, 185, 235], [250, 250, 255], (c - 0.6) * 2.5) : mix([110, 160, 230], [190, 215, 240], y / 160) }
        if (y < 175) return mix([120, 150, 170], [100, 140, 120], (y - mtn) / 40)
        const g = n2(x, y) * 0.5 + n(x * 2, y * 2) * 0.5
        return mix([80, 140, 60], [150, 190, 90], g * (0.5 + (y - 175) / 300))
      })
    }, { expect: ['cam-long'], forbid: [...NO_FX, 'cam-close'], note: '草原の引き（小さな人物）' })
  }
  // 3. 室内の一点透視：床のタイルと壁、明るい窓。人物は中央やや左の全身
  {
    const av: AvatarOpt = { cx: 205, top: 70, h: 230, hair: BLUE, cloth: [240, 240, 245], cloth2: [40, 50, 80], eye: [70, 120, 220], light: 0.6 }
    S.roomPerspective = mk(W, H, av, () => canvas(W, H, (x, y) => {
      const vx = 250, vy = 135
      const dx = x - vx, dy = y - vy
      if (y > 210 || Math.abs(dx) / Math.max(1, Math.abs(dy)) < 1.6 && y > vy) {
        if (dy <= 0) return [200, 190, 175]
        const zz = 1 / dy, u = dx * zz * 60
        const tile = (Math.floor(u) + Math.floor(zz * 2400)) % 2 === 0
        return tile ? [175, 150, 120] : [150, 125, 95]
      }
      // 壁と床・天井の境目の見切り（幅木・廻り縁）
      const ratio = Math.abs(dx) / Math.max(1, Math.abs(dy))
      if (Math.abs(ratio - 1.6) < 0.025 * (1 + 40 / Math.max(10, Math.abs(dy)))) return [90, 75, 60]
      if (x > 330 && x < 420 && y > 40 && y < 150) return [250, 250, 245] // 窓
      if (Math.abs(dx) > Math.abs(dy) * 1.6) return dx < 0 ? [205, 195, 180] : [185, 175, 160]
      return [225, 215, 200]
    }), { expect: ['cam-perspective'], forbid: NO_FX, note: '室内（一点透視）' })
  }
  // 4. ネオン街：細部の多いシャープな背景、中央に腰から上の人物
  {
    const av: AvatarOpt = { cx: 240, top: 60, h: 420, hair: [250, 225, 120], cloth: [30, 30, 40], cloth2: [200, 40, 80], eye: [230, 80, 80], light: 0.2, rim: [120, 220, 255] }
    S.neonBusy = mk(W, H, av, () => {
      const r = rng(8)
      const signs = Array.from({ length: 22 }, () => ({ x: r() * W, y: r() * H, w: 20 + r() * 60, h: 10 + r() * 50, c: [[255, 60, 160], [60, 220, 255], [255, 200, 40], [120, 255, 120]][Math.floor(r() * 4)] as RGB }))
      const base = canvas(W, H, (x, y) => {
        for (const s of signs) if (x > s.x && x < s.x + s.w && y > s.y && y < s.y + s.h) { const inner = x > s.x + 3 && x < s.x + s.w - 3 && y > s.y + 3 && y < s.y + s.h - 3; return inner ? mul(s.c, 0.35) : s.c }
        return [25 + (Math.floor(x / 30) % 2) * 10, 20, 40]
      })
      return base
    }, { expect: [], forbid: [...NO_FX, 'cam-long', 'depth-bokeh'], note: 'ネオン街（背景がにぎやか）' })
  }
  // 5. 夕日の逆光：太陽が人物の斜め後ろ。人物は暗めで輪郭光
  {
    const av: AvatarOpt = { cx: 300, top: 80, h: 300, hair: [90, 60, 50], cloth: [80, 60, 70], cloth2: [70, 50, 60], eye: [200, 120, 60], dark: 0.45, light: -0.3, rim: [255, 220, 170] }
    S.sunsetBack = mk(W, H, av, () => addGlow(canvas(W, H, (x, y) => (y > 230 ? mix([90, 60, 50], [50, 35, 40], (y - 230) / 90) : mix([255, 170, 100], [250, 220, 160], y / 230))), [{ x: 370, y: 150, r: 26, c: [255, 255, 230], soft: 0.1 }, { x: 370, y: 150, r: 80, c: [120, 80, 30], soft: 0.9 }]),
    { expect: ['light-back'], forbid: [...NO_FX, 'light-front'], note: '夕日の逆光' })
  }
  // 6. 顔のアップ：顔が画面の大部分。背景はぼけた室内
  {
    const av: AvatarOpt = { cx: 250, top: -40, h: 1900, hair: [70, 50, 45], cloth: [200, 200, 210], cloth2: BLACK, eye: [90, 140, 200], light: 0.5 }
    S.faceCloseup = mk(W, H, av, () => blur(canvas(W, H, (x, y) => (x < 150 ? [190, 170, 150] : y < 120 ? [235, 230, 220] : [150, 120, 100])), 8), { expect: ['cam-close'], forbid: [...NO_FX, 'cam-long'], note: '顔のアップ' })
  }
  // 7. 明るいライトが別にある：人物は左三分割、右に白い照明
  {
    const av: AvatarOpt = { cx: 160, top: 50, h: 360, hair: PINK, cloth: [60, 50, 90], cloth2: [240, 240, 250], eye: [200, 80, 140], light: 0.7 }
    S.lampSide = mk(W, H, av, () => addGlow(canvas(W, H, (x, y) => (y > 250 ? [70, 60, 60] : mix([60, 55, 70], [90, 80, 95], x / W))), [{ x: 400, y: 70, r: 22, c: [255, 255, 255], soft: 0.1 }, { x: 400, y: 70, r: 90, c: [90, 80, 60], soft: 1 }]),
    { expect: [], forbid: [...NO_FX], note: '画面内に照明がある（主役とは別）' })
  }
  // 8. 白いスタジオ背景、中央に全身
  {
    const av: AvatarOpt = { cx: 240, top: 30, h: 280, hair: ORANGE, cloth: [90, 120, 200], cloth2: [250, 250, 250], eye: [60, 130, 60], light: -0.4 }
    S.studioCenter = mk(W, H, av, () => canvas(W, H, (_x, y) => mix([240, 238, 235], [210, 208, 205], y / H)), { expect: ['comp-center', 'light-highkey'], forbid: [...NO_FX, 'depth-bokeh', 'cam-tele', 'fx-vignette'], note: '白背景・中央の全身' })
  }
  // 9. 縦長：森の中、上から3分の1に顔。背景はやや軟らかい
  {
    const VW = 320, VH = 480
    const av: AvatarOpt = { cx: 160, top: 90, h: 700, hair: [60, 45, 40], cloth: [240, 230, 210], cloth2: [120, 80, 60], eye: [70, 120, 80], light: 0.3 }
    S.forestVertical = { ...mk(VW, VH, av, () => {
      const n = noise2(12, 6), m = noise2(13, 30)
      return blur(canvas(VW, VH, (x, y) => { const tree = Math.abs(((x + 40) % 110) - 55) < 10 + m(x, y) * 6; return tree ? [70 + n(x, y) * 30, 55, 40] : mix([60, 110, 50], [170, 210, 130], m(x, y) * 0.6 + n(x, y) * 0.4) }), 5)
    }, { expect: [], forbid: [...NO_FX, 'cam-long'], note: '縦長・森のポートレート' }) }
  }
  // 10. 水辺の映り込み：人物と街が水面に反射
  {
    const av: AvatarOpt = { cx: 200, top: 60, h: 110, hair: SILVER, cloth: [230, 80, 100], cloth2: [40, 40, 60], eye: [100, 80, 200], light: 0.3 }
    S.waterReflect = { subject: truth(av, W, H), img: () => {
      const top = paint(canvas(W, H, over(cityWindows(21, W, H, 170), sky([30, 50, 110], [200, 140, 160], 170))), avatar(av))
      const d = top.data
      for (let y = 170; y < H; y++) { const sy = 2 * 170 - y - 1; for (let x = 0; x < W; x++) { const o = (y * W + x) * 4, s = (sy * W + x) * 4; d[o] = d[s] * 0.65; d[o + 1] = d[s + 1] * 0.7; d[o + 2] = d[s + 2] * 0.8 } }
      return top
    }, expect: ['fx-reflection'], forbid: without(NO_FX, 'fx-reflection'), note: '水面の映り込み' }
  }
  // 11. ローアングルの街：建物の縦線が上で集まる。人物は下側中央の上半身
  {
    const av: AvatarOpt = { cx: 250, top: 150, h: 420, hair: [40, 40, 50], cloth: [180, 60, 60], cloth2: BLACK, eye: [200, 160, 60], light: 0.3 }
    S.lowAngleCity = mk(W, H, av, () => {
      const vx = 240, vy = -700 // 縦線の消失点（画面のずっと上）
      return canvas(W, H, (x, y) => {
        const k = (y - vy) / (H - vy) // 下端で1、上へ行くほど小さい
        const u = (x - vx) / k + vx // 画面下端での横位置に戻す
        const b = Math.floor((u + 1000) / 95), f = ((u + 1000) % 95) / 95
        if (y < 40 + (b % 3) * 25) return mix([120, 170, 230], [180, 210, 240], y / 120)
        if (f < 0.04) return [40, 40, 50] // 建物の境目
        const win = (f > 0.15 && f < 0.45 || f > 0.55 && f < 0.85) && Math.floor(y / 14) % 2 === 0
        return win ? [150, 190, 220] : b % 2 ? [190, 180, 170] : [160, 150, 145]
      })
    }, { expect: ['cam-low'], forbid: [...NO_FX, 'cam-high'], note: 'ローアングルの街並み' })
  }
  // 12. 二人：浜辺に二人並ぶ
  {
    const a1: AvatarOpt = { cx: 190, top: 70, h: 240, hair: PINK, cloth: [250, 250, 250], cloth2: [90, 150, 220], eye: [200, 80, 140], light: 0.4 }
    const a2: AvatarOpt = { cx: 290, top: 80, h: 230, hair: [60, 50, 50], cloth: [40, 60, 110], cloth2: [230, 230, 235], eye: [80, 130, 200], light: 0.4 }
    const t1 = truth(a1, W, H), t2 = truth(a2, W, H)
    const box = { x: t1.box.x, y: t1.box.y, w: t2.box.x + t2.box.w - t1.box.x, h: Math.max(t1.box.y + t1.box.h, t2.box.y + t2.box.h) - t1.box.y }
    S.twoPeople = { subject: { box, face: t1.face }, note: '二人の人物（浜辺）', expect: [], forbid: [...NO_FX, 'cam-long'],
      img: () => paint(paint(canvas(W, H, (_x, y) => (y < 150 ? mix([120, 180, 235], [200, 225, 245], y / 150) : y < 190 ? [60, 130, 190] : mix([235, 215, 170], [220, 195, 150], (y - 190) / 130))), avatar(a1)), avatar(a2)) }
  }
  // 13〜20. ランダムな配置・色・背景の組み合わせ（調整のしすぎを防ぐための検証用）
  {
    const r = rng(2024)
    const pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)]
    const hairs: RGB[] = [PINK, SILVER, BLUE, BLACK, ORANGE, [250, 225, 120], [150, 90, 200], [90, 60, 50]]
    const cloths: RGB[] = [[250, 250, 250], [40, 40, 60], [200, 60, 80], [60, 120, 90], [90, 120, 200], [230, 200, 150]]
    const bgs = ['plain', 'bokeh', 'meadow', 'city'] as const
    for (let k = 0; k < 8; k++) {
      const kind = bgs[k % 4]
      const hh = kind === 'meadow' ? 140 + r() * 120 : 260 + r() * 400
      const cx = 90 + r() * 300
      const av: AvatarOpt = { cx, top: 20 + r() * 60, h: hh, hair: pick(hairs), cloth: pick(cloths), cloth2: pick(cloths), eye: pick(hairs), light: r() * 2 - 1 }
      const seed = 100 + k
      const bg = () => {
        if (kind === 'plain') { const c0: RGB = [r() * 200 + 30, r() * 200 + 30, r() * 200 + 30]; return canvas(W, H, (_x, y) => mix(c0, mul(c0, 0.8), y / H)) }
        if (kind === 'bokeh') { const rr = rng(seed); const base = blur(canvas(W, H, over(cityWindows(seed, W, H, 300), sky([20, 25, 50], [60, 50, 80], 220))), 9); return addGlow(base, Array.from({ length: 18 }, () => ({ x: rr() * W, y: rr() * H, r: 8 + rr() * 16, c: [[255, 190, 110], [120, 170, 255], [255, 130, 190]][Math.floor(rr() * 3)].map((v) => v * 0.5) as RGB, soft: 0.3 }))) }
        if (kind === 'meadow') { const nn = noise2(seed, 16); return canvas(W, H, (x, y) => (y < 160 ? mix([110, 160, 230], [200, 220, 240], y / 160) : mix([70, 130, 55], [150, 190, 90], nn(x, y)))) }
        return canvas(W, H, over(cityWindows(seed, W, H, 320), sky([40, 70, 130], [190, 150, 170], 200)))
      }
      S[`random${k + 1}`] = mk(W, H, av, bg, { expect: [], forbid: kind === 'meadow' ? [...NO_FX, 'cam-close'] : [...NO_FX], note: `ランダム（${kind}）` })
    }
  }
  return S
})()
