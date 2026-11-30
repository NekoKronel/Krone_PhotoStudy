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
export function ResultPanel({ score, checks, explain, onRetry, onNext, onReroll, nextLabel = '次の課題へ' }: {
  score: number; checks: Check[]; explain: ReactNode; onRetry: () => void; onNext?: () => void; onReroll?: () => void; nextLabel?: string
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
        {onReroll && <button type="button" className="btn ghost" onClick={onReroll}>🎲 同じ課題を別パターンで</button>}
        {onNext && <button type="button" className="btn" onClick={onNext}>{nextLabel}</button>}
      </div>
    </div>
  )
}

export function useGameRecord(id: string) {
  return (score: number) => recordGame(id, Math.round(score))
}

export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))

// ---- ランダム出題の補助 ----
export const rand = (a: number, b: number) => a + Math.random() * (b - a)
export const randInt = (a: number, b: number) => Math.floor(rand(a, b + 1))
export const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(Math.random() * arr.length)]
export function shuffle<T>(arr: readonly T[]): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] }
  return a
}

/**
 * 課題ラウンドの状態管理。
 * round は「新しい出題」のたびに増える。ゲーム側は round を依存にして、
 * 初期状態や課題のバリエーション（左右・色・位置など）をランダムに作り直す。
 */
export function useRounds<T>(tasks: T[]) {
  const [i, setI] = useState(0)
  const [done, setDone] = useState(false)
  const [round, setRound] = useState(0)
  const fresh = () => { setDone(false); setRound((r) => r + 1) }
  return {
    task: tasks[i % tasks.length],
    index: i % tasks.length,
    total: tasks.length,
    done,
    round,
    submit: () => setDone(true),
    /** 同じ問題でもう一度（状態はそのまま） */
    retry: () => setDone(false),
    next: () => { setI((x) => x + 1); fresh() },
    goto: (n: number) => { setI(n); fresh() },
    /** 同じ課題で別のバリエーションを出題 */
    reroll: fresh,
    /** ランダムな課題・バリエーションを出題 */
    random: () => { setI(Math.floor(Math.random() * tasks.length)); fresh() },
  }
}

export function TaskTabs({ labels, index, onPick, onRandom }: { labels: string[]; index: number; onPick: (i: number) => void; onRandom?: () => void }) {
  return (
    <div className="task-tabs" role="tablist" aria-label="課題">
      {labels.map((l, i) => <button key={i} role="tab" aria-selected={i === index} className={i === index ? 'active' : ''} onClick={() => onPick(i)}>{i + 1}. {l}</button>)}
      {onRandom && <button type="button" className="random-btn" onClick={onRandom} title="ランダムな課題とバリエーションで出題"><span aria-hidden>🎲</span> ランダム出題</button>}
    </div>
  )
}
