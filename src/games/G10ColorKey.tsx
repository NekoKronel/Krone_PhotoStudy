import { useEffect, useState, type ReactNode } from 'react'
import { gameById } from '../data'
import { Avatar } from '../components/figure'
import { GameShell, ResultPanel, TaskTabs, randInt, clamp, useGameRecord, useRounds, type Check, type Level } from './common'

interface Key { skyH: number; skyS: number; light: number; lightH: number; shadowH: number; accentH: number; accent: boolean }
const hd = (a: number, b: number) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d }
const warm = (h: number) => h <= 60 || h >= 330
const cool = (h: number) => h >= 170 && h <= 280
const hsl = (h: number, s: number, l: number) => `hsl(${Math.round(h)} ${Math.round(s)}% ${Math.round(l)}%)`

/** カラーキーのサムネイル：空（ドミナント）・光の色・影の色・アクセントで小さな場面を描く */
function KeyScene({ k, w = 300, h = 170, id }: { k: Key; w?: number; h?: number; id: string }) {
  const L = k.light // 全体の明るさ 10..90
  return (
    <svg viewBox="0 0 300 170" width={w} height={h} style={{ display: 'block', width: '100%', height: 'auto' }}>
      <defs><linearGradient id={`ks${id}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={hsl(k.skyH, k.skyS, L * 0.75)} /><stop offset="1" stopColor={hsl((k.skyH + k.lightH) / 2, k.skyS * 0.8, clamp(L * 1.05, 5, 92))} /></linearGradient></defs>
      <rect width={300} height={170} fill={`url(#ks${id})`} />
      <circle cx={230} cy={60} r={16} fill={hsl(k.lightH, 85, clamp(L + 25, 30, 95))} opacity={0.9} />
      {/* 建物：光の当たる面と影の面 */}
      {[20, 70, 120].map((x, i) => (
        <g key={x}>
          <rect x={x} y={70 + i * 8} width={34} height={100} fill={hsl(k.shadowH, 35, clamp(L * 0.35, 4, 45))} />
          <rect x={x + 34} y={70 + i * 8} width={12} height={100} fill={hsl(k.lightH, 55, clamp(L * 0.8, 10, 85))} />
        </g>
      ))}
      <rect y={140} width={300} height={30} fill={hsl(k.shadowH, 30, clamp(L * 0.3, 3, 40))} />
      <Avatar x={200} y={160} h={70} silhouette={L < 30} cloth={hsl(k.shadowH, 30, clamp(L * 0.5, 10, 60))} fill={hsl(k.lightH, 45, clamp(L * 0.95, 20, 88))} />
      {k.accent && <><circle cx={176} cy={118} r={5} fill={hsl(k.accentH, 90, 58)} /><circle cx={176} cy={118} r={12} fill={hsl(k.accentH, 90, 58)} opacity={0.25} /></>}
    </svg>
  )
}

interface Task { title: string; story: string; judge: (k: Key, tol: number) => { checks: Check[]; score: number; explain: ReactNode } }
const tasks: Task[] = [
  { title: '夕方の別れ', story: '夕暮れの駅。別れのあとの、温かくて切ないひととき。',
    judge: (k, t) => { const c1 = warm(k.lightH); const c2 = cool(k.shadowH) || hd(k.shadowH, k.lightH) > 120; const c3 = k.light >= 35 - 5 * t && k.light <= 70; const c4 = hd(k.skyH, k.lightH) <= 70 || k.skyH >= 250
      return { score: (c1 ? 30 : 0) + (c2 ? 30 : 0) + (c3 ? 20 : 0) + (c4 ? 20 : 0), checks: [
        { label: '光が暖色（夕日）', ok: c1, detail: `光の色相 ${k.lightH}°` },
        { label: '影が寒色寄り（光と対比）', ok: c2, detail: `影の色相 ${k.shadowH}°` },
        { label: '明るさが中くらい', ok: c3, detail: `全体の明るさ ${k.light}%（目安：35〜70%）` },
        { label: '空が夕方の色（橙〜紫）', ok: c4, detail: `空の色相 ${k.skyH}°` },
      ], explain: <p>夕方のカラーキーの基本は「暖かい光と、寒色寄りの影」です。日なたは夕日の橙、影は空の青紫を映すので、光と影の色温度差が自然に生まれます。この温度差が「温かさ」と「切なさ」を同時に表現します。</p> } } },
  { title: '雨の夜の街', story: 'ネオンが濡れた路面に映る、静かな雨の夜。孤独と、ひとつだけの灯り。',
    judge: (k, t) => { const c1 = k.light <= 35 + 5 * t; const c2 = cool(k.skyH); const c3 = k.accent && hd(k.accentH, k.skyH) >= 100
      return { score: (c1 ? 35 : 0) + (c2 ? 35 : 0) + (c3 ? 30 : 0), checks: [
        { label: '暗いキー（ローキー）', ok: c1, detail: `全体の明るさ ${k.light}%（目安：35%以下）` },
        { label: 'ドミナントが寒色', ok: c2, detail: `空の色相 ${k.skyH}°` },
        { label: '対比の強いアクセント（灯り）', ok: c3, detail: k.accent ? `アクセントと空の色相差 ${Math.round(hd(k.accentH, k.skyH))}°（目安：100°以上）` : 'アクセントがオフです' },
      ], explain: <p>夜のシーンは暗いキーと寒色のドミナントが基本です。そこに補色寄りのアクセント（暖色のネオンや窓の灯り）を少しだけ置くと、孤独の中の温もり、あるいは都会のきらめきが生まれます。</p> } } },
  { title: '夏の昼の冒険', story: '入道雲と真っ青な空。これから冒険に出発する、明るくワクワクする昼。',
    judge: (k, t) => { const c1 = k.light >= 65 - 5 * t; const c2 = k.skyH >= 185 && k.skyH <= 235 && k.skyS >= 50; const c3 = hd(k.lightH, 50) <= 40 || k.lightH <= 70
      return { score: (c1 ? 35 : 0) + (c2 ? 40 : 0) + (c3 ? 25 : 0), checks: [
        { label: '明るいキー（ハイキー寄り）', ok: c1, detail: `全体の明るさ ${k.light}%（目安：65%以上）` },
        { label: '鮮やかな青空', ok: c2, detail: `空 ${k.skyH}° / 彩度 ${k.skyS}%` },
        { label: '光は白〜淡い黄色', ok: c3, detail: `光の色相 ${k.lightH}°` },
      ], explain: <p>真昼の光は明るく、空は彩度の高い青になります。明るいキーと高彩度の空、少し黄色寄りの日差しで、爽快さと前向きなエネルギーを表現できます。</p> } } },
  { title: '冬の朝の静けさ', story: '雪の積もった朝。音のない、淡く澄んだ時間。',
    judge: (k, t) => { const c1 = cool(k.skyH); const c2 = k.skyS <= 40 + 10 * t; const c3 = k.light >= 55 - 5 * t
      return { score: (c1 ? 35 : 0) + (c2 ? 35 : 0) + (c3 ? 30 : 0), checks: [
        { label: '寒色のドミナント', ok: c1, detail: `空の色相 ${k.skyH}°` },
        { label: '彩度を抑えている（淡い）', ok: c2, detail: `空の彩度 ${k.skyS}%（目安：40%以下）` },
        { label: '明るいキー', ok: c3, detail: `全体の明るさ ${k.light}%` },
      ], explain: <p>雪の朝は、明るく、彩度が低く、寒色寄りの「淡い」キーが似合います。彩度を下げるほど静けさと透明感が増します。アクセントを入れるなら、マフラーの赤など小さな一点にとどめましょう。</p> } } },
]

export default function G10ColorKey() {
  const game = gameById.g10
  const [level, setLevel] = useState<Level>(1)
  const r = useRounds(tasks)
  const [k, setK] = useState<Key>({ skyH: 120, skyS: 50, light: 50, lightH: 120, shadowH: 120, accentH: 0, accent: false })
  const [script, setScript] = useState<Record<number, Key>>({})
  useEffect(() => {
    setK({ skyH: randInt(0, 359), skyS: randInt(20, 80), light: randInt(25, 75), lightH: randInt(0, 359), shadowH: randInt(0, 359), accentH: randInt(0, 359), accent: false })
  }, [r.round]) // eslint-disable-line react-hooks/exhaustive-deps
  const record = useGameRecord('g10')
  const tol = level === 1 ? 1.4 : level === 2 ? 1 : 0.6
  const res = r.done ? r.task.judge(k, tol) : null
  const sl = (name: keyof Key, label: string, min: number, max: number, unit: string, hue = false) => (
    <label className="ctrl"><span className="ctrl-row small"><span>{label}</span><span>{k[name] as number}{unit}</span></span>
      <input type="range" min={min} max={max} value={k[name] as number} onChange={(e) => setK({ ...k, [name]: +e.target.value })} />{hue && <span className="hue-bar" aria-hidden />}</label>
  )

  return (
    <GameShell game={game} level={level} onLevel={setLevel}
      howTo={['物語の一場面を読み、その雰囲気に合う「カラーキー」（色と光の設計図）を作ります。', '空（ドミナント）・全体の明るさ・光の色・影の色・アクセントを調整します。プレビューは小さな場面として描かれます。', '判定すると、そのキーが下の「カラースクリプト」に並びます。4つ作ると、物語全体の色の流れが見えます。']}
      hints={['光の色と影の色は、色温度を逆にすると自然でメリハリが出ます（暖かい光→寒色の影）。', '明るさ（キー）は雰囲気を最も大きく左右します。まず明るさから決めましょう。']}>
      <TaskTabs labels={tasks.map((x) => x.title)} index={r.index} onPick={(i) => r.goto(i)} onRandom={r.random} />
      <div className="card task-box"><h2>シーン：{r.task.title}</h2><p>{r.task.story}</p></div>
      <div className="stage-wrap">
        <div className="stage"><KeyScene k={k} id="main" /></div>
        <div className="controls card">
          {sl('skyH', '空の色相（ドミナント）', 0, 359, '°', true)}
          {sl('skyS', '空の彩度', 0, 100, '%')}
          {sl('light', '全体の明るさ（キー）', 10, 90, '%')}
          {sl('lightH', '光の色相', 0, 359, '°', true)}
          {sl('shadowH', '影の色相', 0, 359, '°', true)}
          <label className="check"><input type="checkbox" checked={k.accent} onChange={(e) => setK({ ...k, accent: e.target.checked })} /> アクセント（小さな灯り）を入れる</label>
          {k.accent && sl('accentH', 'アクセントの色相', 0, 359, '°', true)}
          <div className="btn-row"><button type="button" className="btn" onClick={() => { r.submit(); setScript((s) => ({ ...s, [r.index]: k })); record(r.task.judge(k, tol).score) }}>判定する</button></div>
        </div>
      </div>
      {res && <ResultPanel score={Math.round(res.score)} checks={res.checks} explain={res.explain} onRetry={() => r.retry()} onReroll={r.reroll} onNext={() => r.next()} nextLabel="次のシーンへ" />}
      <section className="card">
        <h2>あなたのカラースクリプト</h2>
        <p className="muted small">判定したカラーキーがシーン順に並びます。並べて見ると、物語の感情の流れを色で設計できているか確認できます（このページを離れると消えます）。</p>
        <div className="choice-grid">
          {tasks.map((tk, i) => (
            <div key={i} className="choice-card">
              {script[i] ? <KeyScene k={script[i]} id={`s${i}`} /> : <div style={{ aspectRatio: '300/170', display: 'grid', placeItems: 'center' }} className="muted small">未作成</div>}
              <span className="small">{i + 1}. {tk.title}</span>
            </div>
          ))}
        </div>
      </section>
    </GameShell>
  )
}
