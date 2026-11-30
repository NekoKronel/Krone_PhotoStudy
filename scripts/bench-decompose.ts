// 画像分解の精度測定：npm run bench:decompose（-v で所見の一覧、--png <dir> で推定結果を重ねた画像を保存）
// scene-fixtures.ts の合成シーンで、主役の推定（注目点が人物に当たるか・範囲の重なり）と、
// 出るべき所見／出てはいけない所見（カメラ・特殊効果など）を集計する。--strict なら基準未満で失敗する。
import { writeFileSync, mkdirSync } from 'node:fs'
import { deflateSync } from 'node:zlib'
import { decompose } from '../src/lib/decompose.ts'
import { scenes } from './scene-fixtures.ts'
import type { Img } from './decompose-fixtures.ts'

const args = process.argv.slice(2)
const verbose = args.includes('-v'), strict = args.includes('--strict')
const pngDir = args.includes('--png') ? args[args.indexOf('--png') + 1] : null
const only = args.find((a) => scenes[a])

type Box = { x: number; y: number; w: number; h: number }
const inter = (a: Box, b: Box) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y))
const iou = (a: Box, b: Box) => { const i = inter(a, b); return i / (a.w * a.h + b.w * b.h - i) }

let hits = 0, ious = 0, n = 0, fxWrong = 0, fxMissing = 0, faceD = 0
const rows: string[] = []
for (const [name, sc] of Object.entries(scenes)) {
  if (only && name !== only) continue
  const img = sc.img()
  const d = decompose(img as unknown as ImageData)
  const ids = d.findings.map((f) => f.id)
  const g = sc.subject.box, m = 0.02
  const hit = d.focus.x >= g.x - m && d.focus.x <= g.x + g.w + m && d.focus.y >= g.y - m && d.focus.y <= g.y + g.h + m
  const io = iou(d.subject, g)
  const fd = Math.hypot(d.focus.x - sc.subject.face.x, (d.focus.y - sc.subject.face.y) * (img.height / img.width))
  const missing = sc.expect.filter((e) => !ids.includes(e)), wrong = sc.forbid.filter((e) => ids.includes(e))
  n++; if (hit) hits++; ious += io; fxWrong += wrong.length; fxMissing += missing.length; faceD += fd
  rows.push(`${hit ? '○' : '×'} ${name.padEnd(16)} 主役IoU ${io.toFixed(2)}  顔との距離 ${fd.toFixed(2)}  ${missing.length ? `不足: ${missing.join(',')} ` : ''}${wrong.length ? `誤検出: ${wrong.join(',')}` : ''}  （${sc.note}）`)
  if (verbose) for (const f of d.findings) rows.push(`      ${f.certainty.padEnd(8)} ${f.id.padEnd(18)} ${f.evidence}`)
  if (pngDir) { mkdirSync(pngDir, { recursive: true }); writeFileSync(`${pngDir}/${name}.png`, png(overlay(img, d.focus, d.subject, g))) }
}
console.log(rows.join('\n'))
const hitRate = hits / n, mIoU = ious / n
console.log(`\n注目点が人物に当たった ${hits}/${n}（${Math.round(hitRate * 100)}%）  主役範囲の平均IoU ${mIoU.toFixed(2)}  顔との平均距離 ${(faceD / n).toFixed(2)}  誤検出 ${fxWrong}件  不足 ${fxMissing}件`)
if (strict && (hitRate < 0.9 || mIoU < 0.35 || fxWrong > 0)) { console.error('精度が基準を下回りました（注目点の的中90%以上・平均IoU 0.35以上・誤検出0）'); process.exit(1) }

// ---------------------------------------------------------------- 確認用の画像（推定＝赤、正解＝緑）
function overlay(img: Img, f: { x: number; y: number }, s: Box, g: Box): Img {
  const { width: w, height: h } = img
  const out = new Uint8ClampedArray(img.data)
  const set = (x: number, y: number, c: number[]) => { if (x < 0 || y < 0 || x >= w || y >= h) return; const i = (y * w + x) * 4; out[i] = c[0]; out[i + 1] = c[1]; out[i + 2] = c[2] }
  const rect = (b: Box, c: number[]) => { const x0 = Math.round(b.x * w), x1 = Math.round((b.x + b.w) * w) - 1, y0 = Math.round(b.y * h), y1 = Math.round((b.y + b.h) * h) - 1; for (let x = x0; x <= x1; x++) { set(x, y0, c); set(x, y1, c) } for (let y = y0; y <= y1; y++) { set(x0, y, c); set(x1, y, c) } }
  rect(g, [0, 255, 0]); rect(s, [255, 0, 0])
  const fx = Math.round(f.x * w), fy = Math.round(f.y * h)
  for (let k = -8; k <= 8; k++) { set(fx + k, fy, [255, 0, 0]); set(fx, fy + k, [255, 0, 0]); set(fx + k, fy + 1, [255, 255, 255]) }
  return { ...img, data: out }
}
function png(img: Img): Buffer {
  const { width: w, height: h, data } = img
  const raw = Buffer.alloc((w * 4 + 1) * h)
  for (let y = 0; y < h; y++) { raw[y * (w * 4 + 1)] = 0; Buffer.from(data.buffer, data.byteOffset + y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1) }
  const crcT = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0 })
  const crc = (b: Buffer) => { let c = 0xffffffff; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0 }
  const chunk = (t: string, b: Buffer) => { const len = Buffer.alloc(4); len.writeUInt32BE(b.length); const tb = Buffer.concat([Buffer.from(t), b]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(tb)); return Buffer.concat([len, tb, c]) }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))])
}
