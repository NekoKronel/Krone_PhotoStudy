import { useMemo, useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { gameById, techniqueById } from '../data'
import { Avatar, PoseFigure, neutralPose } from '../components/figure'
import { GameShell, ResultPanel, TaskTabs, pick, clamp, useGameRecord, useRounds, type Level } from './common'

interface Problem { id: string; label: string; kind: '構図' | '光' | '背景' | 'ポーズ'; rect: [number, number, number, number]; why: string; fix: string; tech: string }
interface Photo { title: string; scene: () => ReactNode; problems: Problem[] }

const photos: Photo[] = [
  {
    title: '海辺のポートレート',
    scene: () => (
      <>
        <rect width={300} height={200} fill="#9cc2e4" />
        <g transform="rotate(-6 150 110)"><rect x={-40} y={110} width={400} height={160} fill="#4f7fae" /></g>
        <rect x={147} y={10} width={6} height={200} fill="#5a4a3a" />
        <circle cx={150} cy={12} r={10} fill="#3f7a3f" />
        <Avatar x={150} y={265} h={250} facing={1} />
      </>
    ),
    problems: [
      { id: 'tilt', label: '水平線が傾いている', kind: '構図', rect: [200, 80, 100, 50], why: '意図のない傾きは「撮影ミス」に見え、見る人を不安にさせます。', fix: '水平線をまっすぐにする（撮影時にグリッドで確認、編集で回転補正）。傾けるならはっきり傾ける。', tech: 'diagonal' },
      { id: 'pole', label: '頭から柱が生えて見える', kind: '背景', rect: [130, 0, 40, 40], why: '背景の縦線が頭の真後ろにあると、頭から何かが突き出たように見えます（いわゆる「串刺し」）。', fix: '立ち位置かカメラ位置を少し横にずらし、柱を頭から外す。', tech: 'environmental-storytelling' },
      { id: 'knee', label: '膝（関節）で切れている', kind: '構図', rect: [110, 165, 80, 35], why: '関節の位置で画面を切ると、体が切断されたように見えて不自然です。', fix: '太ももの途中か、すねの途中で切る。または全身を入れる。', tech: 'rule-of-thirds' },
    ],
  },
  {
    title: '夜の街角',
    scene: () => (
      <>
        <rect width={300} height={200} fill="#1b1f33" />
        <rect y={150} width={300} height={50} fill="#14172a" />
        {[40, 90, 140].map((x) => <rect key={x} x={x} y={60} width={30} height={90} fill="#262b45" />)}
        <rect x={232} y={10} width={60} height={34} rx={4} fill="#ff3fbf" /><rect x={238} y={16} width={48} height={22} rx={3} fill="#ffd0f0" />
        <Avatar x={42} y={230} h={200} facing={-1} cloth="#4a5a90" />
        <g opacity={0.9}><PoseFigure pose={{ ...neutralPose, rUpper: 30 }} x={292} y={110} h={150} cloth="#666" /></g>
        <rect x={262} y={52} width={36} height={10} rx={3} fill="#fff" opacity={0.85} />
      </>
    ),
    problems: [
      { id: 'room', label: '視線の先に余白がない', kind: '構図', rect: [0, 20, 70, 110], why: 'アバターが画面の端で、外側（端の方）を向いているため、視線がすぐ画面の外に出て窮屈で不安な印象です。', fix: '顔の向きと反対側の交点に移動するか、画面の内側を向かせる。', tech: 'negative-space' },
      { id: 'neon', label: '明るいネオンが視線を奪う', kind: '光', rect: [225, 5, 75, 45], why: '画面の隅の最も明るく鮮やかな要素に、主役より先に目が行ってしまいます。', fix: 'フレームから外す、ボカす、または編集で明るさ・彩度を下げる。', tech: 'visual-weight' },
      { id: 'other', label: '他のプレイヤーとネームプレートの写り込み', kind: '背景', rect: [255, 45, 45, 155], why: '画面の端に知らない人やUIが半分写り込むと、意図しない要素として注意が散ります。マナーの面でも配慮が必要です。', fix: 'アングルを変える、人のいない場所・時間に撮る、許可を取る、編集で除去する。', tech: 'vrc-resolution-save' },
    ],
  },
  {
    title: '窓辺の室内',
    scene: () => (
      <>
        <rect width={300} height={200} fill="#c9c2b6" />
        <rect x={70} y={10} width={160} height={150} fill="#fffaf0" />
        <rect x={146} y={10} width={8} height={150} fill="#b9b0a2" />
        <rect x={70} y={78} width={160} height={6} fill="#b9b0a2" />
        <Avatar x={150} y={262} h={250} fill="#5a4a46" cloth="#3a3540" hair="#1e1a22" />
      </>
    ),
    problems: [
      { id: 'dark', label: '逆光で顔が暗くつぶれている', kind: '光', rect: [120, 20, 60, 50], why: '明るい窓を背にしているため、顔が影になり表情が見えません。', fix: '窓に対して体を斜めに向ける（斜光）、または編集でシャドウを持ち上げる。シルエット表現にするなら顔を見せる必要はない。', tech: 'backlight' },
      { id: 'line', label: '窓枠の線が首を横切っている', kind: '背景', rect: [95, 70, 110, 22], why: '背景の水平線が首の高さを横切ると、首を切るように見えて視線が引っかかります。', fix: 'カメラの高さを変えて、線を肩より下か頭より上にずらす。', tech: 'perspective-drawing' },
      { id: 'center', label: '窓枠の縦線と体の中心が重なる', kind: '構図', rect: [140, 92, 20, 70], why: '背景の縦線が体の真ん中を通ると、主役が二つに分断されたように見えます。', fix: '立ち位置を左右にずらし、窓の「明るい面」の中にシルエットを収める。', tech: 'silhouette' },
    ],
  },
]

export default function G07Critique() {
  const game = gameById.g07
  const [level, setLevel] = useState<Level>(1)
  const r = useRounds(photos)
  const [found, setFound] = useState<string[]>([])
  const [misses, setMisses] = useState<{ x: number; y: number }[]>([])
  const [revealed, setRevealed] = useState(false)
  const record = useGameRecord('g07')
  const ph = r.task
  const allFound = found.length === ph.problems.length
  const finished = allFound || revealed
  const penalty = level === 1 ? 4 : level === 2 ? 8 : 15
  const score = Math.round(clamp((found.length / ph.problems.length) * 100 - misses.length * penalty, 0, 100))

  // 出題ごとに左右反転して、同じ写真でも問題の位置が変わるようにする
  const flip = useMemo(() => pick([false, true]), [r.round]) // eslint-disable-line react-hooks/exhaustive-deps
  const R = (p: Problem): [number, number, number, number] => (flip ? [300 - p.rect[0] - p.rect[2], p.rect[1], p.rect[2], p.rect[3]] : p.rect)
  useEffect(() => {
    setFound([]); setMisses([]); setRevealed(false)
  }, [r.round]) // eslint-disable-line react-hooks/exhaustive-deps
  const reset = (i?: number) => { setFound([]); setMisses([]); setRevealed(false); if (i !== undefined) r.goto(i) }
  const finish = (rev: boolean, f = found) => {
    if (rev) setRevealed(true)
    record(Math.round(clamp((f.length / ph.problems.length) * 100 - misses.length * penalty, 0, 100)))
  }
  const tap = (e: React.PointerEvent<SVGSVGElement>) => {
    if (finished) return
    const b = e.currentTarget.getBoundingClientRect()
    const x = ((e.clientX - b.left) / b.width) * 300, y = ((e.clientY - b.top) / b.height) * 200
    const hit = ph.problems.find((p) => !found.includes(p.id) && x >= R(p)[0] && x <= R(p)[0] + R(p)[2] && y >= R(p)[1] && y <= R(p)[1] + R(p)[3])
    if (hit) {
      const f = [...found, hit.id]
      setFound(f)
      if (f.length === ph.problems.length) finish(false, f)
    } else setMisses((m) => [...m, { x, y }])
  }
  const kinds = ph.problems.reduce<Record<string, number>>((a, p) => ({ ...a, [p.kind]: (a[p.kind] ?? 0) + 1 }), {})

  return (
    <GameShell game={game} level={level} onLevel={setLevel}
      howTo={['作例写真の中で「問題がある」と思う場所をタップ（クリック）します。', '各写真に問題は3つあります。見つけると枠が表示され、理由と改善方法がわかります。', '外れるたびに減点されます（難易度が高いほど大きく減点）。', 'わからない時は「答えを見る」で解説を確認できます。']}
      hints={['構図：水平・関節の位置・余白を確認。', '光：顔は見えている？ 一番明るい場所は主役？', '背景：頭の後ろ・首の高さ・画面の端に何がある？']}>
      <TaskTabs labels={photos.map((x) => x.title)} index={r.index} onPick={(i) => reset(i)} onRandom={r.random} />
      <div className="card task-box">
        <h2>作例：{ph.title}</h2>
        <p>この写真の問題点を3つ見つけましょう。{level === 1 && <span className="muted">（内訳：{Object.entries(kinds).map(([k, n]) => `${k}${n}`).join('・')}）</span>}</p>
        <p className="small">見つけた数：{found.length}/{ph.problems.length}　外れ：{misses.length}</p>
      </div>
      <div className="stage" style={{ maxWidth: 640 }}>
        <svg viewBox="0 0 300 200" onPointerDown={tap} className="hotspot-hit" role="img" aria-label={`添削用の作例：${ph.title}`}>
          <g transform={flip ? 'translate(300,0) scale(-1,1)' : undefined}>{ph.scene()}</g>
          {ph.problems.filter((p) => found.includes(p.id) || revealed).map((p) => (
            <g key={p.id} pointerEvents="none">
              <rect x={R(p)[0]} y={R(p)[1]} width={R(p)[2]} height={R(p)[3]} fill="none" stroke={found.includes(p.id) ? '#2fd07a' : '#ffb020'} strokeWidth={2} rx={4} />
              <text x={R(p)[0] + 3} y={R(p)[1] + 11} fontSize={9} fill="#fff" stroke="#000" strokeWidth={2} style={{ paintOrder: 'stroke' }}>{ph.problems.indexOf(p) + 1}</text>
            </g>
          ))}
          {misses.map((m, i) => <g key={i} pointerEvents="none"><line x1={m.x - 4} y1={m.y - 4} x2={m.x + 4} y2={m.y + 4} stroke="#ff4040" strokeWidth={2} /><line x1={m.x + 4} y1={m.y - 4} x2={m.x - 4} y2={m.y + 4} stroke="#ff4040" strokeWidth={2} /></g>)}
        </svg>
      </div>
      <div className="btn-row">
        {!finished && <button type="button" className="btn ghost" onClick={() => finish(true)}>答えを見る</button>}
        <button type="button" className="btn ghost small" onClick={() => reset()}>最初から</button>
      </div>
      {found.length > 0 && !finished && (
        <ul className="found-list">{ph.problems.filter((p) => found.includes(p.id)).map((p) => <li key={p.id}><strong>{p.label}</strong> — {p.why}</li>)}</ul>
      )}
      {finished && (
        <ResultPanel score={score}
          checks={ph.problems.map((p, i) => ({ label: `${i + 1}. ${p.label}（${p.kind}）`, ok: found.includes(p.id), detail: found.includes(p.id) ? '発見！' : '見落とし' }))}
          explain={<div>{ph.problems.map((p, i) => (
            <div key={p.id} className="failure">
              <p><strong>{i + 1}. {p.label}</strong> — {p.why}</p>
              <p className="ok-line"><span className="chip small ok">改善</span> {p.fix} <Link to={`/technique/${p.tech}`}>（関連：{techniqueById[p.tech]?.name}）</Link></p>
            </div>
          ))}{misses.length > 0 && <p className="muted small">外れ {misses.length} 回 × {penalty}点の減点</p>}</div>}
          onRetry={() => reset()} onReroll={r.reroll} onNext={() => reset(r.index + 1)} nextLabel="次の作例へ" />
      )}
    </GameShell>
  )
}
