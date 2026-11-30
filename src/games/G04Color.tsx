import { useEffect, useState, type ReactNode } from 'react'
import { gameById } from '../data'
import { Avatar } from '../components/figure'
import { GameShell, ResultPanel, TaskTabs, randInt, clamp, useGameRecord, useRounds, type Check, type Level } from './common'

interface HSL { h: number; s: number; l: number }
interface Design { main: HSL; sub: HSL; accent: HSL; mainPct: number; accentPct: number }
const css = (c: HSL) => `hsl(${c.h} ${c.s}% ${c.l}%)`
const hueDist = (a: number, b: number) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d }
const isWarm = (h: number) => h <= 60 || h >= 330
const isCool = (h: number) => h >= 170 && h <= 270
const near = (d: number, ok: number, zero: number) => clamp(((zero - d) / (zero - ok)) * 100, 0, 100)

interface Task { title: string; goal: string; judge: (d: Design, tol: number) => { checks: Check[]; score: number; explain: ReactNode } }

const tasks: Task[] = [
  { title: '静かな夜', goal: '「静かな夜」をテーマに、寒色で暗めのドミナントカラーを作りましょう。アクセントは自由です。',
    judge: (d, t) => {
      const cool = isCool(d.main.h); const dark = d.main.l <= 40 + 5 * t; const sat = d.main.s <= 75
      return { score: (cool ? 45 : 0) + (dark ? 35 : clamp(35 - (d.main.l - 40) * 1.5, 0, 35)) + (sat ? 20 : 0), checks: [
        { label: 'ドミナントが寒色', ok: cool, detail: `色相 ${d.main.h}°（青〜青紫＝170〜270°）` },
        { label: '暗めの明度', ok: dark, detail: `明度 ${d.main.l}%（目安：40%以下）` },
        { label: '彩度を抑えている', ok: sat, detail: `彩度 ${d.main.s}%（鮮やかすぎると騒がしい）` },
      ], explain: <p>寒色は「後退色」で、静けさ・冷たさ・孤独を感じさせます。暗く、彩度を抑えた青は夜の静けさを表すのに最適です。ここに暖色の小さなアクセント（街灯・ランタン）を置くと、「冷たい夜の中の温もり」という物語が生まれます。</p> }
    } },
  { title: '温かい思い出', goal: '「温かい思い出」をテーマに、暖色で明るめのドミナントカラーを作りましょう。',
    judge: (d, t) => {
      const warm = isWarm(d.main.h); const bright = d.main.l >= 45 - 5 * t && d.main.l <= 85
      return { score: (warm ? 60 : 0) + (bright ? 40 : 0), checks: [
        { label: 'ドミナントが暖色', ok: warm, detail: `色相 ${d.main.h}°（赤〜黄＝330〜60°）` },
        { label: '明るめの明度', ok: bright, detail: `明度 ${d.main.l}%（目安：45〜85%）` },
      ], explain: <p>暖色は「進出色」で、温かさ・親しみ・郷愁を感じさせます。明るく少し彩度を抑えた橙〜黄色は、夕方の光やセピア写真を連想させ、「思い出」の雰囲気を作ります。</p> }
    } },
  { title: '補色で主役を目立たせる', goal: 'ドミナントカラーの「補色」をアクセントにして、主役（アクセント部分）を強く目立たせましょう。',
    judge: (d, t) => {
      const hd = hueDist(d.main.h, d.accent.h); const comp = near(Math.abs(180 - hd), 20 * t, 70 * t)
      const satOk = d.accent.s >= d.main.s + 5; const small = d.accentPct <= 12
      return { score: comp * 0.6 + (satOk ? 20 : 0) + (small ? 20 : 0), checks: [
        { label: 'アクセントが補色', ok: comp >= 70, detail: `色相差 ${Math.round(hd)}°（目安：180°付近）` },
        { label: 'アクセントの方が鮮やか', ok: satOk, detail: `彩度 ドミナント${d.main.s}% / アクセント${d.accent.s}%` },
        { label: 'アクセントは少量', ok: small, detail: `面積 ${d.accentPct}%（目安：12%以下）` },
      ], explain: <p>補色同士は互いを最も引き立て合います。ただし同じ量・同じ彩度で使うと「ケンカ」してチカチカします。ドミナントの補色を、高い彩度で、小さな面積だけ使うのがコツです（青い夜にオレンジの灯り、緑の森に赤い傘）。</p> }
    } },
  { title: '類似色でまとめる', goal: '3色すべてを色相環の近い範囲（類似色）でまとめ、統一感のある配色を作りましょう。',
    judge: (d, t) => {
      const hs = [d.main.h, d.sub.h, d.accent.h]; let span = 0
      for (const a of hs) for (const b of hs) span = Math.max(span, hueDist(a, b))
      const sc = near(span, 60 * t, 140 * t); const lv = Math.abs(d.main.l - d.sub.l) >= 12
      return { score: sc * 0.75 + (lv ? 25 : 0), checks: [
        { label: '3色の色相が近い', ok: sc >= 70, detail: `最大の色相差 ${Math.round(span)}°（目安：60°以内）` },
        { label: '明度差で区別できる', ok: lv, detail: `ドミナントとサブの明度差 ${Math.abs(d.main.l - d.sub.l)}%（同系色は明度差で形を見せる）` },
      ], explain: <p>類似色配色は穏やかで統一感がありますが、色相が近いぶん形が埋もれがちです。明度差をしっかりつけると、まとまりを保ちながら主役が読みやすくなります。</p> }
    } },
  { title: '面積比 70:25:5', goal: 'ドミナント約70%・サブ約25%・アクセント約5%の面積比を作り、アクセントを一番鮮やかにしましょう。',
    judge: (d, t) => {
      const sub = 100 - d.mainPct - d.accentPct
      const err = Math.abs(d.mainPct - 70) + Math.abs(sub - 25) + Math.abs(d.accentPct - 5)
      const sc = near(err, 8 * t, 50 * t); const sat = d.accent.s >= Math.max(d.main.s, d.sub.s)
      return { score: sc * 0.7 + (sat ? 30 : 0), checks: [
        { label: '面積比', ok: sc >= 70, detail: `現在 ${d.mainPct}:${sub}:${d.accentPct}（目標 70:25:5）` },
        { label: 'アクセントが最も鮮やか', ok: sat, detail: `彩度 ${d.main.s}/${d.sub.s}/${d.accent.s}%` },
      ], explain: <p>色の「量」に差をつけると、まとまり（ドミナント）と焦点（アクセント）が両立します。同じ3色でも、面積が均等だと散漫に、差があると洗練された印象になります。アクセントは少量・高彩度で、主役の近くに置きましょう。</p> }
    } },
]

function ColorEditor({ label, c, onChange }: { label: string; c: HSL; onChange: (c: HSL) => void }) {
  return (
    <div className="ctrl">
      <span className="ctrl-row"><strong>{label}</strong><span className="swatch on" style={{ background: css(c), width: 26, height: 26 }} aria-hidden /></span>
      <label className="ctrl"><span className="ctrl-row small"><span>色相</span><span>{c.h}°</span></span>
        <input type="range" min={0} max={359} value={c.h} onChange={(e) => onChange({ ...c, h: +e.target.value })} /><span className="hue-bar" aria-hidden /></label>
      <label className="ctrl"><span className="ctrl-row small"><span>彩度</span><span>{c.s}%</span></span><input type="range" min={0} max={100} value={c.s} onChange={(e) => onChange({ ...c, s: +e.target.value })} /></label>
      <label className="ctrl"><span className="ctrl-row small"><span>明度</span><span>{c.l}%</span></span><input type="range" min={5} max={95} value={c.l} onChange={(e) => onChange({ ...c, l: +e.target.value })} /></label>
    </div>
  )
}

export default function G04Color() {
  const game = gameById.g04
  const [level, setLevel] = useState<Level>(1)
  const r = useRounds(tasks)
  const [d, setD] = useState<Design>({ main: { h: 120, s: 50, l: 55 }, sub: { h: 300, s: 50, l: 55 }, accent: { h: 60, s: 50, l: 55 }, mainPct: 40, accentPct: 30 })
  useEffect(() => {
    setD({ main: { h: randInt(0, 359), s: randInt(25, 75), l: randInt(30, 70) }, sub: { h: randInt(0, 359), s: randInt(25, 75), l: randInt(30, 70) }, accent: { h: randInt(0, 359), s: randInt(25, 75), l: randInt(30, 70) }, mainPct: randInt(20, 60), accentPct: randInt(5, 30) })
  }, [r.round]) // eslint-disable-line react-hooks/exhaustive-deps
  const record = useGameRecord('g04')
  const tol = level === 1 ? 1.4 : level === 2 ? 1 : 0.7
  const res = r.done ? r.task.judge(d, tol) : null
  const subPct = 100 - d.mainPct - d.accentPct
  // シーン：背景＝ドミナント、地面と衣装＝サブ、ランタンとリボン＝アクセント
  const groundH = clamp(subPct * 1.4, 10, 150)
  const lantern = 4 + Math.sqrt(d.accentPct) * 4.5

  return (
    <GameShell game={game} level={level} onLevel={setLevel}
      howTo={['ドミナント（背景）・サブ（地面と衣装）・アクセント（ランタン）の3色を、色相・彩度・明度のスライダーで作ります。', '面積比スライダーで、各色が画面に占める量を調整します。プレビューの地面の高さやランタンの大きさが変わります。', 'テーマに合う配色ができたら「判定する」。']}
      hints={['色相は色相環の角度です。0°＝赤、60°＝黄、120°＝緑、180°＝シアン、240°＝青、300°＝マゼンタ。', '補色は色相を180°ずらした色です。', '迷ったら、まず明度（明るさ）を決めると雰囲気が決まりやすくなります。']}>
      <TaskTabs labels={tasks.map((x) => x.title)} index={r.index} onPick={(i) => r.goto(i)} onRandom={r.random} />
      <div className="card task-box"><h2>テーマ：{r.task.title}</h2><p>{r.task.goal}</p></div>
      <div className="stage-wrap">
        <div>
          <div className="stage">
            <svg viewBox="0 0 300 200">
              <rect width={300} height={200} fill={css(d.main)} />
              <rect y={200 - groundH} width={300} height={groundH} fill={css(d.sub)} />
              <rect y={200 - groundH} width={300} height={groundH} fill="#000" opacity={0.15} />
              <Avatar x={120} y={210} h={170} cloth={css(d.sub)} hair="#2a2430" />
              <line x1={200} y1={200 - groundH} x2={200} y2={70} stroke="#222" strokeWidth={3} />
              <circle cx={200} cy={70 + lantern} r={lantern} fill={css(d.accent)} />
              <circle cx={200} cy={70 + lantern} r={lantern * 1.8} fill={css(d.accent)} opacity={0.2} />
              <circle cx={133} cy={57} r={3 + d.accentPct / 6} fill={css(d.accent)} />
            </svg>
          </div>
          <div className="progress-track" style={{ height: 22, display: 'flex', marginTop: 8 }} aria-label="色の面積比">
            <div style={{ width: `${d.mainPct}%`, background: css(d.main) }} /><div style={{ width: `${subPct}%`, background: css(d.sub) }} /><div style={{ width: `${d.accentPct}%`, background: css(d.accent) }} />
          </div>
          <p className="small muted">面積比 ドミナント {d.mainPct}% ： サブ {subPct}% ： アクセント {d.accentPct}%</p>
        </div>
        <div className="controls card">
          <ColorEditor label="ドミナント" c={d.main} onChange={(c) => setD({ ...d, main: c })} />
          <ColorEditor label="サブ" c={d.sub} onChange={(c) => setD({ ...d, sub: c })} />
          <ColorEditor label="アクセント" c={d.accent} onChange={(c) => setD({ ...d, accent: c })} />
          <label className="ctrl"><span className="ctrl-row"><span>ドミナントの面積</span><span>{d.mainPct}%</span></span><input type="range" min={10} max={90} value={d.mainPct} onChange={(e) => { const m = +e.target.value; setD({ ...d, mainPct: m, accentPct: Math.min(d.accentPct, 100 - m - 2) }) }} /></label>
          <label className="ctrl"><span className="ctrl-row"><span>アクセントの面積</span><span>{d.accentPct}%</span></span><input type="range" min={1} max={Math.max(1, 100 - d.mainPct - 2)} value={d.accentPct} onChange={(e) => setD({ ...d, accentPct: +e.target.value })} /></label>
          <div className="btn-row"><button type="button" className="btn" onClick={() => { r.submit(); record(r.task.judge(d, tol).score) }}>判定する</button></div>
        </div>
      </div>
      {res && <ResultPanel score={Math.round(res.score)} checks={res.checks} explain={res.explain} onRetry={() => r.retry()} onReroll={r.reroll} onNext={() => r.next()} />}
    </GameShell>
  )
}
