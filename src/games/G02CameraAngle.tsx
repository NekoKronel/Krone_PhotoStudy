import { useEffect, useState, type ReactNode } from 'react'
import { gameById } from '../data'
import { PoseFigure, neutralPose } from '../components/figure'
import { GameShell, ResultPanel, TaskTabs, randInt, rand, clamp, useGameRecord, useRounds, type Check, type Level } from './common'

// 簡易3D：ピンホールカメラで地面・柱・人物を投影する。
// 画角(FOV)を変えると、人物の写る大きさが一定になるようカメラ距離を自動調整するため、
// 「望遠＝離れて撮る」ことによる圧縮効果がそのまま再現される。
type V = [number, number, number]
const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const norm = (a: V): V => { const l = Math.hypot(...a); return [a[0] / l, a[1] / l, a[2] / l] }

const W = 300, H = 200
const TARGET: V = [0, 1.0, 0]

function makeCam(camY: number, fov: number) {
  const vf = (fov * Math.PI) / 180
  const dist = 2.6 / (2 * Math.tan(vf / 2)) // 縦2.6mが画面に収まる距離
  const horiz = Math.sqrt(Math.max(0.1, dist * dist - (camY - TARGET[1]) ** 2))
  const C: V = [0, camY, -horiz]
  const f = norm(sub(TARGET, C))
  const r = norm(cross([0, 1, 0], f))
  const u = cross(f, r)
  const focal = (H / 2) / Math.tan(vf / 2)
  const proj = (P: V) => {
    const d = sub(P, C)
    const z = dot(d, f)
    if (z <= 0.05) return null
    return { x: W / 2 + (dot(d, r) / z) * focal, y: H / 2 - (dot(d, u) / z) * focal, z }
  }
  const pitch = (Math.atan2(TARGET[1] - camY, horiz) * 180) / Math.PI // 負＝見下ろし
  return { proj, C, dist: Math.hypot(horiz, camY - TARGET[1]), pitch, f, focal, u }
}

interface Task { title: string; goal: string; judge: (camY: number, fov: number, pitch: number, tol: number) => { checks: Check[]; score: number; explain: ReactNode } }

const rng = (v: number, lo: number, hi: number, soft: number) => (v >= lo && v <= hi ? 100 : clamp(100 - (Math.min(Math.abs(v - lo), Math.abs(v - hi)) / soft) * 100, 0, 100))

const tasks: Task[] = [
  { title: 'ローアングル', goal: '低い位置から見上げて、アバターを大きく堂々と見せましょう。',
    judge: (y, _f, p, tol) => { const s = rng(p, 12, 45, 12 * tol); return { score: s, checks: [{ label: '見上げる角度', ok: s >= 70, detail: `カメラの仰角 ${Math.round(p)}°（目安：12°以上見上げる）` }, { label: 'カメラが腰より低い', ok: y < 0.9, detail: `カメラの高さ ${y.toFixed(1)}m` }], explain: <p>カメラを低くすると、水平線（アイレベル）が画面の下に移り、背景が空や天井になります。被写体は大きく、強く、脚は長く見えます。ヒーロー的・かっこいい写真の定番です。</p> } } },
  { title: 'ハイアングル', goal: '高い位置から見下ろして、アバターを小さく可愛らしく見せましょう。',
    judge: (y, _f, p, tol) => { const s = rng(-p, 20, 70, 12 * tol); return { score: s, checks: [{ label: '見下ろす角度', ok: s >= 70, detail: `俯角 ${Math.round(-p)}°（目安：20°以上見下ろす）` }, { label: 'カメラが頭より高い', ok: y > 1.8, detail: `カメラの高さ ${y.toFixed(1)}m` }], explain: <p>上から見下ろすと地面が背景になり、顔が大きく体が小さく写ります。上目遣いの可愛らしさ、または弱さ・孤独を表現できます。真上近くまで上げると「俯瞰」になり、客観的・運命的な印象になります。</p> } } },
  { title: 'アイレベル', goal: 'アバターの目の高さで、自然で対等な見え方にしましょう。',
    judge: (y, _f, p, tol) => { const s = rng(y, 1.3, 1.65, 0.4 * tol); return { score: s * 0.7 + (Math.abs(p) < 12 ? 30 : 0), checks: [{ label: '目の高さ（約1.3〜1.65m）', ok: s >= 70, detail: `カメラの高さ ${y.toFixed(2)}m` }, { label: 'ほぼ水平', ok: Math.abs(p) < 12, detail: `角度 ${Math.round(p)}°` }], explain: <p>目の高さのカメラは、見る人と被写体が対等な関係に感じられる、最も自然なアングルです。素直なポートレートや日常の記録に向いています。</p> } } },
  { title: '広角的表現', goal: '画角（FOV）を広げ、カメラが近づいた遠近感の強い画を作りましょう。',
    judge: (_y, f, _p, tol) => { const s = rng(f, 75, 110, 15 * tol); return { score: s, checks: [{ label: '広い画角', ok: s >= 70, detail: `FOV ${f}°（目安：75°以上）` }], explain: <p>画角を広げると、同じ大きさで写すためにカメラは被写体へ近づきます。その結果、手前は大きく奥は小さく、地面の線が強く収束する「遠近感の誇張」が起きます。背景の柱が小さく遠くなったことを確認しましょう。空間の広さや迫力を出したい時に有効ですが、顔に近づきすぎると歪みます。</p> } } },
  { title: '望遠的表現', goal: '画角を狭め、遠くから撮る「圧縮効果」で背景の柱を大きく引き寄せましょう。',
    judge: (_y, f, _p, tol) => { const s = rng(f, 10, 24, 8 * tol); return { score: s, checks: [{ label: '狭い画角', ok: s >= 70, detail: `FOV ${f}°（目安：24°以下）` }], explain: <p>画角を狭めるとカメラは遠くへ下がります。被写体と背景の「距離の比」が小さくなるため、背景が相対的に大きく迫って見えます（圧縮効果）。背景の整理や、顔の歪みの少ないポートレートに向きます。</p> } } },
]

export default function G02CameraAngle() {
  const game = gameById.g02
  const [level, setLevel] = useState<Level>(1)
  const r = useRounds(tasks)
  const [camY, setCamY] = useState(1.0)
  const [fov, setFov] = useState(50)
  const [showHorizon, setShowHorizon] = useState(true)
  useEffect(() => {
    setCamY(+rand(0.3, 5).toFixed(2)); setFov(randInt(15, 105))
  }, [r.round]) // eslint-disable-line react-hooks/exhaustive-deps
  const record = useGameRecord('g02')
  const tol = level === 1 ? 1.5 : level === 2 ? 1 : 0.6
  const cam = makeCam(camY, fov)
  const res = r.done ? r.task.judge(camY, fov, cam.pitch, tol) : null

  // 地面グリッド
  const lines: ReactNode[] = []
  for (let x = -12; x <= 12; x += 2) {
    const a = cam.proj([x, 0, -2]), b = cam.proj([x, 0, 60])
    if (a && b) lines.push(<line key={`x${x}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#5d6b52" strokeWidth={0.8} />)
  }
  for (let z = 0; z <= 60; z += z < 10 ? 2 : 6) {
    const a = cam.proj([-14, 0, z]), b = cam.proj([14, 0, z])
    if (a && b) lines.push(<line key={`z${z}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#5d6b52" strokeWidth={0.8} />)
  }
  // 柱（奥の背景）
  const pillars: ReactNode[] = []
  ;[[-3.5, 14], [3.5, 14], [-3.5, 24], [3.5, 24], [-3.5, 34], [3.5, 34]].sort((a, b) => b[1] - a[1]).forEach(([x, z], i) => {
    const bl = cam.proj([x - 0.4, 0, z]), br = cam.proj([x + 0.4, 0, z]), tl = cam.proj([x - 0.4, 6, z]), tr = cam.proj([x + 0.4, 6, z])
    if (bl && br && tl && tr) pillars.push(<polygon key={i} points={`${bl.x},${bl.y} ${br.x},${br.y} ${tr.x},${tr.y} ${tl.x},${tl.y}`} fill={z === 14 ? '#e2d6c2' : z === 24 ? '#d4c8b4' : '#c6baa8'} stroke="#a89c88" strokeWidth={0.5} />)
  })
  // 水平線：無限遠の地平
  const far = cam.proj([0, 0, 5000])
  const horizonY = far ? far.y : -100
  // 人物：足元と頭頂を投影
  const foot = cam.proj([0, 0, 0]), head = cam.proj([0, 1.62, 0])
  const fig = foot && head ? (() => { const hgt = (foot.y - head.y) / 0.975; return <PoseFigure pose={{ ...neutralPose, lUpper: -20, rUpper: 25, rLower: 60 }} x={foot.x} y={foot.y - hgt * 0.5} h={hgt} /> })() : null

  return (
    <GameShell game={game} level={level} onLevel={setLevel}
      howTo={['「カメラの高さ」スライダーで、カメラを上下に動かします（カメラは常にアバターの胸元を向きます）。', '「画角（FOV）」スライダーで広角〜望遠を切り替えます。アバターの写る大きさが一定になるよう、カメラ距離は自動で変わります。', '課題の見え方を作ったら「判定する」を押します。']}
      hints={['水平線（青い線）の位置に注目。カメラが低いと下に、高いと上に移動します。', '背景の柱の大きさに注目。FOVを狭める（望遠）と、主役を同じ大きさに保つためにカメラが自動で遠くへ下がり、背景の柱が大きく迫ってきます（遠近感を変えているのはカメラの距離です）。']}>
      <TaskTabs labels={tasks.map((x) => x.title)} index={r.index} onPick={(i) => r.goto(i)} onRandom={r.random} />
      <div className="card task-box"><h2>課題：{r.task.title}</h2><p>{r.task.goal}</p></div>
      <div className="stage-wrap">
        <div className="stage">
          <svg viewBox={`0 0 ${W} ${H}`}>
            <defs><linearGradient id="g2sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#8fb6dc" /><stop offset="1" stopColor="#eef0e6" /></linearGradient></defs>
            <rect width={W} height={H} fill="url(#g2sky)" />
            <rect y={horizonY} width={W} height={Math.max(0, H - horizonY + 200)} fill="#93a983" />
            {lines}{pillars}{fig}
            {showHorizon && horizonY > -50 && horizonY < H + 50 && <><line x1={0} y1={horizonY} x2={W} y2={horizonY} stroke="#2f6fd0" strokeWidth={1.2} strokeDasharray="6 3" /><text x={6} y={horizonY - 4} fontSize={9} fill="#1f4f9a">アイレベル（水平線）</text></>}
          </svg>
        </div>
        <div className="controls card">
          <label className="ctrl"><span className="ctrl-row"><span>カメラの高さ</span><span>{camY.toFixed(1)} m</span></span><input type="range" min={0.1} max={6} step={0.05} value={camY} onChange={(e) => setCamY(+e.target.value)} /></label>
          <label className="ctrl"><span className="ctrl-row"><span>画角（FOV）</span><span>{fov}°　{fov >= 70 ? '広角' : fov <= 28 ? '望遠' : '標準付近'}</span></span><input type="range" min={10} max={110} value={fov} onChange={(e) => setFov(+e.target.value)} /></label>
          <p className="small muted">カメラ距離 約{cam.dist.toFixed(1)}m ／ 角度 {cam.pitch > 0 ? `見上げ ${Math.round(cam.pitch)}°` : `見下ろし ${Math.round(-cam.pitch)}°`}</p>
          <label className="check"><input type="checkbox" checked={showHorizon} onChange={(e) => setShowHorizon(e.target.checked)} /> 水平線を表示</label>
          <div className="btn-row"><button type="button" className="btn" onClick={() => { r.submit(); record(r.task.judge(camY, fov, cam.pitch, tol).score) }}>判定する</button></div>
          <p className="small muted">※FOVは3DCGの縦方向の視野角です。現実のレンズのmm換算とは一致しません。VRChatカメラのズームの表示単位は公式Wikiで確認してください。</p>
        </div>
      </div>
      {res && <ResultPanel score={Math.round(res.score)} checks={res.checks} explain={res.explain} onRetry={() => r.retry()} onReroll={r.reroll} onNext={() => r.next()} />}
    </GameShell>
  )
}
