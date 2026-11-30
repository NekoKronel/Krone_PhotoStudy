import { useEffect, useState, type ReactNode } from 'react'
import { gameById } from '../data'
import { Avatar } from '../components/figure'
import { GameShell, ResultPanel, TaskTabs, pick, randInt, clamp, useGameRecord, useRounds, type Check, type Level } from './common'

// カメラは人の目の高さ（約1.5m）にあると仮定。地面に立つ身長1.6mの人物は、
// 足元から水平線までの距離の約1.07倍の高さで写る（どの奥行きでも頭は水平線のすぐ上に来る）。
const HZ = 92
const expected = (y: number) => Math.max(4, (y - HZ) * 1.07)

type Bg = 'cathedral' | 'forest' | 'city'
interface Ch { x: number; y: number; h: number }

function Background({ bg, fog }: { bg: Bg; fog: boolean }) {
  return (
    <g>
      {bg === 'cathedral' && (<>
        <rect width={300} height={200} fill="#cfc4b0" />
        <polygon points="0,0 300,0 205,60 95,60" fill="#b8ab94" />
        <rect x={95} y={20} width={110} height={72} fill="#efe6d2" />
        <path d="M120,92 V50 Q150,10 180,50 V92 Z" fill="#fff6dc" />
        {[0, 1, 2, 3].map((i) => { const s = 1 - i * 0.22; const x = 10 + i * 24; return <g key={i}><rect x={x} y={HZ - 150 * s} width={18 * s} height={150 * s + (200 - HZ) * s} fill="#ddd2bd" /><rect x={300 - x - 18 * s} y={HZ - 150 * s} width={18 * s} height={150 * s + (200 - HZ) * s} fill="#ddd2bd" /></g> })}
        <polygon points={`0,200 300,200 205,${HZ} 95,${HZ}`} fill="#a69a84" />
      </>)}
      {bg === 'forest' && (<>
        <rect width={300} height={200} fill="#cfe3d4" />
        {Array.from({ length: 9 }).map((_, i) => { const d = (i % 3) / 2; const x = (i * 37) % 300; const s = 1 - d * 0.6; return <g key={i}><rect x={x} y={HZ - 90 * s} width={10 * s} height={110 * s} fill={`rgb(${70 + d * 80},${90 + d * 70},${70 + d * 80})`} /><circle cx={x + 5 * s} cy={HZ - 95 * s} r={30 * s} fill={`rgb(${60 + d * 90},${110 + d * 60},${70 + d * 80})`} /></g> })}
        <rect y={HZ} width={300} height={200 - HZ} fill="#8fae7a" />
        <polygon points={`120,200 180,200 155,${HZ} 145,${HZ}`} fill="#c8b48e" />
      </>)}
      {bg === 'city' && (<>
        <rect width={300} height={200} fill="#2a3150" />
        {[[0, 20, 60], [55, 40, 50], [100, 0, 45], [150, 30, 55], [200, 10, 50], [245, 35, 60]].map(([x, y, w], i) => <g key={i}><rect x={x} y={y} width={w} height={HZ - y + 5} fill="#3b4366" />{Array.from({ length: 6 }).map((_, k) => <rect key={k} x={x + 6 + (k % 3) * 14} y={y + 10 + Math.floor(k / 3) * 18} width={6} height={8} fill="#f0c070" opacity={(k + i) % 3 ? 0.9 : 0.25} />)}</g>)}
        <rect y={HZ} width={300} height={200 - HZ} fill="#1e2238" />
        <line x1={0} y1={200} x2={150} y2={HZ} stroke="#555c80" /><line x1={300} y1={200} x2={150} y2={HZ} stroke="#555c80" />
      </>)}
      {fog && <rect width={300} height={200} fill="url(#g13fog)" />}
      <defs><linearGradient id="g13fog" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stopColor="#fff" stopOpacity="0" /><stop offset="0.45" stopColor="#fff" stopOpacity="0.15" /><stop offset="0.6" stopColor="#fff" stopOpacity="0.55" /><stop offset="1" stopColor="#fff" stopOpacity="0.2" /></linearGradient></defs>
    </g>
  )
}

const ratioErr = (c: Ch) => Math.abs(c.h / expected(c.y) - 1)

interface Task { title: string; goal: string; two: boolean; judge: (bg: Bg, a: Ch, b: Ch, fog: boolean, tol: number) => { checks: Check[]; score: number; explain: ReactNode } }
const tasks: Task[] = [
  { title: '巨大な空間を見せる', two: false, goal: '大聖堂の背景を選び、人物を小さく奥に置いて空間の巨大さ（スケール感）を伝えましょう。遠近法に合う大きさにすること。',
    judge: (bg, a, _b, _f, t) => { const c1 = bg === 'cathedral'; const c2 = a.h <= 32; const e = ratioErr(a); const c3 = e <= 0.2 * t
      return { score: (c1 ? 25 : 0) + (c2 ? 35 : 0) + (c3 ? 40 : clamp(40 - e * 80, 0, 30)), checks: [
        { label: '巨大な建築の背景', ok: c1, detail: c1 ? '大聖堂' : '大きな建築の方がスケールを伝えやすい' },
        { label: '人物が小さい', ok: c2, detail: `大きさ ${Math.round(a.h)}（目安：32以下）` },
        { label: '立ち位置と大きさが遠近法に合う', ok: c3, detail: `この位置で自然な大きさ ${Math.round(expected(a.y))}、ズレ ${Math.round(e * 100)}%` },
      ], explain: <p>人物は誰もが大きさを知っている「ものさし」です。奥に小さく置くほど空間の巨大さが伝わります。ただし、足元の位置に対して大きさが合っていないと「巨人」や「小人」に見えてしまいます。目の高さで撮った写真では、どの距離の人物も頭がほぼ水平線の位置に来ます。</p> } } },
  { title: '主役として手前に', two: false, goal: '好きな背景を選び、人物を手前に大きく置いて主役にしましょう。遠近法に合う大きさで、顔を画面上部1/3付近に。',
    judge: (_bg, a, _b, _f, t) => { const c1 = a.h >= 110; const e = ratioErr(a); const c2 = e <= 0.2 * t; const eyeY = a.y - a.h * 0.9; const c3 = Math.abs(eyeY - 66.7) <= 22 * t
      return { score: (c1 ? 30 : 0) + (c2 ? 40 : clamp(40 - e * 80, 0, 30)) + (c3 ? 30 : 0), checks: [
        { label: '人物が大きく手前にいる', ok: c1, detail: `大きさ ${Math.round(a.h)}` },
        { label: '遠近法に合う大きさ', ok: c2, detail: `ズレ ${Math.round(e * 100)}%` },
        { label: '顔が上1/3付近', ok: c3, detail: `目の高さ y=${Math.round(eyeY)}（分割線 y=67）` },
      ], explain: <p>主役を手前に大きく置くと、背景は「舞台」になります。目の高さのカメラでは、手前の人物の頭も水平線付近に来るため、足元は画面の外へ出ていきます。背景のどの部分を顔の後ろに置くかで、主役の見え方が変わります。</p> } } },
  { title: '2人の遠近をそろえる', two: true, goal: '人物Aを手前、人物Bを奥に配置し、2人とも遠近法に合った大きさにしましょう（大きさの差で奥行きを作る）。',
    judge: (_bg, a, b, _f, t) => { const ea = ratioErr(a), eb = ratioErr(b); const c1 = ea <= 0.2 * t, c2 = eb <= 0.2 * t; const c3 = Math.abs(a.y - b.y) >= 25
      return { score: (c1 ? 35 : 0) + (c2 ? 35 : 0) + (c3 ? 30 : 0), checks: [
        { label: 'Aの大きさが立ち位置に合う', ok: c1, detail: `ズレ ${Math.round(ea * 100)}%` },
        { label: 'Bの大きさが立ち位置に合う', ok: c2, detail: `ズレ ${Math.round(eb * 100)}%` },
        { label: '2人の奥行きに差がある', ok: c3, detail: `足元の高さの差 ${Math.round(Math.abs(a.y - b.y))}（目安：25以上）` },
      ], explain: <p>背景美術では、まずアイレベル（水平線）を決め、そこから人物の大きさを決めます。同じ身長の人物なら、足元が水平線に近いほど小さく、頭はどちらも水平線の高さに揃います。この規則が崩れると、合成写真のような違和感が出ます。</p> } } },
  { title: '霧で奥行きを深める', two: true, goal: '霧をオンにし、手前と奥に人物を置いて、空気遠近法で奥行きを強調しましょう。',
    judge: (_bg, a, b, fog, t) => { const c1 = fog; const c2 = ratioErr(a) <= 0.25 * t && ratioErr(b) <= 0.25 * t; const far = Math.min(a.y, b.y); const c3 = far <= HZ + 30
      return { score: (c1 ? 35 : 0) + (c2 ? 35 : 0) + (c3 ? 30 : 0), checks: [
        { label: '霧（空気遠近法）を使っている', ok: c1, detail: c1 ? 'オン' : 'オフ' },
        { label: '2人とも遠近法に合う', ok: c2, detail: `ズレ A ${Math.round(ratioErr(a) * 100)}% / B ${Math.round(ratioErr(b) * 100)}%` },
        { label: '片方を霧の中（遠く）に置いている', ok: c3, detail: `奥の人物の足元 y=${Math.round(far)}（水平線 y=${HZ}）` },
      ], explain: <p>霧は遠くのものほど淡くするので、奥の人物が霧に溶け込み、手前の人物との距離感が強まります。VRChatではフォグのあるワールドを選ぶことで、この効果を撮影時に得られます。</p> } } },
]

export default function G13BackgroundDirector() {
  const game = gameById.g13
  const [level, setLevel] = useState<Level>(1)
  const r = useRounds(tasks)
  const [bg, setBg] = useState<Bg>('forest')
  const [fog, setFog] = useState(false)
  const [a, setA] = useState<Ch>({ x: 110, y: 170, h: 60 })
  const [b, setB] = useState<Ch>({ x: 210, y: 150, h: 90 })
  const [act, setAct] = useState<'a' | 'b'>('a')
  useEffect(() => {
    setBg(pick(['cathedral', 'forest', 'city'] as Bg[])); setFog(false); setAct('a')
    setA({ x: randInt(40, 260), y: randInt(110, 200), h: randInt(20, 160) }); setB({ x: randInt(40, 260), y: randInt(110, 200), h: randInt(20, 160) })
  }, [r.round]) // eslint-disable-line react-hooks/exhaustive-deps
  const record = useGameRecord('g13')
  const tol = level === 1 ? 1.5 : level === 2 ? 1 : 0.6
  const t = r.task
  const res = r.done ? t.judge(bg, a, b, fog, tol) : null
  const cur = act === 'a' || !t.two ? a : b
  const setCur = (c: Ch) => (act === 'a' || !t.two ? setA(c) : setB(c))
  const onPtr = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.type === 'pointermove' && e.buttons === 0) return
    const bx = e.currentTarget.getBoundingClientRect()
    const x = ((e.clientX - bx.left) / bx.width) * 300, y = ((e.clientY - bx.top) / bx.height) * 200
    if (e.type === 'pointerdown') {
      e.currentTarget.setPointerCapture(e.pointerId)
      if (t.two) { const da = Math.hypot(a.x - x, a.y - a.h / 2 - y), db = Math.hypot(b.x - x, b.y - b.h / 2 - y); setAct(da <= db ? 'a' : 'b') }
    }
    setCur({ ...cur, x: clamp(x, 0, 300), y: clamp(y + 10, HZ + 2, 320) })
  }
  const showHz = level < 3

  return (
    <GameShell game={game} level={level} onLevel={setLevel}
      howTo={['背景を選び、人物をドラッグして足元の位置を決めます（2人の課題では、近い方の人物が動きます）。キーボードでは、画面をTabで選んで矢印キーで動かせます（動かす人物は「操作する人物」で切り替え）。', '「大きさ」スライダーで人物の大きさを調整します。遠近法に合う大きさかどうかが判定されます。', '「むずかしい」ではアイレベル線が消えます。']}
      hints={['カメラは目の高さにあります。同じ身長の人物なら、どこに立っても頭はほぼアイレベル線（青い点線）の高さに来ます。', '足元が線に近いほど遠く＝小さく、画面下ほど近く＝大きくなります。']}>
      <TaskTabs labels={tasks.map((x) => x.title)} index={r.index} onPick={(i) => r.goto(i)} onRandom={r.random} />
      <div className="card task-box"><h2>課題：{t.title}</h2><p>{t.goal}</p></div>
      <div className="stage-wrap">
        <div className="stage">
          <svg viewBox="0 0 300 200" onPointerDown={onPtr} onPointerMove={onPtr} style={{ cursor: 'grab' }}
            tabIndex={0} role="application" aria-label={`背景と人物${t.two ? `（操作中：${act.toUpperCase()}）` : ''}。矢印キーで足元の位置を移動（Shift＋矢印で大きく移動）`}
            onKeyDown={(e) => { const d = e.shiftKey ? 12 : 3; const m: Record<string, [number, number]> = { ArrowLeft: [-d, 0], ArrowRight: [d, 0], ArrowUp: [0, -d], ArrowDown: [0, d] }; const v = m[e.key]; if (!v) return; e.preventDefault(); setCur({ ...cur, x: clamp(cur.x + v[0], 0, 300), y: clamp(cur.y + v[1], HZ + 2, 320) }) }}>
            <Background bg={bg} fog={fog} />
            {showHz && <><line x1={0} y1={HZ} x2={300} y2={HZ} stroke="#2f6fd0" strokeWidth={1} strokeDasharray="5 3" /><text x={4} y={HZ - 3} fontSize={8} fill="#2f6fd0">アイレベル</text></>}
            {[...(t.two ? [{ c: b, k: 'b' }] : []), { c: a, k: 'a' }].sort((p, q) => p.c.y - q.c.y).map(({ c, k }) => (
              <g key={k} opacity={fog ? clamp(1 - (180 - c.y) / 160, 0.35, 1) : 1}>
                <Avatar x={c.x} y={c.y} h={c.h} facing={k === 'a' ? 1 : -1} cloth={k === 'a' ? '#5a6fa8' : '#a86a5a'} />
                {t.two && <text x={c.x} y={c.y - c.h - 4} fontSize={9} textAnchor="middle" fill="#fff" stroke="#000" strokeWidth={2} style={{ paintOrder: 'stroke' }}>{k.toUpperCase()}</text>}
              </g>
            ))}
          </svg>
        </div>
        <div className="controls card">
          <div className="ctrl"><span>背景</span>
            <div className="seg">{(['cathedral', 'forest', 'city'] as Bg[]).map((x) => <button key={x} type="button" className={bg === x ? 'active' : ''} onClick={() => setBg(x)}>{x === 'cathedral' ? '大聖堂' : x === 'forest' ? '森の道' : '夜の街'}</button>)}</div>
          </div>
          {t.two && <div className="ctrl"><span>操作する人物</span><div className="seg"><button type="button" className={act === 'a' ? 'active' : ''} onClick={() => setAct('a')}>A（青）</button><button type="button" className={act === 'b' ? 'active' : ''} onClick={() => setAct('b')}>B（赤）</button></div></div>}
          <label className="ctrl"><span className="ctrl-row"><span>大きさ{t.two ? `（${act.toUpperCase()}）` : ''}</span><span>{Math.round(cur.h)}</span></span><input type="range" min={6} max={240} value={cur.h} onChange={(e) => setCur({ ...cur, h: +e.target.value })} /></label>
          <label className="check"><input type="checkbox" checked={fog} onChange={(e) => setFog(e.target.checked)} /> 霧（空気遠近法）</label>
          <div className="btn-row"><button type="button" className="btn" onClick={() => { r.submit(); record(t.judge(bg, a, b, fog, tol).score) }}>判定する</button></div>
        </div>
      </div>
      {res && <ResultPanel score={Math.round(res.score)} checks={res.checks} explain={res.explain} onRetry={() => r.retry()} onReroll={r.reroll} onNext={() => r.next()} />}
    </GameShell>
  )
}
