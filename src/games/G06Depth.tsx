import { useEffect, useState, type ReactNode } from 'react'
import { gameById } from '../data'
import { Avatar, avatarEye } from '../components/figure'
import { GameShell, ResultPanel, TaskTabs, pick, randInt, rand, useGameRecord, useRounds, type Check, type Level } from './common'

interface D { fg: boolean; fgBlur: number; fgX: number; haze: number; bgBlur: number; overlap: boolean; subjX: number; subjDepth: number }
const sky = [214, 226, 236]
const mix = (c: number[], t: number) => `rgb(${c.map((v, i) => Math.round(v + (sky[i] - v) * t)).join(',')})`

function subj(d: D) {
  const h = 170 - d.subjDepth * 100 // 奥へ行くほど小さく
  const y = 205 - d.subjDepth * 55
  return { x: d.subjX, y, h, eye: avatarEye(d.subjX, y, h) }
}
const fgFlowers = (d: D) => [[d.fgX - 30, 185, 30], [d.fgX, 200, 34], [d.fgX + 28, 178, 26], [d.fgX + 10, 160, 20]] as const
const covers = (d: D) => d.fg && fgFlowers(d).some(([x, y, r]) => { const e = subj(d).eye; return Math.hypot(x - e.x, y - e.y) < r + 10 })

interface Task { title: string; goal: string; judge: (d: D) => { checks: Check[]; score: number; explain: ReactNode } }

const cueChecks = (d: D): Check[] => [
  { label: '前景（手前の要素）', ok: d.fg && d.fgBlur >= 0.3, detail: d.fg ? (d.fgBlur >= 0.3 ? 'ボケた前景が手前の層を作っています' : '前景がくっきりして主役と競っています。ボカしましょう') : '前景がありません' },
  { label: '空気遠近法（霞み）', ok: d.haze >= 0.35, detail: `霞み ${Math.round(d.haze * 100)}%（遠い山ほど淡くなる）` },
  { label: '重なり（オーバーラップ）', ok: d.overlap, detail: d.overlap ? '柱が背景を隠し、前後関係が明確です' : '物の重なりがありません' },
  { label: '背景ボケ', ok: d.bgBlur >= 0.2 && d.bgBlur <= 0.75, detail: `背景ボケ ${Math.round(d.bgBlur * 100)}%（適度：20〜75%）` },
  { label: '前景が顔を隠していない', ok: !covers(d), detail: covers(d) ? '前景の花が顔に重なっています' : 'OK' },
]

const tasks: Task[] = [
  { title: '奥行きのある風景ポートレート', goal: '前景・重なり・霞み・ボケなど、複数の奥行きの手がかりを組み合わせて立体的な写真にしましょう（4つ以上が目標）。',
    judge: (d) => { const cs = cueChecks(d); const n = cs.slice(0, 4).filter((c) => c.ok).length; const face = cs[4].ok
      return { checks: cs, score: Math.min(100, n * 22 + (face ? 12 : -20)), explain: <p>奥行きの手がかりは「重ねるほど強く」なります。前景（観客の位置）・中景（主役）・背景（世界）の3層を作り、重なり・大きさの差・霞み・ボケを組み合わせましょう。ただし、どの手がかりも主役（顔）を邪魔しないことが前提です。</p> } } },
  { title: '前ボケで柔らかく', goal: '手前に花を入れて大きくボカし、柔らかくのぞき見るような雰囲気を作りましょう。顔は隠さないように。',
    judge: (d) => { const fg = d.fg; const blur = d.fgBlur >= 0.55; const face = !covers(d)
      return { checks: [
        { label: '前景がある', ok: fg, detail: fg ? 'OK' : '前景をオンにしましょう' },
        { label: '前景を大きくボカしている', ok: blur, detail: `前景ボケ ${Math.round(d.fgBlur * 100)}%（目安：55%以上）` },
        { label: '顔を隠していない', ok: face, detail: face ? '前景は画面の端に寄っています' : '花の位置をずらしましょう' },
      ], score: (fg ? 30 : 0) + (blur ? 35 : 0) + (face && fg ? 35 : 0), explain: <p>前ボケは、カメラを手前の物（花・葉・布）に近づけて撮ると生まれます。色のにじみが画面に柔らかさを加え、「そっとのぞいている」視点を作ります。VRChatではカメラを前景オブジェクトに近づけ、ピントはアバターに合わせます。前景は画面の端に置き、主役の顔にかからないように。</p> } } },
  { title: '空気遠近法', goal: 'ボケに頼らず、霞みの強さで遠い山ほど淡く見せ、空気の厚みを表現しましょう。',
    judge: (d) => { const haze = d.haze >= 0.55; const sharp = d.bgBlur <= 0.3; const small = d.subjDepth >= 0.3
      return { checks: [
        { label: '霞みが強い', ok: haze, detail: `霞み ${Math.round(d.haze * 100)}%（目安：55%以上）` },
        { label: 'ボケに頼っていない', ok: sharp, detail: `背景ボケ ${Math.round(d.bgBlur * 100)}%（目安：30%以下）` },
        { label: '主役を少し奥に置き風景を見せる', ok: small, detail: `主役の奥行き ${Math.round(d.subjDepth * 100)}%` },
      ], score: (haze ? 45 : d.haze * 60) + (sharp ? 30 : 0) + (small ? 25 : 0), explain: <p>遠くのものほど明度が上がり（空の色に近づき）、彩度とコントラストが下がるのが空気遠近法です。ボケがなくても、山の層の明暗差だけで深い奥行きが生まれます。VRChatではフォグのあるワールドを選ぶか、編集で遠景に霞みを足します。</p> } } },
]

export default function G06Depth() {
  const game = gameById.g06
  const [level, setLevel] = useState<Level>(1)
  const r = useRounds(tasks)
  const [d, setD] = useState<D>({ fg: false, fgBlur: 0, fgX: 150, haze: 0, bgBlur: 0, overlap: false, subjX: 170, subjDepth: 0.2 })
  useEffect(() => {
    setD({ fg: pick([true, false]), fgBlur: +rand(0, 0.4).toFixed(2), fgX: randInt(0, 300), haze: +rand(0, 0.35).toFixed(2), bgBlur: +rand(0, 0.5).toFixed(2), overlap: false, subjX: randInt(60, 240), subjDepth: +rand(0, 0.6).toFixed(2) })
  }, [r.round]) // eslint-disable-line react-hooks/exhaustive-deps
  const record = useGameRecord('g06')
  const res0 = r.done ? r.task.judge(d) : null
  // 難易度：むずかしいでは減点を強める（判定の甘さを調整）
  const res = res0 && { ...res0, score: Math.max(0, Math.round(level === 1 ? Math.min(100, res0.score * 1.1) : level === 3 ? res0.score * 0.9 : res0.score)) }
  const s = subj(d)
  const layers = [[120, 140, 160], [92, 112, 128], [64, 82, 96]]

  return (
    <GameShell game={game} level={level} onLevel={setLevel}
      howTo={['右のパネルで、前景（花）・霞み・背景ボケ・重なり（柱）・主役の位置と奥行きを調整します。', 'プレビューを見ながら、課題の奥行き表現を作ったら「判定する」。']}
      hints={['奥行きの手がかりは「重なり・大きさの差・ボケ・霞み・線遠近法」です。', '前景は画面の端に置くと主役を邪魔しません。']}>
      <TaskTabs labels={tasks.map((x) => x.title)} index={r.index} onPick={(i) => r.goto(i)} onRandom={r.random} />
      <div className="card task-box"><h2>課題：{r.task.title}</h2><p>{r.task.goal}</p></div>
      <div className="stage-wrap">
        <div className="stage">
          <svg viewBox="0 0 300 200">
            <defs>
              <filter id="g6bg" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation={d.bgBlur * 5} /></filter>
              <filter id="g6fg" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation={d.fgBlur * 9} /></filter>
            </defs>
            <rect width={300} height={200} fill={`rgb(${sky.join(',')})`} />
            <g filter="url(#g6bg)">
              {layers.map((c, i) => {
                const far = 2 - i // 0=近
                const t = Math.min(0.92, d.haze * (0.35 + far * 0.32))
                const base = 70 + i * 22
                return <path key={i} d={`M0,${base} ${Array.from({ length: 7 }).map((_, k) => `L${k * 50 + 25},${base - 22 - ((k + i * 2) % 3) * 10} L${k * 50 + 50},${base}`).join(' ')} L300,200 L0,200 Z`} fill={mix(c, t)} />
              })}
              <rect y={150} width={300} height={50} fill={mix([110, 140, 90], d.haze * 0.15)} />
            </g>
            {d.overlap && <rect x={s.x + s.h * 0.12} y={40} width={22} height={170} fill="#6f6255" />}
            <Avatar x={s.x} y={s.y} h={s.h} facing={-1} />
            {d.fg && <g filter="url(#g6fg)">{fgFlowers(d).map(([x, y, rr], i) => <circle key={i} cx={x} cy={y} r={rr} fill={['#e87aa0', '#f3a6bf', '#d9668e', '#f6c0d0'][i]} />)}</g>}
          </svg>
        </div>
        <div className="controls card">
          <label className="check"><input type="checkbox" checked={d.fg} onChange={(e) => setD({ ...d, fg: e.target.checked })} /> 前景（手前の花）を入れる</label>
          {d.fg && <>
            <label className="ctrl"><span className="ctrl-row"><span>前景ボケ</span><span>{Math.round(d.fgBlur * 100)}%</span></span><input type="range" min={0} max={100} value={d.fgBlur * 100} onChange={(e) => setD({ ...d, fgBlur: +e.target.value / 100 })} /></label>
            <label className="ctrl"><span className="ctrl-row"><span>前景の位置</span><span /></span><input type="range" min={0} max={300} value={d.fgX} onChange={(e) => setD({ ...d, fgX: +e.target.value })} /></label>
          </>}
          <label className="ctrl"><span className="ctrl-row"><span>霞み（空気遠近法）</span><span>{Math.round(d.haze * 100)}%</span></span><input type="range" min={0} max={100} value={d.haze * 100} onChange={(e) => setD({ ...d, haze: +e.target.value / 100 })} /></label>
          <label className="ctrl"><span className="ctrl-row"><span>背景ボケ</span><span>{Math.round(d.bgBlur * 100)}%</span></span><input type="range" min={0} max={100} value={d.bgBlur * 100} onChange={(e) => setD({ ...d, bgBlur: +e.target.value / 100 })} /></label>
          <label className="check"><input type="checkbox" checked={d.overlap} onChange={(e) => setD({ ...d, overlap: e.target.checked })} /> 重なり（主役の後ろに柱を置く）</label>
          <label className="ctrl"><span className="ctrl-row"><span>主役の左右位置</span><span /></span><input type="range" min={40} max={260} value={d.subjX} onChange={(e) => setD({ ...d, subjX: +e.target.value })} /></label>
          <label className="ctrl"><span className="ctrl-row"><span>主役の奥行き（遠いほど小さく）</span><span>{Math.round(d.subjDepth * 100)}%</span></span><input type="range" min={0} max={100} value={d.subjDepth * 100} onChange={(e) => setD({ ...d, subjDepth: +e.target.value / 100 })} /></label>
          <div className="btn-row"><button type="button" className="btn" onClick={() => { r.submit(); const j = r.task.judge(d); record(level === 1 ? Math.min(100, j.score * 1.1) : level === 3 ? j.score * 0.9 : j.score) }}>判定する</button></div>
        </div>
      </div>
      {res && <ResultPanel score={res.score} checks={res.checks} explain={res.explain} onRetry={() => r.retry()} onReroll={r.reroll} onNext={() => r.next()} />}
    </GameShell>
  )
}
