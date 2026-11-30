import { useEffect, useState, type ReactNode } from 'react'
import { gameById } from '../data'
import { Avatar } from '../components/figure'
import { GameShell, ResultPanel, TaskTabs, randInt, useGameRecord, useRounds, type Check, type Level } from './common'

type LayerKey = 'sky' | 'bld' | 'ground' | 'body' | 'face'
type V = Record<LayerKey, number> // 0=黒 100=白
const names: Record<LayerKey, string> = { sky: '空', bld: '背景の建物', ground: '地面', body: '主役の服', face: '主役の顔' }
const area: Record<LayerKey, number> = { sky: 0.33, bld: 0.32, ground: 0.2, body: 0.12, face: 0.03 }
const g = (v: number, post: boolean) => { const x = post ? (v < 34 ? 15 : v < 67 ? 50 : 88) : v; const c = Math.round(x * 2.55); return `rgb(${c},${c},${c})` }
const avg = (v: V) => (Object.keys(area) as LayerKey[]).reduce((a, k) => a + v[k] * area[k], 0)

function groups(vals: number[], gap: number) {
  const s = [...vals].sort((a, b) => a - b); const out: number[][] = []
  s.forEach((x) => { const last = out[out.length - 1]; if (last && x - last[last.length - 1] <= gap) last.push(x); else out.push([x]) })
  return out
}

interface Task { title: string; goal: string; judge: (v: V, tol: number) => { checks: Check[]; score: number; explain: ReactNode } }
const pairs: [LayerKey, LayerKey][] = [['face', 'bld'], ['sky', 'bld'], ['bld', 'ground'], ['body', 'ground'], ['body', 'bld']]

const tasks: Task[] = [
  { title: '顔に最大の明暗差', goal: '主役の顔と、その後ろの建物の明暗差を、画面の中で最も大きくしましょう。',
    judge: (v, t) => { const diffs = pairs.map(([a, b]) => ({ a, b, d: Math.abs(v[a] - v[b]) })); const face = diffs[0].d; const max = Math.max(...diffs.slice(1).map((x) => x.d)); const c1 = face >= 50 / t; const c2 = face > max
      return { score: (c1 ? 50 : face) + (c2 ? 50 : 0), checks: [
        { label: '顔と背景の明暗差が大きい', ok: c1, detail: `差 ${face}（目安：50以上）` },
        { label: 'それが画面で一番大きい差', ok: c2, detail: `他の最大の差 ${max}（${diffs.slice(1).sort((x, y) => y.d - x.d)[0].a}↔${diffs.slice(1).sort((x, y) => y.d - x.d)[0].b}）`.replace(/sky|bld|ground|body|face/g, (m) => names[m as LayerKey]) },
      ], explain: <p>人の目は画面で最も明暗差の大きい場所に引き寄せられます。主役の顔とその背後に最大の差を作り、他の場所（空と建物の境目など）の差は控えめにすると、色がなくても視線が顔に集まります。</p> } } },
  { title: 'ローキー', goal: '画面の大部分を暗く沈め、主役の顔だけを明るく浮かび上がらせましょう（ミステリアス・シネマティック）。',
    judge: (v, t) => { const a = avg(v); const c1 = a <= 35 + 5 * t; const c2 = v.face >= 65 - 5 * t; const c3 = v.face - v.bld >= 35
      return { score: (c1 ? 40 : 0) + (c2 ? 30 : 0) + (c3 ? 30 : 0), checks: [
        { label: '画面全体が暗い', ok: c1, detail: `面積で重みづけした平均の明るさ ${Math.round(a)}（目安：35以下）` },
        { label: '顔が明るい', ok: c2, detail: `顔 ${v.face}` },
        { label: '顔が背景から浮いている', ok: c3, detail: `顔−建物 ${v.face - v.bld}` },
      ], explain: <p>ローキーは「見せたい所だけ照らす」表現です。画面の大半を暗くすると、わずかな明るい部分が強烈な焦点になります。VRChatでは暗いワールドでスポットライトや窓明かりの中に顔を入れると作れます。</p> } } },
  { title: 'ハイキー', goal: '画面全体を明るくまとめつつ、主役の形は中間〜暗めの値で読めるようにしましょう（爽やか・儚い）。',
    judge: (v, t) => { const a = avg(v); const c1 = a >= 65 - 5 * t; const c2 = Math.min(v.sky, v.bld) - v.body >= 25 / t
      return { score: (c1 ? 55 : 0) + (c2 ? 45 : 0), checks: [
        { label: '画面全体が明るい', ok: c1, detail: `平均の明るさ ${Math.round(a)}（目安：65以上）` },
        { label: '主役の形が背景から読める', ok: c2, detail: `背景−服の差 ${Math.min(v.sky, v.bld) - v.body}（目安：25以上）` },
      ], explain: <p>ハイキーでは背景を白に近づけ、主役は少し暗い値で形を見せます。すべてを明るくしすぎると主役が溶けてしまうので、「明るい中の、少し暗い主役」という関係を作るのがコツです。</p> } } },
  { title: '3階調に整理', goal: '5つの要素の明るさを、はっきり離れた3つのグループ（明・中・暗）に整理しましょう。',
    judge: (v) => { const gr = groups(Object.values(v), 12); const c1 = gr.length === 3; const means = gr.map((x) => x.reduce((a, b) => a + b, 0) / x.length); const sep = means.length >= 2 ? Math.min(...means.slice(1).map((m, i) => m - means[i])) : 0; const c2 = sep >= 25
      return { score: (c1 ? 55 : gr.length === 2 ? 25 : 10) + (c2 ? 45 : 0), checks: [
        { label: '3つのグループにまとまっている', ok: c1, detail: `グループ数 ${gr.length}（差12以内を同じグループとみなす）` },
        { label: 'グループ同士が十分離れている', ok: c2, detail: `最小の間隔 ${Math.round(sep)}（目安：25以上）` },
      ], explain: <p>優れた画面は、大きな明暗の塊が単純です。似た明るさをまとめて3〜4段階に整理すると、画面が読みやすく力強くなります。「3階調表示」をオンにすると、整理できているかが一目で分かります。撮影前のサムネイルもこの考え方で描きます。</p> } } },
]

export default function G11Value() {
  const game = gameById.g11
  const [level, setLevel] = useState<Level>(1)
  const r = useRounds(tasks)
  const [v, setV] = useState<V>({ sky: 70, bld: 60, ground: 50, body: 55, face: 65 })
  const [post, setPost] = useState(false)
  useEffect(() => {
    setV({ sky: randInt(20, 80), bld: randInt(20, 80), ground: randInt(20, 80), body: randInt(20, 80), face: randInt(20, 80) })
  }, [r.round]) // eslint-disable-line react-hooks/exhaustive-deps
  const record = useGameRecord('g11')
  const tol = level === 1 ? 1.25 : level === 2 ? 1 : 0.8
  const res = r.done ? r.task.judge(v, tol) : null

  return (
    <GameShell game={game} level={level} onLevel={setLevel}
      howTo={['画面を5つの要素（空・建物・地面・服・顔）に分け、それぞれの明るさ（バリュー）をスライダーで決めます。', '色は使わず、白〜黒の明るさだけで画面を設計します。', '「3階調表示」で、明・中・暗の3段階に単純化した見え方を確認できます。']}
      hints={['0が黒、100が白です。', '主役を目立たせる基本は「暗い中の明るい顔」か「明るい中の暗い形」です。', '面積の大きい空と建物が、画面全体の明るさ（キー）を決めます。']}>
      <TaskTabs labels={tasks.map((x) => x.title)} index={r.index} onPick={(i) => r.goto(i)} onRandom={r.random} />
      <div className="card task-box"><h2>課題：{r.task.title}</h2><p>{r.task.goal}</p></div>
      <div className="stage-wrap">
        <div className="stage">
          <svg viewBox="0 0 300 200">
            <rect width={300} height={200} fill={g(v.sky, post)} />
            {[[10, 60, 50], [70, 40, 45], [190, 50, 50], [250, 70, 45]].map(([x, y, w], i) => <rect key={i} x={x} y={y} width={w} height={200 - y} fill={g(v.bld, post)} />)}
            <rect x={110} y={30} width={80} height={170} fill={g(v.bld, post)} />
            <rect y={160} width={300} height={40} fill={g(v.ground, post)} />
            <Avatar x={150} y={240} h={200} cloth={g(v.body, post)} fill={g(v.face, post)} hair={g(Math.max(0, v.body - 25), post)} />
          </svg>
        </div>
        <div className="controls card">
          {(Object.keys(names) as LayerKey[]).map((k) => (
            <label key={k} className="ctrl"><span className="ctrl-row small"><span><span className="swatch" style={{ display: 'inline-block', width: 14, height: 14, verticalAlign: 'middle', background: g(v[k], false), border: '1px solid #888', marginRight: 6 }} />{names[k]}</span><span>{v[k]}</span></span>
              <input type="range" min={0} max={100} value={v[k]} onChange={(e) => setV({ ...v, [k]: +e.target.value })} /></label>
          ))}
          <label className="check"><input type="checkbox" checked={post} onChange={(e) => setPost(e.target.checked)} /> 3階調表示（明・中・暗に単純化）</label>
          <p className="small muted">平均の明るさ（キー）：{Math.round(avg(v))}</p>
          <div className="btn-row"><button type="button" className="btn" onClick={() => { r.submit(); record(r.task.judge(v, tol).score) }}>判定する</button></div>
        </div>
      </div>
      {res && <ResultPanel score={Math.round(Math.min(100, res.score))} checks={res.checks} explain={res.explain} onRetry={() => r.retry()} onReroll={r.reroll} onNext={() => r.next()} />}
    </GameShell>
  )
}
