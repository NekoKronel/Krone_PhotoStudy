// 全ページの表示確認（スモークテスト）
// 使い方：別のターミナルで `npm run build && npx vite preview --port 4173` を起動してから
//   npm run smoke            （既定：http://localhost:4173/ ）
//   npm run smoke -- <URL>   （例：公開サイト）
// 各ページに h1 があること、図解・用語の参照切れがないこと、JSエラーがないこと、
// スマホ幅で横スクロールが出ないことを確認する。
import { createRequire } from 'node:module'
import { categories, games, techniques, terms } from '../src/data/index.ts'

const require = createRequire(import.meta.url)
const { chromium } = require('playwright')
const base = (process.argv[2] ?? 'http://localhost:4173/').replace(/\/?$/, '/') + '#'

const routes = [
  '/', '/learn', '/techniques', '/games', '/glossary', '/references', '/progress', '/planner', '/review', '/works', '/analyze', '/sync',
  ...categories.map((c) => `/learn/${c.id}`), ...techniques.map((t) => `/technique/${t.id}`),
  ...games.map((g) => `/games/${g.id}`), ...terms.slice(0, 20).map((t) => `/glossary/${t.id}`),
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
const m = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
for (const r of ['/', '/learn', '/games/g01', '/planner', '/analyze', '/progress']) {
  await m.goto(base + r)
  await m.waitForTimeout(250)
  const sw = await m.evaluate(() => document.documentElement.scrollWidth)
  if (sw > 390) errors.push(`mobile ${r}: 横スクロール（幅 ${sw}px）`)
}
await browser.close()
console.log(`${routes.length}ページ＋スマホ6ページを確認`)
if (errors.length) { console.error(errors.join('\n')); process.exit(1) }
console.log('スモークテスト OK')
