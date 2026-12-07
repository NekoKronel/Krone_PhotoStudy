// 画像分解の回帰テスト：npm run test:decompose（-v で全所見を表示）
import { debugInfo, decompose } from '../src/lib/decompose.ts'
import { fixtures } from './decompose-fixtures.ts'

const verbose = process.argv.includes('-v')
const only = process.argv.find((a) => !a.startsWith('-') && fixtures[a])
let fail = 0
for (const [name, fx] of Object.entries(fixtures)) {
  if (only && name !== only) continue
  const t0 = performance.now()
  const d = decompose(fx.img() as unknown as ImageData, undefined, fx.kind)
  const ms = Math.round(performance.now() - t0)
  const ids = d.findings.map((f) => f.id)
  const missing = fx.expect.filter((e) => !ids.includes(e))
  const wrong = (fx.forbid ?? []).filter((e) => ids.includes(e))
  for (const [id, t] of Object.entries(fx.expectText ?? {})) { const f = d.findings.find((x) => x.id === id); if (f && !f.result.includes(t)) missing.push(`${id}の文に「${t}」`) }
  for (const id of Object.keys(fx.maxCertainty ?? {})) { const f = d.findings.find((x) => x.id === id); if (f && f.certainty === 'high') wrong.push(`${id}の確度が高い`) }
  const ok = !missing.length && !wrong.length
  if (!ok) fail++
  console.log(`${ok ? 'OK ' : 'NG '} ${name.padEnd(15)} ${ms}ms  ${missing.length ? `不足: ${missing.join(',')} ` : ''}${wrong.length ? `誤検出: ${wrong.join(',')}` : ''}`)
  if (verbose || !ok) console.log('      debug', Object.entries(debugInfo).map(([k, v]) => `${k}=${typeof v === 'number' ? v.toFixed(3) : v}`).join(' '))
  for (const k in debugInfo) delete debugInfo[k]
  if (verbose || !ok) for (const f of d.findings) console.log(`      ${f.certainty.padEnd(8)} ${f.id.padEnd(20)} ${f.evidence}`)
}
if (fail) { console.error(`${fail}件の画像で期待と異なる結果`); process.exit(1) }
console.log('画像分解テスト OK')
