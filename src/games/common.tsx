import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import type { GameMeta } from '../data/types'
import { techniqueById } from '../data'
import { recordGame, useStore } from '../lib/store'

export type Level = 1 | 2 | 3
export const levelName = { 1: 'やさしい', 2: 'ふつう', 3: 'むずかしい' } as const

/** ミニゲーム共通の枠（仕様 6-1：操作説明・ヒント・難易度・得点・関連ページ） */
export function GameShell({ game, howTo, hints, level, onLevel, children }: {
  game: GameMeta; howTo: string[]; hints: string[]; level: Level; onLevel: (l: Level) => void; children: ReactNode
}) {
  const rec = useStore((s) => s.games[game.id])
  const [showHint, setShowHint] = useState(false)
  return (
    <div className="game">
      <div className="game-head">
        <div>
          <p className="eyebrow">GAME {String(game.no).padStart(2, '0')}</p>
          <h1>{game.title}</h1>
          <p className="muted">{game.summary}</p>
        </div>
        <div className="game-meta">
          <div className="seg" role="radiogroup" aria-label="難易度">
            {([1, 2, 3] as Level[]).map((l) => (
              <button key={l} role="radio" aria-checked={level === l} className={level === l ? 'active' : ''} onClick={() => onLevel(l)}>{levelName[l]}</button>
            ))}
          </div>
          <p className="small muted">最高点：{rec ? rec.best : '—'} ／ 挑戦 {rec?.plays ?? 0} 回</p>
        </div>
      </div>
      <details className="card howto" open>
        <summary>操作説明</summary>
        <ul>{howTo.map((h, i) => <li key={i}>{h}</li>)}</ul>
      </details>
      <div className="hint-row">
        <button type="button" className="btn ghost small" onClick={() => setShowHint((v) => !v)} aria-expanded={showHint}>{showHint ? 'ヒントを隠す' : '💡 初心者向けヒント'}</button>
        {showHint && <ul className="hint">{hints.map((h, i) => <li key={i}>{h}</li>)}</ul>}
      </div>
      {children}
      <section className="card">
        <h2>関連する学習ページ</h2>
        <div className="chips">{game.relatedTechniques.map((id) => techniqueById[id] && <Link key={id} className="chip link" to={`/technique/${id}`}>{techniqueById[id].name}</Link>)}</div>
      </section>
    </div>
  )
}

export interface Check { label: string; ok: boolean; detail: string }

/** 結果表示：得点・各チェックの合否と理由・解説・再挑戦 */
export function ResultPanel({ score, checks, explain, onRetry, onNext, nextLabel = '次の課題へ' }: {
  score: number; checks: Check[]; explain: ReactNode; onRetry: () => void; onNext?: () => void; nextLabel?: string
}) {
  const grade = score >= 90 ? '素晴らしい！' : score >= 70 ? '良い出来です' : score >= 40 ? 'あと一歩' : 'もう一度挑戦しよう'
  return (
    <div className="result card" role="status" aria-live="polite">
      <div className="result-score"><span className="score-num">{score}</span><span>点</span><strong>{grade}</strong></div>
      <ul className="checks">
        {checks.map((c, i) => (
          <li key={i} className={c.ok ? 'ok' : 'ng'}>
            <span className="mark" aria-hidden>{c.ok ? '◯' : '△'}</span>
            <span><strong>{c.label}</strong><span className="muted"> — {c.detail}</span></span>
          </li>
        ))}
      </ul>
      <div className="result-explain">{explain}</div>
      <div className="btn-row">
        <button type="button" className="btn ghost" onClick={onRetry}>もう一度</button>
        {onNext && <button type="button" className="btn" onClick={onNext}>{nextLabel}</button>}
      </div>
    </div>
  )
}

export function useGameRecord(id: string) {
  return (score: number) => recordGame(id, Math.round(score))
}

export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))

/** 課題ラウンドの状態管理 */
export function useRounds<T>(tasks: T[]) {
  const [i, setI] = useState(0)
  const [done, setDone] = useState(false)
  return {
    task: tasks[i % tasks.length],
    index: i % tasks.length,
    total: tasks.length,
    done,
    submit: () => setDone(true),
    retry: () => setDone(false),
    next: () => { setDone(false); setI((x) => x + 1) },
    goto: (n: number) => { setDone(false); setI(n) },
  }
}

export function TaskTabs({ labels, index, onPick }: { labels: string[]; index: number; onPick: (i: number) => void }) {
  return (
    <div className="task-tabs" role="tablist" aria-label="課題">
      {labels.map((l, i) => <button key={i} role="tab" aria-selected={i === index} className={i === index ? 'active' : ''} onClick={() => onPick(i)}>{i + 1}. {l}</button>)}
    </div>
  )
}
