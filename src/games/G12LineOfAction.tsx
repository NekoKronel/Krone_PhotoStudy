import { useMemo, useEffect, useRef, useState, type ReactNode } from 'react'
import { gameById } from '../data'
import { PoseFigure, neutralPose, poseJoints, type Pose } from '../components/figure'
import { GameShell, ResultPanel, TaskTabs, randInt, shuffle, clamp, useGameRecord, useRounds, type Check, type Level } from './common'

const P = (p: Partial<Pose>): Pose => ({ ...neutralPose, ...p })
type Pt = [number, number]
const X = 75, Y = 100, HGT = 165

const stiff = P({})
const sCurve = P({ torso: 8, head: -14, shoulderTilt: -8, hipTilt: 10, lUpper: -30, lLower: -140, rUpper: 30, rLower: 60, rThigh: 16, rShin: 6 })
const cCurve = P({ torso: -14, head: -12, lUpper: -150, lLower: -175, rUpper: 150, rLower: 175, lThigh: 6, lShin: 18, rThigh: 14, rShin: 30 })
const reach = P({ torso: 16, head: 6, rUpper: 150, rLower: 140, lUpper: -40, lLower: -20, lThigh: -20, lShin: -10, rThigh: 8 })
const slump = P({ torso: -4, head: 22, lUpper: 4, lLower: 8, rUpper: -4, rLower: -8 })

interface Pick { kind: 'pick'; title: string; goal: string; options: Pose[]; answer: number; notes: string[]; explain: ReactNode }
interface Trace { kind: 'trace'; title: string; goal: string; pose: Pose; explain: ReactNode }
type Round = Pick | Trace

const rounds: Round[] = [
  { kind: 'pick', title: '生き生きした立ち姿', goal: 'ラインオブアクションが最もはっきりしていて、生き生きと見えるポーズは？',
    options: [stiff, sCurve, slump], answer: 1, notes: ['直線で硬い', '頭〜足先にS字が通る', '頭だけ傾き、体の線は直線'],
    explain: <p>ラインオブアクションは「体全体」を貫く1本の流れです。頭だけ傾けても体が直立なら線は生まれません。肩と腰を逆に傾け、重心を片足に乗せるとS字が通ります。</p> },
  { kind: 'pick', title: '力強い伸び', goal: '「思いきり伸びをする」解放感が最も伝わるポーズは？',
    options: [reach, cCurve, stiff], answer: 1, notes: ['片手を伸ばすが体の線は弱い', '全身が大きなC字に反る', '動きなし'],
    explain: <p>全身を1つの大きなC字に反らせると、腕・胴・脚の流れが揃って強い伸びと解放感が生まれます。腕だけ伸ばすより、体全体で線を作る方が力強く見えます。</p> },
  { kind: 'pick', title: '何かに手を伸ばす', goal: '「遠くのものに手を伸ばす」方向性が最も伝わるポーズは？',
    options: [slump, sCurve, reach], answer: 2, notes: ['内向きで方向がない', '優雅だが伸びる方向が曖昧', '体の傾きと腕が同じ方向へ流れる'],
    explain: <p>腕の伸びる方向と、胴体の傾き（ライン）が同じ方向を向くと、動きの「方向性」が強く伝わります。線の向きは、そのまま視線誘導にもなります。</p> },
  { kind: 'trace', title: 'ラインをなぞる①', goal: '3つの丸（始点・曲がり・終点）をドラッグして、このポーズのラインオブアクションをなぞりましょう。', pose: sCurve,
    explain: <p>ラインは頭のてっぺんから首・腰を通り、体重を支えている足先へ抜けます。上げている脚や腕ではなく、「体重を支えている側」を通るのがポイントです。</p> },
  { kind: 'trace', title: 'ラインをなぞる②', goal: '大きく反ったポーズのラインをなぞりましょう。曲がりの丸を大きく外側へ動かします。', pose: cCurve,
    explain: <p>C字のポーズでは、曲がりの頂点が腰〜背中のあたりに来ます。腕や脚の流れも、この主線に沿っているかを確認しましょう。</p> },
]

function truthLine(p: Pose): Pt[] {
  const j = poseJoints(p, X, Y, HGT)
  const foot = j.lFt[1] > j.rFt[1] ? j.lFt : j.rFt
  return [[j.headC[0], j.headC[1] - HGT * 0.07], j.neck, j.hip, foot]
}
const qb = (a: Pt, c: Pt, b: Pt, t: number): Pt => [(1 - t) ** 2 * a[0] + 2 * (1 - t) * t * c[0] + t * t * b[0], (1 - t) ** 2 * a[1] + 2 * (1 - t) * t * c[1] + t * t * b[1]]
const distToPoly = (p: Pt, poly: Pt[]) => Math.min(...poly.slice(1).map((b, i) => {
  const a = poly[i]; const [dx, dy] = [b[0] - a[0], b[1] - a[1]]
  const t = clamp(((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1)
  return Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dy * t)
}))

export default function G12LineOfAction() {
  const game = gameById.g12
  const [level, setLevel] = useState<Level>(1)
  const r = useRounds(rounds)
  const [pick, setPick] = useState<number | null>(null)
  const [h, setH] = useState<Pt[]>([[40, 20], [40, 100], [40, 185]])
  const active = useRef<number | null>(null)
  const record = useGameRecord('g12')
  const tol = level === 1 ? 1.4 : level === 2 ? 1 : 0.7
  // 選択肢の並びを出題ごとにシャッフル
  const t = useMemo<Round>(() => { const x = r.task; if (x.kind !== 'pick') return x; const perm = shuffle(x.options.map((_, i) => i)); return { ...x, options: perm.map((k) => x.options[k]), notes: perm.map((k) => x.notes[k]), answer: perm.indexOf(x.answer) } }, [r.round, r.index]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    setPick(null); setH([[randInt(15, 135), randInt(10, 40)], [randInt(15, 135), randInt(80, 120)], [randInt(15, 135), randInt(160, 192)]])
  }, [r.round]) // eslint-disable-line react-hooks/exhaustive-deps
  const go = (i: number) => r.goto(i)

  const traceScore = (pose: Pose) => {
    const truth = truthLine(pose)
    const curve = Array.from({ length: 24 }, (_, i) => qb(h[0], h[1], h[2], i / 23))
    const e1 = curve.reduce((a, p) => a + distToPoly(p, truth), 0) / curve.length
    const e2 = truth.reduce((a, p) => a + distToPoly(p, curve), 0) / truth.length
    const err = (e1 + e2) / 2
    return { err, score: clamp(((26 * tol - err) / (26 * tol - 5 * tol)) * 100, 0, 100) }
  }

  let res: { checks: Check[]; score: number; explain: ReactNode } | null = null
  if (r.done && t.kind === 'pick' && pick !== null) res = { score: pick === t.answer ? 100 : 0, checks: t.notes.map((n, i) => ({ label: `${String.fromCharCode(65 + i)}${i === t.answer ? '（正解）' : ''}`, ok: i === t.answer, detail: n })), explain: t.explain }
  if (r.done && t.kind === 'trace') { const s = traceScore(t.pose); res = { score: s.score, checks: [{ label: 'ラインの一致度', ok: s.score >= 70, detail: `平均のズレ 約${s.err.toFixed(1)}px（赤い点線が正解のライン）` }], explain: t.explain } }

  const toLocal = (e: React.PointerEvent<SVGSVGElement>): Pt => { const b = e.currentTarget.getBoundingClientRect(); return [((e.clientX - b.left) / b.width) * 150, ((e.clientY - b.top) / b.height) * 200] }

  return (
    <GameShell game={game} level={level} onLevel={setLevel}
      howTo={['選択ラウンド：3つのポーズから、課題に最も合うラインオブアクションを持つものを選びます。', 'なぞりラウンド：3つの丸をドラッグして曲線を作り、ポーズを貫く1本の流れをなぞります。キーボードでは、丸をTabで選んで矢印キーで動かせます。', '判定後、正解のライン（赤い点線）が表示されます。']}
      hints={['ラインは頭のてっぺん→首→腰→体重を支える足先、を通ります。', 'C字・S字のどちらかを探してみましょう。']}>
      <TaskTabs labels={rounds.map((x) => x.title)} index={r.index} onPick={go} onRandom={r.random} />
      <div className="card task-box"><h2>{t.kind === 'pick' ? '選択' : 'なぞり'}：{t.title}</h2><p>{t.goal}</p></div>
      {t.kind === 'pick' ? (
        <div className="choice-grid">
          {t.options.map((o, i) => {
            const state = !r.done ? '' : i === t.answer ? 'correct' : i === pick ? 'wrong' : ''
            return (
              <button key={i} type="button" className={`choice-card ${state}`} disabled={r.done} onClick={() => { setPick(i); r.submit(); record(i === t.answer ? 100 : 0) }} aria-label={`候補${String.fromCharCode(65 + i)}`}>
                <svg viewBox="0 0 150 200" style={{ width: '100%', background: '#e9e4f0', borderRadius: 6 }}><PoseFigure pose={o} x={X} y={Y} h={HGT} showLine={r.done} /></svg>
                <strong>{String.fromCharCode(65 + i)}</strong>
              </button>
            )
          })}
        </div>
      ) : (
        <div className="stage-wrap">
          <div className="stage" style={{ maxWidth: 380 }}>
            <svg viewBox="0 0 150 200"
              onPointerDown={(e) => { const p = toLocal(e); const i = h.map((q, k) => [Math.hypot(q[0] - p[0], q[1] - p[1]), k]).sort((a, b) => a[0] - b[0])[0]; if (i[0] < 22) { active.current = i[1]; e.currentTarget.setPointerCapture(e.pointerId) } }}
              onPointerMove={(e) => { if (active.current === null || r.done) return; const p = toLocal(e); setH((hh) => hh.map((q, k) => (k === active.current ? [clamp(p[0], 0, 150), clamp(p[1], 0, 200)] : q))) }}
              onPointerUp={() => { active.current = null }}>
              <rect width={150} height={200} fill="#e9e4f0" />
              <PoseFigure pose={t.pose} x={X} y={Y} h={HGT} />
              {r.done && <polyline points={truthLine(t.pose).map((p) => p.join(',')).join(' ')} fill="none" stroke="#ff4040" strokeWidth={2} strokeDasharray="4 3" />}
              <path d={`M${h[0][0]},${h[0][1]} Q${h[1][0]},${h[1][1]} ${h[2][0]},${h[2][1]}`} fill="none" stroke="#2f6fd0" strokeWidth={3} />
              <polyline points={h.map((p) => p.join(',')).join(' ')} fill="none" stroke="#2f6fd0" strokeWidth={0.6} strokeDasharray="2 2" />
              {h.map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r={7} fill={i === 1 ? '#ffd04a' : '#2f6fd0'} stroke="#fff" strokeWidth={1.5} style={{ cursor: 'grab' }}
                tabIndex={r.done ? -1 : 0} role="application" aria-label={`ラインの${['始点', '曲がり（中間点）', '終点'][i]}。矢印キーで移動（Shift＋矢印で大きく移動）`}
                onKeyDown={(e) => { const d = e.shiftKey ? 8 : 2; const m: Record<string, Pt> = { ArrowLeft: [-d, 0], ArrowRight: [d, 0], ArrowUp: [0, -d], ArrowDown: [0, d] }; const v = m[e.key]; if (!v || r.done) return; e.preventDefault(); setH((hh) => hh.map((q, k) => (k === i ? [clamp(q[0] + v[0], 0, 150), clamp(q[1] + v[1], 0, 200)] : q))) }} />)}
            </svg>
          </div>
          <div className="controls card">
            <p className="small">青い丸：始点と終点　黄色い丸：曲がり具合</p>
            <div className="btn-row">
              <button type="button" className="btn" onClick={() => { r.submit(); record(traceScore(t.pose).score) }}>判定する</button>
              <button type="button" className="btn ghost small" onClick={() => setH([[40, 20], [40, 100], [40, 185]])}>丸を戻す</button>
            </div>
          </div>
        </div>
      )}
      {res && <ResultPanel score={Math.round(res.score)} checks={res.checks} explain={res.explain} onRetry={() => { setPick(null); r.retry() }} onReroll={r.reroll} onNext={() => go(r.index + 1)} />}
    </GameShell>
  )
}
