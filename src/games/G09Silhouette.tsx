import { useMemo, useEffect, useState, type ReactNode } from 'react'
import { gameById } from '../data'
import { PoseFigure, neutralPose, poseJoints, type Pose } from '../components/figure'
import { GameShell, ResultPanel, TaskTabs, randInt, shuffle, clamp, useGameRecord, useRounds, type Check, type Level } from './common'

const X = 75, Y = 105, HGT = 165
const P = (p: Partial<Pose>): Pose => ({ ...neutralPose, ...p })
type Pt = [number, number]
const segDist = (p: Pt, a: Pt, b: Pt) => {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]]
  const t = clamp(((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy), 0, 1)
  return Math.hypot(p[0] - (a[0] + dx * t), p[1] - (a[1] + dy * t))
}
function sil(p: Pose) {
  const j = poseJoints(p, X, Y, HGT)
  const gap = (pt: Pt) => segDist(pt, j.neck, j.hip) - HGT * 0.085
  return {
    j,
    lGap: Math.min(gap(j.lEl), gap(j.lHa)), rGap: Math.min(gap(j.rEl), gap(j.rHa)),
    upHands: [j.lHa, j.rHa].filter((h) => h[1] < j.lSh[1] - 4).length,
    headHit: [j.lHa, j.rHa, j.lEl, j.rEl].some((h) => Math.hypot(h[0] - j.headC[0], h[1] - j.headC[1]) < HGT * 0.1),
    legGap: Math.abs(j.lFt[0] - j.rFt[0]),
  }
}

// ---------- 比較ラウンド ----------
interface Compare { kind: 'compare'; title: string; goal: string; options: { pose: Pose; note: string }[]; answer: number; explain: ReactNode }
// ---------- 制作ラウンド（シルエットだけを見ながらポーズを作る） ----------
interface Build { kind: 'build'; title: string; goal: string; judge: (p: Pose, tol: number) => { checks: Check[]; score: number; explain: ReactNode } }
type Round = Compare | Build

const rounds: Round[] = [
  { kind: 'compare', title: '手を振る', goal: '「手を振っている」ことが、黒いシルエットだけで一番伝わるのはどれ？',
    options: [
      { pose: P({ rUpper: 120, rLower: -95 }), note: '手が顔に重なって頭の輪郭に吸収され、手の形が読めない' },
      { pose: P({ rUpper: 120, rLower: 170, lUpper: -15 }), note: '腕が体と頭から離れ、手の形が輪郭に出ている' },
      { pose: P({ rUpper: -5, rLower: -60 }), note: '手が胴体の前にあり、黒塗りでは消えてしまう' },
    ], answer: 1,
    explain: <p>シルエットで動作を伝えるには、動作の主役（ここでは振っている手）が胴体や頭の輪郭の「外」に出ている必要があります。顔や体の前で行う動作は、黒く塗ると輪郭に吸収されて消えてしまいます。</p> },
  { kind: 'compare', title: '喜び（バンザイ）', goal: '「やったー！」という喜びが最も伝わるシルエットは？',
    options: [
      { pose: P({ lUpper: -176, lLower: -178, rUpper: 176, rLower: 178 }), note: '腕がまっすぐ上で頭の輪郭とくっつき、形が細い塊になる' },
      { pose: P({ lUpper: 5, lLower: 60, rUpper: -5, rLower: -60 }), note: '手が胸の前にあり、黒塗りでは胴体に消える' },
      { pose: P({ torso: -4, head: 8, lUpper: -140, lLower: -155, rUpper: 140, rLower: 155, lThigh: -10, rThigh: 10 }), note: '腕がV字に開き、頭との間に隙間がある' },
    ], answer: 2,
    explain: <p>同じ「腕を上げる」動作でも、腕が頭にくっつくと輪郭が一本の塊になり、喜びの勢いが伝わりません。V字に開くと、腕と頭の間に空間が生まれ、開放的なシルエットになります。</p> },
  { kind: 'compare', title: '走り出す', goal: '「走り出す瞬間」が最も伝わるシルエットは？',
    options: [
      { pose: P({ torso: 4, lThigh: -6, rThigh: 6, lUpper: -10, rUpper: 10 }), note: '脚がそろっていて静止して見える' },
      { pose: P({ torso: 2, lThigh: -18, rThigh: 18, lUpper: 3, lLower: 5, rUpper: -3, rLower: -5 }), note: '脚は開いているが、腕が体に重なり前傾もなく方向が曖昧' },
      { pose: P({ torso: 14, head: -6, lThigh: -40, lShin: 10, rThigh: 45, rShin: -40, lUpper: 50, lLower: 100, rUpper: -50, rLower: -10 }), note: '前傾＋脚と腕が大きく開き、進行方向が明確' },
    ], answer: 2,
    explain: <p>動きのシルエットは「前傾」「手足の開き」「その間のネガティブスペース」で作られます。脚と腕を交互に大きく開くと、黒塗りでも進行方向とスピードが読み取れます。</p> },
  { kind: 'build', title: '作ってみよう：手を振る', goal: 'シルエットだけを見ながら、片手を大きく振っているポーズを作りましょう。もう片方の腕も体から少し離し、手で顔を隠さないこと。',
    judge: (p, t) => { const s = sil(p); const wave = s.upHands >= 1; const sep = Math.min(s.lGap, s.rGap) > 6 / t; const face = !s.headHit
      return { score: (wave ? 40 : 0) + (sep ? 35 : clamp(Math.min(s.lGap, s.rGap) * 3, 0, 30)) + (face ? 25 : 0), checks: [
        { label: '片手が肩より上', ok: wave, detail: `上がっている手 ${s.upHands}本` },
        { label: '両腕が胴体から離れている', ok: sep, detail: `隙間 左${Math.max(0, Math.round(s.lGap))} / 右${Math.max(0, Math.round(s.rGap))}px` },
        { label: '手や肘が頭に重なっていない', ok: face, detail: face ? 'OK' : '頭の輪郭に手が吸収されています' },
      ], explain: <p>色や表情が見えなくても伝わるかを確認する練習です。VRChatでは、逆光の窓辺や夕日の前に立つと実際にこのシルエットが写ります。撮影後に写真を暗く・高コントラストにして確認する方法も有効です。</p> } } },
  { kind: 'build', title: '作ってみよう：特徴を見せる', goal: '腕・脚の両方に隙間を作り、全身の形がはっきり分かる「キャラクター紹介」向けのシルエットを作りましょう。',
    judge: (p, t) => { const s = sil(p); const arms = s.lGap > 8 / t && s.rGap > 8 / t; const legs = s.legGap > 28 / t; const face = !s.headHit
      return { score: (arms ? 40 : 0) + (legs ? 35 : clamp(s.legGap, 0, 25)) + (face ? 25 : 0), checks: [
        { label: '両腕に隙間', ok: arms, detail: `隙間 左${Math.max(0, Math.round(s.lGap))} / 右${Math.max(0, Math.round(s.rGap))}px` },
        { label: '脚の間に隙間', ok: legs, detail: `足先の間隔 ${Math.round(s.legGap)}px` },
        { label: '頭の輪郭がきれい（耳・髪が見える）', ok: face, detail: face ? 'OK' : '手が頭に重なっています' },
      ], explain: <p>キャラクター紹介の写真では、アバターの特徴（耳・髪型・衣装の裾）が輪郭に現れることが大切です。腕・脚の隙間は、体の形と衣装のシルエットを分離して見せます。真正面の直立より、少し手足を開いたポーズの方が個性が伝わります。</p> } } },
]

const sliders: [keyof Pose, string, number, number][] = [
  ['torso', '体の傾き', -30, 30], ['head', '頭の傾き', -35, 35],
  ['lUpper', '左腕（上腕）', -180, 90], ['lLower', '左腕（前腕）', -180, 180], ['rUpper', '右腕（上腕）', -90, 180], ['rLower', '右腕（前腕）', -180, 180],
  ['lThigh', '左脚（もも）', -60, 40], ['lShin', '左脚（すね）', -60, 60], ['rThigh', '右脚（もも）', -40, 60], ['rShin', '右脚（すね）', -60, 60],
]

export default function G09Silhouette() {
  const game = gameById.g09
  const [level, setLevel] = useState<Level>(1)
  const r = useRounds(rounds)
  const [pick, setPick] = useState<number | null>(null)
  const [p, setP] = useState<Pose>({ ...neutralPose })
  const [peek, setPeek] = useState(false)
  const record = useGameRecord('g09')
  const tol = level === 1 ? 1.3 : level === 2 ? 1 : 0.75
  // 選択肢の並びを出題ごとにシャッフル（正解の位置が毎回変わる）
  const t = useMemo<Round>(() => { const x = r.task; if (x.kind !== 'compare') return x; const perm = shuffle(x.options.map((_, i) => i)); return { ...x, options: perm.map((k) => x.options[k]), answer: perm.indexOf(x.answer) } }, [r.round, r.index]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    setPick(null); setPeek(false); setP({ ...neutralPose, torso: randInt(-5, 5), lUpper: randInt(-20, 5), rUpper: randInt(-5, 20), lLower: randInt(-20, 10), rLower: randInt(-10, 20) })
  }, [r.round]) // eslint-disable-line react-hooks/exhaustive-deps
  const go = (i: number) => r.goto(i)

  let res: { checks: Check[]; score: number; explain: ReactNode } | null = null
  if (r.done && t.kind === 'compare' && pick !== null) {
    const ok = pick === t.answer
    res = { score: ok ? 100 : 0, checks: t.options.map((o, i) => ({ label: `${String.fromCharCode(65 + i)}${i === t.answer ? '（正解）' : ''}`, ok: i === t.answer, detail: o.note })), explain: t.explain }
  } else if (r.done && t.kind === 'build') res = t.judge(p, tol)

  return (
    <GameShell game={game} level={level} onLevel={setLevel}
      howTo={['比較ラウンド：3つの黒いシルエットから、テーマが最も伝わるものを選びます。答えの後にカラー表示で中身を確認できます。', '制作ラウンド：スライダーでポーズを作ります。表示はシルエットのみ（「カラーで確認」で一時的に中身を見られます）。', '「判定する」で得点と解説が表示されます。']}
      hints={['動作の主役（手・足）が、胴体や頭の輪郭の外に出ているかを見ましょう。', '腕と体の間の小さな隙間が、形を読みやすくします。', '「むずかしい」では、制作ラウンドの判定が厳しくなります。']}>
      <TaskTabs labels={rounds.map((x) => x.title)} index={r.index} onPick={go} onRandom={r.random} />
      <div className="card task-box"><h2>{t.kind === 'compare' ? '比較' : '制作'}：{t.title}</h2><p>{t.goal}</p></div>
      {t.kind === 'compare' ? (
        <div className="choice-grid">
          {t.options.map((o, i) => {
            const state = !r.done ? (pick === i ? 'picked' : '') : i === t.answer ? 'correct' : i === pick ? 'wrong' : ''
            return (
              <button key={i} type="button" className={`choice-card ${state}`} disabled={r.done} onClick={() => { setPick(i); r.submit(); record(i === t.answer ? 100 : 0) }} aria-label={`候補${String.fromCharCode(65 + i)}`}>
                <svg viewBox="0 0 150 200" style={{ width: '100%', background: '#f0c890', borderRadius: 6 }}><PoseFigure pose={o.pose} x={X} y={Y} h={HGT} silhouette={!r.done} /></svg>
                <strong>{String.fromCharCode(65 + i)}</strong>
              </button>
            )
          })}
        </div>
      ) : (
        <div className="stage-wrap">
          <div className="stage" style={{ maxWidth: 360 }}>
            <svg viewBox="0 0 150 200"><rect width={150} height={200} fill="#f0c890" /><PoseFigure pose={p} x={X} y={Y} h={HGT} silhouette={!peek && !r.done} /></svg>
          </div>
          <div className="controls card">
            {sliders.map(([k, l, mn, mx]) => (
              <label key={k} className="ctrl"><span className="ctrl-row small"><span>{l}</span><span>{p[k]}°</span></span><input type="range" min={mn} max={mx} value={p[k]} onChange={(e) => setP({ ...p, [k]: +e.target.value })} /></label>
            ))}
            <div className="btn-row">
              <button type="button" className="btn" onClick={() => { r.submit(); record(t.judge(p, tol).score) }}>判定する</button>
              <button type="button" className="btn ghost small" onPointerDown={() => setPeek(true)} onPointerUp={() => setPeek(false)} onPointerLeave={() => setPeek(false)}
                onKeyDown={(e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); setPeek(true) } }} onKeyUp={() => setPeek(false)} onBlur={() => setPeek(false)} aria-pressed={peek}>押している間カラーで確認</button>
            </div>
          </div>
        </div>
      )}
      {res && <ResultPanel score={Math.round(res.score)} checks={res.checks} explain={res.explain} onRetry={() => { setPick(null); r.retry() }} onReroll={r.reroll} onNext={() => go(r.index + 1)} />}
    </GameShell>
  )
}
