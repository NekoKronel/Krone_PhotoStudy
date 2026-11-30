import { useState } from 'react'
import type { QuizQuestion } from '../data/types'
import { recordQuiz, useStore } from '../lib/store'

export function Quiz({ questions }: { questions: QuizQuestion[] }) {
  return (
    <div className="quiz-list">
      {questions.map((q, i) => <QuizItem key={q.id} q={q} n={i + 1} />)}
    </div>
  )
}

function QuizItem({ q, n }: { q: QuizQuestion; n: number }) {
  const [picked, setPicked] = useState<number | null>(null)
  const prev = useStore((s) => s.quiz[q.id])
  const answered = picked !== null
  const correct = picked === q.answer

  return (
    <div className="quiz card">
      <p className="quiz-q"><span className="quiz-n">Q{n}</span>{q.q}
        {prev && !answered && <span className={`chip small ${prev.correct ? 'ok' : 'ng'}`}>前回：{prev.correct ? '正解' : '不正解'}</span>}
      </p>
      <div className="quiz-choices">
        {q.choices.map((c, i) => {
          const state = !answered ? '' : i === q.answer ? 'correct' : i === picked ? 'wrong' : 'dim'
          return (
            <button
              key={i}
              type="button"
              className={`quiz-choice ${state}`}
              disabled={answered}
              onClick={() => {
                setPicked(i)
                recordQuiz(q.id, i === q.answer)
              }}
            >
              {c}
            </button>
          )
        })}
      </div>
      {answered && (
        <div className={`quiz-explain ${correct ? 'ok' : 'ng'}`} role="status">
          <strong>{correct ? '正解！' : '不正解'}</strong>
          {!correct && <> 正解は「{q.choices[q.answer]}」。</>}
          <p>{q.explain}</p>
          <button type="button" className="btn ghost small" onClick={() => setPicked(null)}>もう一度挑戦</button>
        </div>
      )}
    </div>
  )
}
