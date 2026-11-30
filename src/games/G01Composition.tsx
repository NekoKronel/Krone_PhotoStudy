import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { gameById } from '../data'
import { Avatar, PoseFigure, neutralPose } from '../components/figure'
import { GameShell, ResultPanel, TaskTabs, clamp, pick, rand, useGameRecord, useRounds, type Check, type Level } from './common'
import { useSvgDrag } from './useDrag'

const W = 300, H = 200
const thirdsPts = [[100, 66.7], [200, 66.7], [100, 133.3], [200, 133.3]]

interface S { x: number; y: number; h: number; facing: -1 | 1; rot: number }
interface Task {
  key: string; title: string; goal: string | ((v: V) => string); bg: 'sea' | 'road' | 'fog' | 'field'; start: S; sizeCtrl?: boolean; rotCtrl?: boolean; facingCtrl?: boolean
  judge: (s: S, tol: number, v: V) => { checks: Check[]; score: number; explain: ReactNode }
}
/** 出題ごとに変わる要素：消失点の位置、対角線の向き */
interface V { vpx: number; dir: 1 | -1 }

const eye = (s: S) => ({ x: s.x, y: s.y - s.h * 0.9 })
const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y)
const pts = (d: number, full: number, zero: number) => clamp(((zero - d) / (zero - full)) * 100, 0, 100) // d<=full→100, d>=zero→0

const tasks: Task[] = [
  {
    key: 'thirds', title: '三分割構図', bg: 'sea', facingCtrl: true,
    goal: 'アバターの「目」を三分割の交点に合わせ、顔が向いている側に余白を取りましょう。',
    start: { x: 150, y: 250, h: 210, facing: 1, rot: 0 },
    judge: (s, tol) => {
      const e = eye(s)
      const near = thirdsPts.map(([x, y]) => ({ x, y, d: dist(e, { x, y }) })).sort((a, b) => a.d - b.d)[0]
      const roomOk = s.facing === 1 ? e.x < 150 : e.x > 150
      const horizonNote = '水平線（海と空の境目）は下の分割線に合わせてあります。'
      const sc1 = pts(near.d, 8 * tol, 45 * tol)
      const checks: Check[] = [
        { label: '目が交点にある', ok: sc1 >= 60, detail: `最寄りの交点まで約${Math.round(near.d)}px（${sc1 >= 60 ? '十分近い' : 'もう少し交点へ'}）` },
        { label: '視線の先に余白がある', ok: roomOk, detail: roomOk ? '顔の向いている側が広く空いています' : '顔の向いている側が詰まっています。反対側の交点へ' },
      ]
      return { checks, score: sc1 * 0.7 + (roomOk ? 30 : 0), explain: <p>目を交点に置くと中央を外れた自然な配置になり、視線の先の余白が「これから」を感じさせます。{horizonNote} 顔の向きを反転すると、適した交点も左右反転します。</p> }
    },
  },
  {
    key: 'center', title: '日の丸構図', bg: 'fog',
    goal: 'アバターを画面の中央に置き、上下左右の余白のバランスを整えましょう。',
    start: { x: 80, y: 230, h: 200, facing: 1, rot: 0 },
    judge: (s, tol) => {
      const cx = Math.abs(s.x - 150)
      const e = eye(s)
      const eyeOk = e.y > 45 && e.y < 95
      const sc = pts(cx, 4 * tol, 40 * tol)
      return {
        checks: [
          { label: '左右の中央', ok: sc >= 60, detail: `中心線からのズレ約${Math.round(cx)}px` },
          { label: '顔の高さ', ok: eyeOk, detail: eyeOk ? '目が画面上部〜中央の自然な位置です' : e.y <= 45 ? '頭上の余白が少なすぎます（窮屈）' : '顔が低すぎて頭上が空きすぎています' },
        ],
        score: sc * 0.7 + (eyeOk ? 30 : 0),
        explain: <p>日の丸構図は「正面性」と「強さ」の構図です。背景が整理された（霧の）場所では中央配置が最も力強く見えます。完全な中央からのわずかなズレは「失敗」に見えやすいので、置くなら正確に。</p>,
      }
    },
  },
  {
    key: 'negative', title: 'ネガティブスペース', bg: 'fog', sizeCtrl: true, facingCtrl: true,
    goal: 'アバターを小さくして画面の端に寄せ、視線の先に大きな余白を作りましょう（寂しさ・静けさの表現）。',
    start: { x: 150, y: 230, h: 200, facing: -1, rot: 0 },
    judge: (s, tol) => {
      const small = s.h <= 90 * tol + 10
      const edge = Math.min(s.x, W - s.x)
      const edgeOk = edge < 95
      const roomOk = s.facing === 1 ? s.x < 150 : s.x > 150
      const sc = (small ? 35 : clamp(35 - (s.h - 90) / 3, 0, 35)) + (edgeOk ? 30 : 0) + (roomOk ? 35 : 0)
      return {
        checks: [
          { label: '主役が小さい', ok: small, detail: `大きさ ${Math.round(s.h)}（目安：90以下）` },
          { label: '端に寄せている', ok: edgeOk, detail: edgeOk ? '画面の端寄りです' : 'まだ中央寄りです' },
          { label: '視線の先が余白', ok: roomOk, detail: roomOk ? '向いている方向に広い空間があります' : '背中側に余白があります（意図がなければ反転を）' },
        ],
        score: sc,
        explain: <p>主役を小さく端に置き、画面の大部分を均一な霧や空にすると、主役の孤独や静けさが際立ちます。余白は「何もない」のではなく、感情を語る空間です。</p>,
      }
    },
  },
  {
    key: 'leading', title: '視線誘導（リーディングライン）', bg: 'road', sizeCtrl: true,
    goal: (v) => `道の線が集まる「消失点」（今回は画面の${v.vpx < 130 ? '左寄り' : v.vpx > 170 ? '右寄り' : '中央付近'}）のそばにアバターを置き、線で視線を主役へ導きましょう。`,
    start: { x: 60, y: 190, h: 120, facing: 1, rot: 0 },
    judge: (s, tol, v) => {
      const vp = { x: v.vpx, y: 92 }
      const feet = { x: s.x, y: s.y }
      const d = dist(feet, { x: vp.x, y: vp.y + 18 })
      const sizeOk = s.h < 70
      const sc = pts(d, 10 * tol, 70 * tol)
      return {
        checks: [
          { label: '消失点の近くに立っている', ok: sc >= 60, detail: `足元から消失点付近まで約${Math.round(d)}px` },
          { label: '遠近に合った大きさ', ok: sizeOk, detail: sizeOk ? '奥に立つ人物として自然な大きさ' : '奥に立つには大きすぎます（遠近の矛盾）' },
        ],
        score: sc * 0.75 + (sizeOk ? 25 : 0),
        explain: <p>道・手すり・光の筋などの線は、目が自然にたどる「道しるべ」です。線が集まる場所に主役を置くと、画面のどこから見始めても視線が主役に到達します。奥に置くなら遠近法に合わせて小さく。</p>,
      }
    },
  },
  {
    key: 'diagonal', title: '対角線構図', bg: 'field', rotCtrl: true,
    goal: (v) => `寝そべったアバターを回転させ、体の軸を画面の対角線（${v.dir === 1 ? '左下→右上' : '左上→右下'}）に沿わせましょう。`,
    start: { x: 150, y: 100, h: 150, facing: 1, rot: 0 },
    judge: (s, tol, v) => {
      const target = -33.7 * v.dir
      const dr = Math.abs(s.rot - target)
      // 中心が対角線にどれだけ近いか
      const lineY = v.dir === 1 ? 200 - (s.x * 2) / 3 : (s.x * 2) / 3
      const lineD = Math.abs(s.y - lineY) / Math.hypot(1, 2 / 3)
      const a = pts(dr, 4 * tol, 30 * tol)
      const b = pts(lineD, 6 * tol, 50 * tol)
      return {
        checks: [
          { label: '体の角度が対角線と平行', ok: a >= 60, detail: `目標 約${Math.round(-target)}°に対して ${Math.round(-s.rot)}°` },
          { label: '体が対角線の上にある', ok: b >= 60, detail: `対角線からのズレ約${Math.round(lineD)}px` },
        ],
        score: a * 0.55 + b * 0.45,
        explain: <p>斜めの線は水平・垂直より動きを感じさせます。左下から右上へ上がる線は「上昇・前進」、左上から右下へ下がる線は「下降・落下」の印象を与えやすいとされます。中途半端な角度は「傾いたミス」に見えるので、はっきり対角線に合わせましょう。</p>,
      }
    },
  },
]

function Background({ bg, vpx = 200 }: { bg: Task['bg']; vpx?: number }) {
  if (bg === 'sea') return (<>
    <defs><linearGradient id="g1sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#8db6de" /><stop offset="1" stopColor="#f2e2cc" /></linearGradient></defs>
    <rect width={W} height={H} fill="url(#g1sky)" /><rect y={133.3} width={W} height={H - 133.3} fill="#5c87b0" />
  </>)
  if (bg === 'fog') return (<>
    <defs><linearGradient id="g1fog" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#c3cfda" /><stop offset="1" stopColor="#eef2f5" /></linearGradient></defs>
    <rect width={W} height={H} fill="url(#g1fog)" /><rect y={170} width={W} height={30} fill="#d3dbe1" />
  </>)
  if (bg === 'road') return (<>
    <rect width={W} height={H} fill="#f2c48d" /><rect y={92} width={W} height={108} fill="#8a7a66" />
    <polygon points={`${vpx - 130},200 ${vpx + 100},200 ${vpx + 6},92 ${vpx - 6},92`} fill="#a8977f" />
    <line x1={vpx - 130} y1={200} x2={vpx - 6} y2={92} stroke="#eee" strokeWidth={3} /><line x1={vpx + 100} y1={200} x2={vpx + 6} y2={92} stroke="#eee" strokeWidth={3} />
    {[0, 1, 2, 3, 4].map((i) => { const k = 1 - i * 0.2; const y = 200 - i * 24; const t = (200 - y) / 108; const lx = vpx - 130 + (124 * t), rx = vpx + 100 - 94 * t; return <line key={i} x1={lx + 4} y1={y - 2} x2={rx - 4} y2={y - 2} stroke="#6a5a48" strokeWidth={3 * k} /> })}
  </>)
  return (<>
    <rect width={W} height={H} fill="#a9cf8f" />
    {Array.from({ length: 40 }).map((_, i) => <circle key={i} cx={(i * 53) % W} cy={(i * 37) % H} r={3} fill={['#f7c', '#fff', '#fd6'][i % 3]} />)}
  </>)
}

export default function G01Composition() {
  const game = gameById.g01
  const [level, setLevel] = useState<Level>(1)
  const r = useRounds(tasks)
  const [s, setS] = useState<S>(tasks[0].start)
  // 出題ごとのバリエーションとランダムな初期位置
  const v = useMemo<V>(() => ({ vpx: Math.round(rand(95, 215)), dir: pick([1, -1] as const) }), [r.round])
  useEffect(() => {
    const st = r.task.start
    setS({ ...st, x: Math.round(rand(50, 250)), facing: r.task.facingCtrl ? pick([1, -1] as const) : st.facing, h: r.task.sizeCtrl ? Math.round(rand(110, 210)) : st.h, rot: r.task.rotCtrl ? Math.round(rand(-60, 60)) : 0, y: r.task.rotCtrl ? Math.round(rand(70, 130)) : st.y })
  }, [r.round]) // eslint-disable-line react-hooks/exhaustive-deps
  const record = useGameRecord('g01')
  const t = r.task
  const tol = level === 1 ? 1.5 : level === 2 ? 1 : 0.65
  const showGrid = level < 3
  const drag = useSvgDrag((x, y) => setS((p) => t.rotCtrl ? { ...p, x: clamp(x, 0, W), y: clamp(y, 0, H) } : { ...p, x: clamp(x, 0, W), y: clamp(y + p.h * 0.55, 20, H + p.h) }), W, H)
  const res = r.done ? t.judge(s, tol, v) : null

  const go = (i: number) => r.goto(i)

  return (
    <GameShell game={game} level={level} onLevel={setLevel}
      howTo={['アバターをドラッグ（スマホは指でスライド）して位置を動かします。キーボードでは、画面をTabで選んで矢印キーで動かせます。', '課題によって「大きさ」「向き」「回転」も調整できます。', '「判定する」で得点と解説が表示されます。何度でも挑戦できます。', '「むずかしい」ではグリッド表示が消え、判定も厳しくなります。']}
      hints={['三分割の交点はグリッドの線が交わる4点です。', '人物は顔の向いている側に余白を取ると自然です。', '迷ったら一度「判定する」を押して、どこがズレているかを見てみましょう。']}>
      <TaskTabs labels={tasks.map((x) => x.title)} index={r.index} onPick={go} onRandom={r.random} />
      <div className="card task-box"><h2>課題：{t.title}</h2><p>{typeof t.goal === 'function' ? t.goal(v) : t.goal}</p></div>
      <div className="stage-wrap">
        <div className="stage">
          <svg viewBox={`0 0 ${W} ${H}`}>
            <Background bg={t.bg} vpx={v.vpx} />
            <g {...drag} style={{ cursor: 'grab' }} tabIndex={0} role="application" aria-label="アバター。矢印キーで移動（Shift＋矢印で大きく移動）"
              onKeyDown={(e) => { const d = e.shiftKey ? 15 : 4; const m: Record<string, [number, number]> = { ArrowLeft: [-d, 0], ArrowRight: [d, 0], ArrowUp: [0, -d], ArrowDown: [0, d] }; const v = m[e.key]; if (!v) return; e.preventDefault(); setS((p) => ({ ...p, x: clamp(p.x + v[0], 0, W), y: clamp(p.y + v[1], t.rotCtrl ? 0 : 20, t.rotCtrl ? H : H + p.h) })) }}>
              <rect width={W} height={H} fill="transparent" />
              {t.rotCtrl
                ? <g transform={`rotate(${s.rot} ${s.x} ${s.y}) rotate(90 ${s.x} ${s.y})`}><PoseFigure pose={{ ...neutralPose, lUpper: -160, lLower: -175, rUpper: 20, rLower: 15 }} x={s.x} y={s.y} h={s.h} /></g>
                : <Avatar x={s.x} y={s.y} h={s.h} facing={s.facing} />}
            </g>
            {showGrid && (
              <g stroke="rgba(255,255,255,.85)" strokeDasharray="4 3" pointerEvents="none">
                <line x1={100} y1={0} x2={100} y2={H} /><line x1={200} y1={0} x2={200} y2={H} /><line x1={0} y1={66.7} x2={W} y2={66.7} /><line x1={0} y1={133.3} x2={W} y2={133.3} />
                {t.key === 'diagonal' && (v.dir === 1 ? <line x1={0} y1={H} x2={W} y2={0} stroke="#ff5a5a" /> : <line x1={0} y1={0} x2={W} y2={H} stroke="#ff5a5a" />)}
              </g>
            )}
            {!t.rotCtrl && <circle cx={eye(s).x} cy={eye(s).y} r={3} fill="#ff3b3b" stroke="#fff" pointerEvents="none" />}
          </svg>
        </div>
        <div className="controls card">
          {!t.rotCtrl && <p className="small muted">赤い点＝目の位置</p>}
          {t.sizeCtrl && <label className="ctrl"><span className="ctrl-row"><span>大きさ</span><span>{Math.round(s.h)}</span></span><input type="range" min={30} max={240} value={s.h} onChange={(e) => setS({ ...s, h: +e.target.value })} /></label>}
          {t.rotCtrl && <label className="ctrl"><span className="ctrl-row"><span>回転</span><span>{Math.round(-s.rot)}°</span></span><input type="range" min={-80} max={80} value={-s.rot} onChange={(e) => setS({ ...s, rot: -e.target.value })} /></label>}
          {t.facingCtrl && <button type="button" className="btn ghost small" onClick={() => setS({ ...s, facing: s.facing === 1 ? -1 : 1 })}>顔の向きを反転（今：{s.facing === 1 ? '右向き' : '左向き'}）</button>}
          <div className="btn-row">
            <button type="button" className="btn" onClick={() => { r.submit(); record(t.judge(s, tol, v).score) }}>判定する</button>
            <button type="button" className="btn ghost small" onClick={() => r.reroll()}>リセット</button>
          </div>
        </div>
      </div>
      {res && <ResultPanel score={Math.round(res.score)} checks={res.checks} explain={res.explain} onRetry={() => r.retry()} onReroll={r.reroll} onNext={() => go(r.index + 1)} />}
    </GameShell>
  )
}
