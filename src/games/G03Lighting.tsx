import { useMemo, useEffect, useRef, useState, type ReactNode } from 'react'
import { gameById } from '../data'
import { GameShell, ResultPanel, TaskTabs, pick, randInt, rand, clamp, useGameRecord, useRounds, type Check, type Level } from './common'

export interface Light { az: number; el: number; key: number; soft: number; fill: number; rim: number; toon: boolean }

const SIZE = 340

/** 球体の頭部（目と鼻つき）を、キー・フィル・リムの3灯でピクセル単位に陰影計算する */
export function renderHead(ctx: CanvasRenderingContext2D, L: Light) {
  const img = ctx.createImageData(SIZE, SIZE)
  const a = (L.az * Math.PI) / 180, e = (L.el * Math.PI) / 180
  const ld = [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)] // z+ = カメラ側
  const fd = [-ld[0] * 0.9, 0.15, Math.max(0.35, Math.abs(ld[2]))]
  const fl = Math.hypot(fd[0], fd[1], fd[2]); fd[0] /= fl; fd[1] /= fl; fd[2] /= fl
  const back = Math.max(0, -ld[2]) // 背後からの光ほどリムが強い
  const cx = SIZE / 2, cy = SIZE * 0.46, R = SIZE * 0.32
  const skin = [236, 205, 186]
  const smooth = (x: number) => {
    const w = 0.05 + L.soft * 0.55
    const t = clamp((x + w * 0.3) / w, 0, 1)
    return t * t * (3 - 2 * t)
  }
  for (let py = 0; py < SIZE; py++) {
    for (let px = 0; px < SIZE; px++) {
      const i = (py * SIZE + px) * 4
      const x = (px - cx) / R, y = -(py - cy) / R
      const r2 = x * x + y * y
      // 背景（暗め）＋床の影
      let col = [44 + py * 0.08, 47 + py * 0.08, 58 + py * 0.08]
      const gy = (py - SIZE * 0.86) / (SIZE * 0.06)
      const sx = (px - cx + ld[0] * R * 1.4 * (1 - ld[1])) / (R * (1.1 + L.soft * 0.4))
      if (gy > -1.6) {
        const sh = sx * sx + gy * gy
        const k = L.key * (1 - L.soft * 0.6) * Math.max(0, ld[1] + 0.3)
        if (sh < 1) col = col.map((c) => c * (1 - 0.55 * k * (1 - sh))) as typeof col
      }
      if (r2 < 1) {
        let z = Math.sqrt(1 - r2)
        let nx = x, ny = y
        // 鼻の隆起（法線を少し傾ける）
        // 高さ h = A·exp(-(x²/sx² + (y+0.12)²/sy²)) の勾配で法線を傾ける
        const sx2 = 0.13 * 0.13, sy2 = 0.22 * 0.22
        const hb = 0.03 * Math.exp(-(x * x / sx2 + (y + 0.12) * (y + 0.12) / sy2))
        nx += ((2 * x) / sx2) * hb
        ny += ((2 * (y + 0.12)) / sy2) * hb
        const nl = Math.hypot(nx, ny, z); nx /= nl; ny /= nl; z /= nl
        let d = nx * ld[0] + ny * ld[1] + z * ld[2]
        let df = nx * fd[0] + ny * fd[1] + z * fd[2]
        if (L.toon) { d = d > 0.05 ? 1 : 0.35 * smooth(d); df = df > 0.2 ? 1 : 0 }
        const diff = smooth(d) * L.key
        const fill = Math.max(0, df) * L.fill * 0.6
        const rim = Math.pow(1 - z, 2.4) * L.rim * (0.4 + back * 1.2)
        const amb = 0.08
        const lit = amb + diff + fill
        col = [skin[0] * lit + 255 * rim, skin[1] * lit + 240 * rim, skin[2] * lit + 210 * rim]
        // 目
        for (const ex of [-0.34, 0.34]) {
          const dx = (x - ex) / 0.11, dy = (y - 0.08) / 0.15
          if (dx * dx + dy * dy < 1) col = col.map((c) => c * 0.22) as typeof col
        }
        // 口
        const mx = x / 0.17, my = (y + 0.42) / 0.04
        if (mx * mx + my * my < 1) col = col.map((c) => c * 0.55) as typeof col
      }
      // 髪（上部）
      if (r2 < 1.12 && y > 0.25 + Math.abs(x) * 0.15 && r2 > 0.0) {
        const hz = Math.sqrt(Math.max(0, 1.12 - r2))
        const hd = (x * ld[0] + y * ld[1] + hz * ld[2]) / Math.sqrt(1.12)
        const rimH = Math.pow(1 - hz / 1.06, 2) * L.rim * (0.4 + back * 1.4)
        const v = 0.08 + smooth(hd) * L.key * 0.8 + L.fill * 0.15
        col = [70 * v + 255 * rimH * 0.9, 52 * v + 230 * rimH * 0.9, 80 * v + 190 * rimH * 0.9]
      }
      img.data[i] = clamp(col[0], 0, 255); img.data[i + 1] = clamp(col[1], 0, 255); img.data[i + 2] = clamp(col[2], 0, 255); img.data[i + 3] = 255
    }
  }
  ctx.putImageData(img, 0, 0)
}

// side：出題ごとに左右（-1＝画面左、1＝画面右）をランダムに決める
interface Task { title: string; goal: string | ((side: number) => string); judge: (L: Light, tol: number, side: number) => { checks: Check[]; score: number; explain: ReactNode } }
const sideName = (s: number) => (s > 0 ? '右' : '左')
const angDiff = (a: number, b: number) => { const d = Math.abs(((a - b + 540) % 360) - 180); return d }
const near = (d: number, ok: number, zero: number) => clamp(((zero - d) / (zero - ok)) * 100, 0, 100)

const tasks: Task[] = [
  { title: '順光', goal: '光を正面（カメラ側）から当て、顔全体を明るく見やすくしましょう。',
    judge: (L, t) => { const a = near(Math.abs(L.az), 15 * t, 70 * t); const k = L.key >= 0.6; return { score: a * 0.75 + (k ? 25 : 0), checks: [{ label: '光の方向が正面', ok: a >= 70, detail: `水平角 ${L.az}°（目安：0°付近）` }, { label: '十分な明るさ', ok: k, detail: `キーの強さ ${Math.round(L.key * 100)}%` }], explain: <p>順光は顔の色や衣装の色を正確に見せられる一方、影が少ないため平面的になりがちです。説明的・記録的な写真や、明るく爽やかな印象に向きます。</p> } } },
  { title: 'サイド光', goal: (sd) => `光を画面の${sideName(sd)}側の真横から当て、顔の半分が影になるドラマチックな陰影を作りましょう。`,
    judge: (L, t, sd) => { const a = near(angDiff(L.az, 90 * sd), 12 * t, 50 * t); const f = L.fill <= 0.35; return { score: a * 0.7 + (f ? 30 : 0), checks: [{ label: '光が真横から', ok: a >= 70, detail: `水平角 ${L.az}°（目安：${90 * sd}°）` }, { label: 'フィルが弱く陰影が残る', ok: f, detail: `フィル ${Math.round(L.fill * 100)}%（目安：35%以下）` }], explain: <p>真横からの光は、明暗の境目（ターミネーター）が顔の中央を通り、鼻の影や凹凸が強調されます。フィルを弱めるほど影側が暗く、ドラマチックでミステリアスになります。</p> } } },
  { title: 'キーライト＋フィルライト', goal: (sd) => `画面の${sideName(sd)}斜め前上（約45°）からキーライトを当て、反対側のフィルで影を少しだけ明るくしましょう。`,
    judge: (L, t, sd) => { const a = near(angDiff(L.az, 45 * sd), 12 * t, 45 * t); const el = L.el >= 15 && L.el <= 55; const f = L.fill >= 0.2 && L.fill <= 0.6; return { score: a * 0.5 + (el ? 20 : 0) + (f ? 30 : 0), checks: [{ label: 'キーが斜め45°', ok: a >= 70, detail: `水平角 ${L.az}°` }, { label: 'やや上から', ok: el, detail: `高さ ${L.el}°（目安：15〜55°）` }, { label: 'フィルが適量', ok: f, detail: `フィル ${Math.round(L.fill * 100)}%（目安：20〜60%）` }], explain: <p>斜め前上からのキーライトは、ポートレートの最も基本的な光です。フィルライトは影を「消す」のではなく「どれだけ明るくするか」を調整します。キーとフィルの比で、明るく柔らかい印象からドラマチックな印象まで作り分けられます。</p> } } },
  { title: '逆光', goal: '光を被写体の背後から当て、輪郭を光らせましょう。顔が真っ暗にならないようフィルで少し起こします。',
    judge: (L, t) => { const a = near(angDiff(L.az, 180), 30 * t, 80 * t); const f = L.fill >= 0.15 && L.fill <= 0.6; return { score: a * 0.7 + (f ? 30 : 0), checks: [{ label: '光が背後から', ok: a >= 70, detail: `水平角 ${L.az}°（目安：180°付近）` }, { label: '顔を少し起こすフィル', ok: f, detail: `フィル ${Math.round(L.fill * 100)}%（目安：15〜60%。0%だとシルエットになる）` }], explain: <p>逆光は輪郭が光り、背景から被写体が浮かび上がる幻想的な光です。ただし顔は影になるため、現実ではレフ板、VRChatでは明るい床や壁の反射がある位置を選ぶ・編集でシャドウを上げることで顔を起こします。フィルなしならシルエット表現になります。</p> } } },
  { title: 'リムライト', goal: (sd) => `暗い背景から被写体を切り離すため、輪郭にリムライトを入れつつ、画面の${sideName(sd)}斜め前からのキーで顔も見せましょう。`,
    judge: (L, t, sd) => { const r = L.rim >= 0.5; const a = near(angDiff(L.az, 45 * sd), 20 * t, 60 * t); return { score: (r ? 50 : L.rim * 80) + a * 0.5, checks: [{ label: 'リムライトが強い', ok: r, detail: `リム ${Math.round(L.rim * 100)}%（目安：50%以上）` }, { label: 'キーは斜め前', ok: a >= 70, detail: `水平角 ${L.az}°` }], explain: <p>リムライトは髪や肩のふちを細く光らせ、暗い背景でも被写体の形をはっきりさせます。キー（形を見せる）＋リム（背景から分離）の組み合わせは、シネマティックなポートレートの定番です。</p> } } },
  { title: '柔らかい光', goal: (sd) => `光の硬さを調整して、影の境目がなめらかな「柔らかい光」にしましょう（画面の${sideName(sd)}斜め前から）。`,
    judge: (L, t, sd) => { const s = L.soft >= 0.6; const a = near(angDiff(L.az, 45 * sd), 20 * t, 60 * t); return { score: (s ? 60 : L.soft * 90) + a * 0.4, checks: [{ label: '柔らかさ', ok: s, detail: `柔らかさ ${Math.round(L.soft * 100)}%（目安：60%以上）` }, { label: '斜め前から', ok: a >= 70, detail: `水平角 ${L.az}°` }], explain: <p>光源が被写体から見て大きいほど、影の境目はなめらかになります（曇り空・窓際・反射光）。柔らかい光は肌をきれいに見せ、優しく上品な印象を作ります。床の影の輪郭もぼやけることを確認しましょう。</p> } } },
]

export default function G03Lighting() {
  const game = gameById.g03
  const [level, setLevel] = useState<Level>(1)
  const r = useRounds(tasks)
  const [L, setL] = useState<Light>({ az: 130, el: 5, key: 0.7, soft: 0.3, fill: 0.05, rim: 0, toon: false })
  const ref = useRef<HTMLCanvasElement>(null)
  const record = useGameRecord('g03')
  const tol = level === 1 ? 1.5 : level === 2 ? 1 : 0.6
  useEffect(() => { const c = ref.current?.getContext('2d'); if (c) renderHead(c, L) }, [L])
  const side = useMemo(() => pick([1, -1]), [r.round]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    setL({ az: randInt(-180, 180), el: randInt(-10, 60), key: +rand(0.4, 1).toFixed(2), soft: +rand(0, 0.8).toFixed(2), fill: +rand(0, 0.5).toFixed(2), rim: 0, toon: false })
  }, [r.round]) // eslint-disable-line react-hooks/exhaustive-deps
  const res = r.done ? r.task.judge(L, tol, side) : null
  const set = (k: keyof Light) => (e: React.ChangeEvent<HTMLInputElement>) => setL({ ...L, [k]: k === 'az' || k === 'el' ? +e.target.value : +e.target.value / 100 })

  return (
    <GameShell game={game} level={level} onLevel={setLevel}
      howTo={['スライダーで光源の水平角（0°＝正面、±90°＝横、180°＝背後）と高さを動かします。', 'キーの強さ・柔らかさ・フィル（反対側からの補助光）・リム（輪郭光）を調整します。', '「トゥーン風」をオンにすると、アニメ調シェーダーのアバターに近い段階的な影になります。', '課題の光を作ったら「判定する」。']}
      hints={['水平角は真上から見た光の位置です。右に90°で、画面右側から光が当たります。', '影の部分が真っ黒なら、フィルを少し上げてみましょう。', 'VRChatでは光源を動かせないことが多いので、「光源に対して自分が回る」と考えると実践に結びつきます。']}>
      <TaskTabs labels={tasks.map((x) => x.title)} index={r.index} onPick={(i) => r.goto(i)} onRandom={r.random} />
      <div className="card task-box"><h2>課題：{r.task.title}</h2><p>{typeof r.task.goal === 'function' ? r.task.goal(side) : r.task.goal}</p></div>
      <div className="stage-wrap">
        <div className="stage" style={{ maxWidth: 420 }}>
          <canvas ref={ref} width={SIZE} height={SIZE} aria-label="光源の位置によって陰影が変わる頭部" />
          <svg viewBox="-50 -50 100 100" style={{ position: 'absolute', right: 6, top: 6, width: 72, height: 72, background: 'rgba(0,0,0,.45)', borderRadius: 8 }} aria-label="上から見た光の位置">
            <circle r={12} fill="#e8d3c4" /><rect x={-5} y={34} width={10} height={8} fill="#8fa6d8" />
            <circle cx={Math.sin((L.az * Math.PI) / 180) * 36} cy={Math.cos((L.az * Math.PI) / 180) * 36} r={6} fill="#ffd04a" />
            <text y={-38} fontSize={9} fill="#fff" textAnchor="middle">奥</text><text y={48} fontSize={9} fill="#fff" textAnchor="middle">カメラ</text>
          </svg>
        </div>
        <div className="controls card">
          <label className="ctrl"><span className="ctrl-row"><span>光の水平角</span><span>{L.az}°</span></span><input type="range" min={-180} max={180} value={L.az} onChange={set('az')} /></label>
          <label className="ctrl"><span className="ctrl-row"><span>光の高さ</span><span>{L.el}°</span></span><input type="range" min={-40} max={80} value={L.el} onChange={set('el')} /></label>
          <label className="ctrl"><span className="ctrl-row"><span>キーの強さ</span><span>{Math.round(L.key * 100)}%</span></span><input type="range" min={0} max={130} value={Math.round(L.key * 100)} onChange={set('key')} /></label>
          <label className="ctrl"><span className="ctrl-row"><span>柔らかさ（光源の大きさ）</span><span>{Math.round(L.soft * 100)}%</span></span><input type="range" min={0} max={100} value={Math.round(L.soft * 100)} onChange={set('soft')} /></label>
          <label className="ctrl"><span className="ctrl-row"><span>フィルライト</span><span>{Math.round(L.fill * 100)}%</span></span><input type="range" min={0} max={100} value={Math.round(L.fill * 100)} onChange={set('fill')} /></label>
          <label className="ctrl"><span className="ctrl-row"><span>リムライト</span><span>{Math.round(L.rim * 100)}%</span></span><input type="range" min={0} max={100} value={Math.round(L.rim * 100)} onChange={set('rim')} /></label>
          <label className="check"><input type="checkbox" checked={L.toon} onChange={(e) => setL({ ...L, toon: e.target.checked })} /> トゥーン風の影（アニメ調シェーダーの近似）</label>
          <div className="btn-row"><button type="button" className="btn" onClick={() => { r.submit(); record(r.task.judge(L, tol, side).score) }}>判定する</button></div>
        </div>
      </div>
      {res && <ResultPanel score={Math.round(res.score)} checks={res.checks} explain={res.explain} onRetry={() => r.retry()} onReroll={r.reroll} onNext={() => r.next()} />}
    </GameShell>
  )
}
