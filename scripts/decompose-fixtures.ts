// 画像分解（src/lib/decompose.ts）の検証用に、特徴がはっきりした合成画像を作る。
// npm run test:decompose で、各画像で期待する所見が出るか（出てはいけない所見が出ないか）を確認する。
export interface Img { width: number; height: number; data: Uint8ClampedArray; colorSpace: 'srgb' }
type RGB = [number, number, number]

export function canvas(w: number, h: number, fill: (x: number, y: number) => RGB): Img {
  const data = new Uint8ClampedArray(w * h * 4)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = fill(x, y), i = (y * w + x) * 4; data[i] = c[0]; data[i + 1] = c[1]; data[i + 2] = c[2]; data[i + 3] = 255 }
  return { width: w, height: h, data, colorSpace: 'srgb' }
}

/** 領域ごとの箱型ぼかし（mask が true の画素だけを r でぼかす） */
export function blur(img: Img, r: number, mask: (x: number, y: number) => boolean = () => true, dir?: [number, number]): Img {
  const { width: w, height: h, data } = img
  const out = new Uint8ClampedArray(data)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!mask(x, y)) continue
    let s0 = 0, s1 = 0, s2 = 0, n = 0
    if (dir) {
      for (let k = -r; k <= r; k++) { const xx = Math.round(x + dir[0] * k), yy = Math.round(y + dir[1] * k); if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue; const i = (yy * w + xx) * 4; s0 += data[i]; s1 += data[i + 1]; s2 += data[i + 2]; n++ }
    } else {
      for (let yy = Math.max(0, y - r); yy <= Math.min(h - 1, y + r); yy += 2) for (let xx = Math.max(0, x - r); xx <= Math.min(w - 1, x + r); xx += 2) { const i = (yy * w + xx) * 4; s0 += data[i]; s1 += data[i + 1]; s2 += data[i + 2]; n++ }
    }
    const o = (y * w + x) * 4; out[o] = s0 / n; out[o + 1] = s1 / n; out[o + 2] = s2 / n
  }
  return { ...img, data: out }
}

// 決定的な疑似乱数
function rng(seed: number) { return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32 } }
const texture = (seed: number) => { const r = rng(seed); const v = Array.from({ length: 64 * 64 }, () => r()); return (x: number, y: number) => v[((Math.floor(y / 4) % 64) * 64 + (Math.floor(x / 4) % 64))] }

const W = 480, H = 320

export const fixtures: Record<string, { img: () => Img; expect: string[]; forbid?: string[] }> = {
  // 夕焼けの空を背に、三分割の右交点付近に暗い人物。輪郭に明るい縁
  backlit: {
    expect: ['light-back', 'comp-thirds', 'il-silhouette', 'color-warm'], forbid: ['fx-fisheye', 'fx-reflection'],
    img: () => canvas(W, H, (x, y) => {
      const fx = 320, fy = 130
      const body = ((x - fx) / 34) ** 2 + ((y - fy) / 26) ** 2 < 1 || (Math.abs(x - fx) < 40 && y > fy + 20)
      const rimZone = ((x - fx) / 38) ** 2 + ((y - fy) / 30) ** 2 < 1 && !body
      if (body) return [30, 22, 28]
      if (rimZone) return [255, 240, 210]
      const t = y / H
      return [255 - t * 60, 170 - t * 70, 90 - t * 40]
    }),
  },
  // 樽型に歪ませた格子（魚眼風）
  fisheye: {
    expect: ['fx-fisheye'], forbid: ['fx-reflection'],
    img: () => canvas(W, W, (x, y) => {
      const u = (x - W / 2) / (W / 2), v = (y - W / 2) / (W / 2), r = Math.hypot(u, v)
      const k = 1 + 0.8 * r * r // 周辺ほど大きく引き伸ばす（直線が外へ膨らむ）
      const gu = (u * k * 6 + 100) % 1, gv = (v * k * 6 + 100) % 1
      const line = gu < 0.06 || gv < 0.06
      return line ? [240, 240, 240] : [40, 60, 90]
    }),
  },
  // 一点透視の左右対称の廊下（中央に消失点）
  corridor: {
    expect: ['comp-symmetry', 'cam-perspective', 'comp-center'], forbid: ['fx-fisheye', 'cam-dutch'],
    img: () => canvas(W, H, (x, y) => {
      const u = (x - W / 2) / (W / 2), v = (y - H / 2) / (H / 2)
      const depth = Math.max(Math.abs(u), Math.abs(v))
      const ring = (Math.log(depth + 0.02) * 4) % 1
      const ang = Math.atan2(v, u) / Math.PI * 12 // 中心から放射状に伸びる床・壁の目地
      const edge = Math.abs(Math.abs(u) - Math.abs(v)) < 0.012 || (Math.abs(ang - Math.round(ang)) < 0.03 && depth > 0.15)
      if (depth < 0.08) return [255, 250, 230]
      if (edge) return [230, 230, 230]
      const base = Math.abs(v) > Math.abs(u) ? (v > 0 ? 90 : 140) : 110
      return ring < 0.08 ? [base + 60, base + 60, base + 60] : [base, base * 0.9, base * 0.8]
    }),
  },
  // 中央のシャープな被写体＋大きくぼけた背景
  bokeh: {
    expect: ['depth-bokeh'], forbid: ['depth-deep', 'fx-tiltshift'],
    img: () => {
      const tx = texture(7)
      const img = canvas(W, H, (x, y) => {
        const inS = ((x - 240) / 70) ** 2 + ((y - 170) / 110) ** 2 < 1
        const t = tx(x, y)
        return inS ? [200 * t + 40, 120 * t + 60, 100 * t + 50] : [60 + 150 * t, 110 + 100 * t, 80 + 60 * t]
      })
      return blur(img, 9, (x, y) => ((x - 240) / 75) ** 2 + ((y - 170) / 115) ** 2 >= 1)
    },
  },
  // 水面への映り込み（上半分を反転して暗くした下半分）
  reflection: {
    expect: ['fx-reflection'],
    img: () => {
      const tx = texture(3)
      const top = (x: number, y: number): RGB => { const sky = y < 70; const bld = Math.floor(x / 40) % 3 !== 0 && y > 40 + (Math.floor(x / 40) % 4) * 18; return sky && !bld ? [120, 150, 210] : bld ? [60 + tx(x, y) * 120, 60 + tx(x, y) * 110, 80 + tx(x, y) * 90] : [150, 170, 220] }
      return canvas(W, H, (x, y) => { if (y < 160) return top(x, y); const c = top(x, 319 - y); return [c[0] * 0.7, c[1] * 0.7, c[2] * 0.75] })
    },
  },
  // ティルトシフト：上下をぼかした細かい街並み
  tiltshift: {
    expect: ['fx-tiltshift'], forbid: ['depth-deep'],
    img: () => { const tx = texture(11), big = texture(23); const img = canvas(W, H, (x, y) => { const t = tx(x, y) * 0.4 + big(x / 6, y / 6) * 0.6; return [60 + 190 * t, 100 + 120 * (1 - t), 90 + 80 * t] }); return blur(img, 8, (_x, y) => y < 110 || y > 210) },
  },
  // 暗く寒色、四隅が落ちたローキー
  lowkeyVignette: {
    expect: ['light-lowkey', 'fx-vignette', 'color-cool'],
    img: () => canvas(W, H, (x, y) => { const r = Math.hypot((x - 240) / 240, (y - 160) / 160); const k = Math.max(0, 1 - r * 0.85); const fig = Math.abs(x - 240) < 30 && y > 90; return fig ? [40 * k + 20, 90 * k + 30, 150 * k + 40] : [20 * k + 5, 50 * k + 10, 110 * k + 15] }),
  },
  // 傾いた水平線
  tilted: {
    expect: ['cam-dutch'], forbid: ['cam-level'],
    img: () => canvas(W, H, (x, y) => { const horizon = 160 + (x - 240) * Math.tan((12 * Math.PI) / 180); const stripe = Math.floor((y - (x - 240) * Math.tan((12 * Math.PI) / 180)) / 30) % 2 === 0; return y < horizon ? [130, 170, 220] : stripe ? [70, 110, 60] : [90, 130, 70] }),
  },
  // 横長のパノラマ
  panorama: { expect: ['fx-panorama'], img: () => canvas(900, 300, (x, y) => (y > 150 + Math.sin(x / 50) * 30 ? [80, 120, 70] : [140, 180, 230])) },
  // 一様なノイズ（何も強く検出されないこと）
  noise: {
    expect: [], forbid: ['fx-fisheye', 'fx-reflection', 'comp-symmetry', 'fx-tiltshift', 'fx-panorama', 'fx-vignette', 'depth-bokeh'],
    img: () => { const r = rng(5); return canvas(W, H, () => { const v = r() * 255; return [v, v * 0.8 + 20, v * 0.6 + 40] }) },
  },
}
