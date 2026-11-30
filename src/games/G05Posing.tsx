import { useEffect, useState, type ReactNode } from 'react'
import { gameById } from '../data'
import { PoseFigure, neutralPose, poseJoints, type Pose } from '../components/figure'
import { GameShell, ResultPanel, TaskTabs, randInt, clamp, useGameRecord, useRounds, type Check, type Level } from './common'

const X = 150, Y = 105, HGT = 170
type P = [number, number]

/** 点と線分の距離 */
const segDist = (p: P, a: P, b: P) => {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]]
  const t = clamp(((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy), 0, 1)
  return Math.hypot(p[0] - (a[0] + dx * t), p[1] - (a[1] + dy * t))
}

function features(p: Pose) {
  const j = poseJoints(p, X, Y, HGT)
  const torsoW = HGT * 0.085
  const gap = (pt: P) => segDist(pt, j.neck, j.hip) - torsoW
  const lGap = Math.min(gap(j.lEl), gap(j.lHa)), rGap = Math.min(gap(j.rEl), gap(j.rHa))
  const handsUp = [j.lHa, j.rHa].filter((h) => h[1] < j.lSh[1] - 4).length
  const headOverlap = [j.lHa, j.rHa].some((h) => Math.hypot(h[0] - j.headC[0], h[1] - j.headC[1]) < HGT * 0.09)
  const loa = Math.abs(p.torso) + Math.abs(p.head) * 0.6 + Math.abs(p.hipTilt) * 0.5
  return { lGap, rGap, handsUp, headOverlap, loa, j }
}

interface Task { title: string; goal: string; example: Pose; judge: (p: Pose, tol: number) => { checks: Check[]; score: number; explain: ReactNode } }

const tasks: Task[] = [
  { title: '元気・躍動感', goal: '「元気いっぱい」をテーマに、腕を高く上げ、体を傾けて動きのあるポーズを作りましょう。',
    example: { ...neutralPose, torso: 10, head: -12, lUpper: -150, lLower: -170, rUpper: 60, rLower: 100, lThigh: -16, rThigh: 18, rShin: 30 },
    judge: (p, t) => { const f = features(p); const up = f.handsUp >= 1; const open = Math.max(f.lGap, f.rGap) > 18 / t; const line = f.loa >= 8 * t
      return { score: (up ? 35 : 0) + (open ? 30 : 0) + (line ? 35 : clamp(f.loa * 3, 0, 30)), checks: [
        { label: '手が肩より上', ok: up, detail: `上がっている手 ${f.handsUp}本` },
        { label: '体から腕が開いている', ok: open, detail: '腕を体から離すと開放的で元気な印象になります' },
        { label: '体のライン（傾き）', ok: line, detail: `ラインの強さ ${Math.round(f.loa)}（直立だと0）` },
      ], explain: <p>開いたシルエットと、体を傾けて作るラインオブアクションは、エネルギーと前向きさを伝えます。直立のまま腕だけ上げるより、体全体をC字・S字に傾けると「動きの途中」に見えます。</p> } } },
  { title: 'コントラポスト', goal: '片足に体重を乗せ、肩と腰を逆方向に傾けた、自然でリラックスした立ち姿を作りましょう。',
    example: { ...neutralPose, torso: -3, shoulderTilt: 10, hipTilt: -12, lThigh: -14, lShin: 4, rThigh: 2, lUpper: -14, rUpper: 30, rLower: 70 },
    judge: (p, t) => { const opp = p.shoulderTilt * p.hipTilt < 0; const hip = Math.abs(p.hipTilt) >= 6 * t; const sh = Math.abs(p.shoulderTilt) >= 4 * t; const leg = Math.abs(p.lThigh + p.rThigh) >= 6 || Math.abs(Math.abs(p.lThigh) - Math.abs(p.rThigh)) >= 8
      return { score: (opp ? 35 : 0) + (hip ? 25 : 0) + (sh ? 15 : 0) + (leg ? 25 : 0), checks: [
        { label: '肩と腰が逆に傾く', ok: opp, detail: `肩 ${p.shoulderTilt}° / 腰 ${p.hipTilt}°` },
        { label: '腰がしっかり傾いている', ok: hip, detail: `腰の傾き ${Math.abs(p.hipTilt)}°（目安：6°以上）` },
        { label: '肩も傾いている', ok: sh, detail: `肩の傾き ${Math.abs(p.shoulderTilt)}°` },
        { label: '左右の脚が非対称', ok: leg, detail: '支える脚と遊ばせる脚の違いを作る' },
      ], explain: <p>両足均等の直立は硬く緊張して見えます。片足に体重を乗せると腰が傾き、バランスを取るため肩が逆に傾きます。この対比が体にS字を作り、自然でリラックスした魅力的な立ち姿になります。</p> } } },
  { title: '読みやすいシルエット', goal: '黒く塗りつぶしても何をしているか分かるよう、両腕と胴体の間に隙間を作りましょう。手で顔を隠さないこと。',
    example: { ...neutralPose, lUpper: -60, lLower: -150, rUpper: 40, rLower: 20, rThigh: 14 },
    judge: (p, t) => { const f = features(p); const lOk = f.lGap > 10 / t, rOk = f.rGap > 10 / t
      return { score: (lOk ? 40 : 0) + (rOk ? 40 : 0) + (!f.headOverlap ? 20 : 0), checks: [
        { label: '左腕と胴体の間に隙間', ok: lOk, detail: `隙間 約${Math.max(0, Math.round(f.lGap))}px` },
        { label: '右腕と胴体の間に隙間', ok: rOk, detail: `隙間 約${Math.max(0, Math.round(f.rGap))}px` },
        { label: '手が顔に重なっていない', ok: !f.headOverlap, detail: f.headOverlap ? '手が顔のシルエットに重なっています' : 'OK' },
      ], explain: <p>シルエットは「情報の圧縮」です。逆光・遠景・SNSの小さなサムネイルでも伝わるかは、輪郭で決まります。腕と体の間の小さな隙間（ネガティブスペース）があるだけで、腕の動きが読めるようになります。右のシルエット表示で確認しましょう。</p> } } },
  { title: '切ない・内向的', goal: '「切ない」をテーマに、腕を体に寄せ、頭を傾けた閉じたポーズを作りましょう。',
    example: { ...neutralPose, torso: -4, head: 18, shoulderTilt: -6, lUpper: 10, lLower: 40, rUpper: -10, rLower: -50, lThigh: -2, rThigh: 2 },
    judge: (p, t) => { const f = features(p); const closed = f.lGap < 14 * t && f.rGap < 14 * t; const head = Math.abs(p.head) >= 10 / t; const down = f.handsUp === 0
      return { score: (closed ? 40 : 0) + (head ? 35 : 0) + (down ? 25 : 0), checks: [
        { label: '腕が体に寄っている（閉じた形）', ok: closed, detail: `隙間 左${Math.round(f.lGap)} / 右${Math.round(f.rGap)}px` },
        { label: '頭を傾けている', ok: head, detail: `頭の傾き ${Math.abs(p.head)}°（目安：10°以上）` },
        { label: '手が肩より下', ok: down, detail: down ? 'OK' : '上がった手は開放的・元気な印象を与えます' },
      ], explain: <p>同じアバターでも、閉じたシルエット（腕を体に寄せる、身を縮める）と頭の傾きは、内向的・切ない・考え込む感情を伝えます。「読みやすいシルエット」の原則とは逆ですが、ポーズの良し悪しは「テーマに合っているか」で決まります。</p> } } },
]

const sliders: [keyof Pose, string, number, number][] = [
  ['torso', '体の傾き', -30, 30], ['head', '頭の傾き', -35, 35], ['shoulderTilt', '肩の傾き', -20, 20], ['hipTilt', '腰の傾き', -20, 20],
  ['lUpper', '左腕（上腕）', -180, 90], ['lLower', '左腕（前腕）', -180, 180], ['rUpper', '右腕（上腕）', -90, 180], ['rLower', '右腕（前腕）', -180, 180],
  ['lThigh', '左脚（もも）', -60, 40], ['lShin', '左脚（すね）', -60, 60], ['rThigh', '右脚（もも）', -40, 60], ['rShin', '右脚（すね）', -60, 60],
]

export default function G05Posing() {
  const game = gameById.g05
  const [level, setLevel] = useState<Level>(1)
  const r = useRounds(tasks)
  const [p, setP] = useState<Pose>({ ...neutralPose })
  const [showLine, setShowLine] = useState(true)
  useEffect(() => {
    setP({ ...neutralPose, torso: randInt(-6, 6), head: randInt(-8, 8), lUpper: randInt(-40, 5), lLower: randInt(-40, 10), rUpper: randInt(-5, 40), rLower: randInt(-10, 40), lThigh: randInt(-8, 0), rThigh: randInt(0, 8) })
  }, [r.round]) // eslint-disable-line react-hooks/exhaustive-deps
  const record = useGameRecord('g05')
  const tol = level === 1 ? 1.3 : level === 2 ? 1 : 0.75
  const res = r.done ? r.task.judge(p, tol) : null

  return (
    <GameShell game={game} level={level} onLevel={setLevel}
      howTo={['スライダーで体・頭・肩・腰・腕・脚の角度を調整してポーズを作ります。', '左がカラー、右がシルエット（黒塗り）表示です。赤い点線はラインオブアクション（体の流れ）です。', 'テーマに合うポーズができたら「判定する」。判定後に参考ポーズも表示されます。']}
      hints={['「左・右」は画面上の左右です。', '腕の角度は0°で真下、±90°で横、±180°で真上です。', 'VRChatではFBTの有無で取れるポーズが変わります。ここで学ぶ「シルエット」「ライン」の考え方は、上半身だけのポーズでも使えます。']}>
      <TaskTabs labels={tasks.map((x) => x.title)} index={r.index} onPick={(i) => r.goto(i)} onRandom={r.random} />
      <div className="card task-box"><h2>テーマ：{r.task.title}</h2><p>{r.task.goal}</p></div>
      <div className="stage-wrap">
        <div>
          <div className="stage">
            <svg viewBox="0 0 300 200">
              <rect width={150} height={200} fill="#e9e4f0" /><rect x={150} width={150} height={200} fill="#f0c890" />
              <g transform="translate(-75,0)"><PoseFigure pose={p} x={X} y={Y} h={HGT} showLine={showLine} /></g>
              <g transform="translate(75,0)"><PoseFigure pose={p} x={X} y={Y} h={HGT} silhouette /></g>
              <text x={8} y={14} fontSize={10} fill="#333">カラー</text><text x={158} y={14} fontSize={10} fill="#333">シルエット</text>
            </svg>
          </div>
          {res && (
            <div className="card">
              <h3>参考ポーズ（一例）</h3>
              <svg viewBox="0 0 150 200" style={{ width: 160, background: '#e9e4f0', borderRadius: 8 }}><PoseFigure pose={r.task.example} x={75} y={Y} h={HGT} showLine /></svg>
              <div className="btn-row"><button type="button" className="btn ghost small" onClick={() => setP(r.task.example)}>参考ポーズを試す</button></div>
            </div>
          )}
        </div>
        <div className="controls card">
          {sliders.map(([k, l, mn, mx]) => (
            <label key={k} className="ctrl"><span className="ctrl-row small"><span>{l}</span><span>{p[k]}°</span></span>
              <input type="range" min={mn} max={mx} value={p[k]} onChange={(e) => setP({ ...p, [k]: +e.target.value })} /></label>
          ))}
          <label className="check"><input type="checkbox" checked={showLine} onChange={(e) => setShowLine(e.target.checked)} /> ラインオブアクションを表示</label>
          <div className="btn-row">
            <button type="button" className="btn" onClick={() => { r.submit(); record(r.task.judge(p, tol).score) }}>判定する</button>
            <button type="button" className="btn ghost small" onClick={() => setP({ ...neutralPose })}>直立に戻す</button>
          </div>
        </div>
      </div>
      {res && <ResultPanel score={Math.round(res.score)} checks={res.checks} explain={res.explain} onRetry={() => r.retry()} onReroll={r.reroll} onNext={() => r.next()} />}
    </GameShell>
  )
}
