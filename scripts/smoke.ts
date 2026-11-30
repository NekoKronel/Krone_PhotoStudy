// 全ページの表示確認（スモークテスト）
// 使い方：別のターミナルで `npm run build && npx vite preview --port 4173` を起動してから
//   npm run smoke            （既定：http://localhost:4173/ ）
//   npm run smoke -- <URL>   （例：公開サイト）
// 各ページに h1 があること、図解・用語の参照切れがないこと、JSエラーがないこと、
// スマホ幅で横スクロールが出ないことを確認する。
import { createRequire } from 'node:module'
import { categories, games, techniques, terms, recipes, gimmicks } from '../src/data/studio.ts'

const require = createRequire(import.meta.url)
const { chromium } = require('playwright')
const base = (process.argv[2] ?? 'http://localhost:4173/').replace(/\/?$/, '/') + '#'

const routes = [
  '/', '/learn', '/techniques', '/games', '/glossary', '/references', '/progress', '/planner', '/review', '/works', '/analyze', '/studio', '/recipes', '/gimmicks', '/sync', '/changelog', '/simulator/lens',
  ...categories.map((c) => `/learn/${c.id}`), ...techniques.map((t) => `/technique/${t.id}`),
  ...games.map((g) => `/games/${g.id}`), ...recipes.map((r) => `/recipes/${r.id}`), ...gimmicks.map((g) => `/gimmicks/${g.id}`), ...terms.slice(0, 20).map((t) => `/glossary/${t.id}`),
]

const browser = await chromium.launch()
const errors: string[] = []
const page = await browser.newPage({ viewport: { width: 1360, height: 900 } })
page.on('pageerror', (e: Error) => errors.push(`pageerror: ${e.message}`))
page.on('console', (m: { type(): string; text(): string }) => m.type() === 'error' && errors.push(`console: ${m.text()}`))
for (const r of routes) {
  await page.goto(base + r)
  // ゲームは遅延読み込みなので、見出しが出るまで待つ
  const ok = await page.locator('h1').first().waitFor({ timeout: 8000 }).then(() => true, () => false)
  if (!ok) errors.push(`${r}: h1 がない`)
  const missing = await page.locator('.diagram-missing, .term-missing').count()
  if (missing) errors.push(`${r}: 図解または用語の参照切れ ${missing}件`)
}
// 写真分解スタジオ：合成画像（夕日・道・人物）をアップロードし、分析→保存→保存済みページの表示まで確認する
{
  const scene = `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="600"><defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b2a5a"/><stop offset=".6" stop-color="#ffc27a"/></linearGradient></defs><rect width="900" height="600" fill="url(#s)"/><circle cx="420" cy="330" r="60" fill="#fff8e0"/><rect y="360" width="900" height="240" fill="#2a2230"/><g stroke="#c9a070" stroke-width="5"><line x1="420" y1="360" x2="40" y2="600"/><line x1="450" y1="360" x2="860" y2="600"/><line x1="400" y1="360" x2="0" y2="520"/></g><rect x="580" y="200" width="60" height="300" rx="25" fill="#1c1420"/></svg>`
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } })
  const p = await ctx.newPage()
  p.on('pageerror', (e: Error) => errors.push(`studio pageerror: ${e.message}`))
  await p.setContent(`<body style="margin:0">${scene}</body>`)
  const png = await p.screenshot({ type: 'png', clip: { x: 0, y: 0, width: 900, height: 600 } })
  await p.goto(base + '/studio')
  await p.locator('input[type=file]').first().setInputFiles({ name: 'scene.png', mimeType: 'image/png', buffer: png })
  await p.getByRole('button', { name: '3. 分析を開始' }).click()
  const cards = await p.locator('.fcard').first().waitFor({ timeout: 20000 }).then(() => p.locator('.fcard').count(), () => 0)
  if (cards < 8) errors.push(`studio: 分析結果のカードが少ない（${cards}件）`)
  for (const t of ['撮影レシピ', '学ぶ', '再現・Before/After']) { await p.locator('.studio-tabs button', { hasText: t }).click(); await p.waitForTimeout(100) }
  for (const mode of ['構図', '光源', '色彩', '奥行き', '視線', 'イラスト']) { const b = p.locator('.seg.modes button', { hasText: mode }); if (await b.isEnabled()) await b.click() }
  await p.getByRole('button', { name: '分析結果を保存' }).click()
  await p.waitForURL(/#\/studio\/.+/, { timeout: 8000 }).catch(() => errors.push('studio: 保存後に分析ページへ移動しない'))
  const saved = await p.locator('.fcard').first().waitFor({ timeout: 15000 }).then(() => true, () => false)
  if (!saved) errors.push('studio: 保存した分析を表示できない')
  // 画像URL：同じサイトの画像は分析でき、読み込めないURLは案内が出る（外部サイトには接続しない）
  const origin = base.replace(/#$/, '')
  await p.goto(base + '/studio')
  await p.getByLabel('分析する画像のURL').fill(origin + 'favicon.svg')
  await p.getByRole('button', { name: 'URLの画像を使う' }).click()
  const urlOk = await p.getByRole('button', { name: '3. 分析を開始' }).waitFor({ timeout: 15000 }).then(() => true, () => false)
  if (!urlOk) errors.push('studio: 同じサイトの画像URLを使えない')
  else {
    await p.getByRole('button', { name: '3. 分析を開始' }).click()
    if (!(await p.locator('.fcard').first().waitFor({ timeout: 20000 }).then(() => true, () => false))) errors.push('studio: 画像URLの分析結果が出ない')
  }
  await p.getByLabel('分析する画像のURL').fill(origin + 'no-such-image.png')
  await p.getByRole('button', { name: 'URLの画像を使う' }).click()
  if (!(await p.getByText('画像を読み込めませんでした。URLが画像そのもの').waitFor({ timeout: 20000 }).then(() => true, () => false))) errors.push('studio: 読み込めないURLの案内が出ない')
  await ctx.close()
}
const m = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
for (const r of ['/', '/learn', '/games/g01', '/planner', '/studio', '/recipes/r-fisheye-portrait', '/progress']) {
  await m.goto(base + r)
  await m.waitForTimeout(250)
  const sw = await m.evaluate(() => document.documentElement.scrollWidth)
  if (sw > 390) errors.push(`mobile ${r}: 横スクロール（幅 ${sw}px）`)
}
await browser.close()
console.log(`${routes.length}ページ＋スマホ7ページ＋写真分解スタジオの操作を確認`)
if (errors.length) { console.error(errors.join('\n')); process.exit(1) }
console.log('スモークテスト OK')
