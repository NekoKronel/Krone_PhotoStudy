import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import type { Decomposition, Finding } from '../../lib/decompose'
import { buildQuiz, improvements } from '../../lib/recipeGen'
import { featureById, layerById, poseChecklist, techniqueById } from '../../data/studio'
import { CertaintyBadge, type Level } from './FindingCard'

type Mode = 'step' | 'quiz' | 'improve'

/** 学習モード（追加仕様 8）：分解して学ぶ／クイズ／改善提案 */
export function LearnPanel({ d, findings, level, source, onSelect, quizBest, onQuizDone }: { d: Decomposition; findings: Finding[]; level: Level; source: 'own' | 'reference'; onSelect: (f: Finding) => void; quizBest?: number; onQuizDone?: (score: number) => void }) {
  const [mode, setMode] = useState<Mode>(source === 'own' ? 'improve' : 'step')
  return (
    <div>
      <div className="seg" role="tablist" aria-label="学習モード">
        {([['step', '分解して学ぶ'], ['quiz', 'クイズ'], ['improve', '改善提案']] as const).map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={mode === k} className={mode === k ? 'active' : ''} onClick={() => setMode(k)}>{l}</button>)}
      </div>
      {mode === 'step' && <StepMode findings={findings} level={level} onSelect={onSelect} />}
      {mode === 'quiz' && <QuizMode d={d} onSelect={onSelect} best={quizBest} onDone={onQuizDone} />}
      {mode === 'improve' && <ImproveMode d={d} source={source} />}
      <p className="small muted" style={{ marginTop: '1rem' }}>再現チャレンジは「再現・Before/After」タブで行えます。</p>
    </div>
  )
}

function StepMode({ findings, level, onSelect }: { findings: Finding[]; level: Level; onSelect: (f: Finding) => void }) {
  const [i, setI] = useState(0)
  const f = findings[Math.min(i, findings.length - 1)]
  if (!f) return <p className="muted">分解できる要素がありません。</p>
  const k = featureById[f.id], L = layerById[f.layer]
  const go = (n: number) => { const j = (n + findings.length) % findings.length; setI(j); onSelect(findings[j]) }
  return (
    <div className="step-learn" style={{ '--c': L.color } as React.CSSProperties}>
      <p className="small muted">画像の要素を1つずつ見ていきます。画像上で該当箇所が強調されます（{i + 1} / {findings.length}）。</p>
      <div className="step-card">
        <p className="fcard-layer">{L.name}</p>
        <h3>{k.name} <CertaintyBadge c={f.certainty} /></h3>
        <p>{f.result}</p>
        <p className="small">{level === 'beginner' ? k.beginner : k.expert}</p>
        <p className="small"><strong>再現のコツ：</strong>{k.howTo[0]}</p>
        <p className="small">{k.techniques.slice(0, 2).map((t) => <Link key={t} to={`/technique/${t}`} className="chip link small">{techniqueById[t].name}</Link>)}</p>
      </div>
      <div className="btn-row">
        <button type="button" className="btn ghost" onClick={() => go(i - 1)}>← 前の要素</button>
        <button type="button" className="btn" onClick={() => go(i + 1)}>次の要素 →</button>
      </div>
    </div>
  )
}

function QuizMode({ d, onSelect, best, onDone }: { d: Decomposition; onSelect: (f: Finding) => void; best?: number; onDone?: (score: number) => void }) {
  const [seed, setSeed] = useState(1)
  const qs = useMemo(() => buildQuiz(d, seed), [d, seed])
  const [ans, setAns] = useState<Record<number, number>>({})
  const done = Object.keys(ans).length === qs.length && qs.length > 0
  const score = qs.filter((q, i) => ans[i] === q.answer).length
  if (!qs.length) return <p className="muted">クイズを作れるだけの特徴が見つかりませんでした。分析項目を増やして分析し直してください。</p>
  return (
    <div>
      <p className="small muted">画像を見て、分析で見つかった特徴を選びましょう。正解は「この分析で見つかった特徴」です（推定を含みます）。{best !== undefined && `これまでの最高：${best} / ${qs.length}`}</p>
      <ol className="quiz-list">
        {qs.map((q, i) => (
          <li key={`${seed}-${i}`} className="quiz">
            <p className="quiz-q"><span className="quiz-n">Q{i + 1}</span>{q.q}</p>
            <div className="quiz-choices">
              {q.choices.map((c, j) => {
                const a = ans[i]
                const cls = a === undefined ? '' : j === q.answer ? 'correct' : j === a ? 'wrong' : 'dim'
                return <button key={c} type="button" className={`quiz-choice ${cls}`} disabled={a !== undefined} onClick={() => {
                  const next = { ...ans, [i]: j }; setAns(next)
                  const f = d.findings.find((x) => x.id === q.findingId); if (f) onSelect(f)
                  if (Object.keys(next).length === qs.length) onDone?.(qs.filter((qq, k) => next[k] === qq.answer).length)
                }}>{c}</button>
              })}
            </div>
            {ans[i] !== undefined && <p className={`quiz-explain ${ans[i] === q.answer ? 'ok' : 'ng'}`}>{ans[i] === q.answer ? '正解！ ' : '不正解。 '}{q.explain}</p>}
          </li>
        ))}
      </ol>
      {done && <div className="card"><p><strong>{score} / {qs.length} 問正解</strong></p><button type="button" className="btn" onClick={() => { setAns({}); setSeed((s) => s + 1) }}>問題を変えて再挑戦</button></div>}
    </div>
  )
}

function ImproveMode({ d, source }: { d: Decomposition; source: 'own' | 'reference' }) {
  const list = improvements(d)
  return (
    <div>
      <p className="small muted">{source === 'own' ? '自分の写真をさらに良くするための提案です。' : '参考作品にも当てはめられる「別の表現の可能性」です。'}改善案は唯一の正解ではありません。それぞれ複数の方向性を示しているので、写真で伝えたいことに合うものを選んでください。</p>
      {list.length === 0 && <p>大きな改善点は見つかりませんでした。構図・光・色を1つずつ変えた別パターンを撮って、表現の幅を広げましょう。</p>}
      {list.map((s) => (
        <section key={s.area} className="improve" style={{ '--c': layerById[s.layer].color } as React.CSSProperties}>
          <h3>{s.area}</h3>
          <p className="small">{s.observation}</p>
          <ul className="improve-opts">{s.options.map((o) => <li key={o.label}><span className="chip small accent">{o.label}</span> {o.text} <Link className="small" to={`/technique/${o.techniqueId}`}>→ {techniqueById[o.techniqueId].name}</Link></li>)}</ul>
        </section>
      ))}
      <section className="improve" style={{ '--c': '#646a78' } as React.CSSProperties}>
        <h3>ポーズ（目で確認）</h3>
        <p className="small">ポーズは自動では分析していません。次のポイントを見ながら確認しましょう。</p>
        <ul className="improve-opts">{poseChecklist.map((p) => <li key={p.q}>{p.q} <Link className="small" to={`/technique/${p.techniqueId}`}>→ {techniqueById[p.techniqueId].name}</Link></li>)}</ul>
      </section>
    </div>
  )
}
