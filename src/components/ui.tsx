import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { difficultyLabel, gameById, refById, techniqueById, termById } from '../data'
import type { Difficulty } from '../data/types'

export function ProgressBar({ pct, label }: { pct: number; label?: string }) {
  return (
    <div className="progress">
      {label && <div className="progress-label"><span>{label}</span><span>{pct}%</span></div>}
      <div className="progress-track" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
        <div className="progress-fill" style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}

export function DifficultyChip({ d }: { d: Difficulty }) {
  return <span className={`chip small diff-${d}`}>{difficultyLabel[d]}</span>
}

export function Breadcrumbs({ items }: { items: { to?: string; label: string }[] }) {
  return (
    <nav className="crumbs" aria-label="パンくずリスト">
      {items.map((it, i) => (
        <span key={i}>
          {i > 0 && <span className="sep">/</span>}
          {it.to ? <Link to={it.to}>{it.label}</Link> : <span>{it.label}</span>}
        </span>
      ))}
    </nav>
  )
}

export function Section({ id, title, children }: { id?: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="tsec">
      <h2>{title}</h2>
      {children}
    </section>
  )
}

export function TechLinks({ ids }: { ids: string[] }) {
  return (
    <div className="chips">
      {ids.filter((id) => techniqueById[id]).map((id) => (
        <Link key={id} className="chip link" to={`/technique/${id}`}>{techniqueById[id].name}</Link>
      ))}
    </div>
  )
}

export function TermLinks({ ids }: { ids: string[] }) {
  return (
    <div className="chips">
      {ids.filter((id) => termById[id]).map((id) => (
        <Link key={id} className="chip link" to={`/glossary/${id}`}>{termById[id].name}</Link>
      ))}
    </div>
  )
}

export function GameLinks({ ids }: { ids: string[] }) {
  if (!ids.length) return <p className="muted">関連するミニゲームはまだありません。</p>
  return (
    <div className="chips">
      {ids.filter((id) => gameById[id]).map((id) => {
        const g = gameById[id]
        return g.implemented
          ? <Link key={id} className="chip link game" to={`/games/${id}`}>GAME {String(g.no).padStart(2, '0')}：{g.title}</Link>
          : <span key={id} className="chip soon" title={`Phase ${g.phase}で実装予定`}>GAME {String(g.no).padStart(2, '0')}：{g.title}（準備中）</span>
      })}
    </div>
  )
}

export function RefLinks({ ids }: { ids: string[] }) {
  return (
    <ul className="ref-list">
      {ids.filter((id) => refById[id]).map((id) => {
        const r = refById[id]
        return (
          <li key={id}>
            <a href={r.url} target="_blank" rel="noopener noreferrer">{r.name}</a>
            <span className="muted"> — {r.uses.join('・')}</span>
          </li>
        )
      })}
    </ul>
  )
}

export function FavButton({ on, onClick, label = 'お気に入り' }: { on: boolean; onClick: () => void; label?: string }) {
  return (
    <button type="button" className={`fav ${on ? 'on' : ''}`} aria-pressed={on} onClick={onClick} title={on ? `${label}から外す` : `${label}に追加`}>
      <span aria-hidden>{on ? '★' : '☆'}</span> {on ? `${label}登録済み` : label}
    </button>
  )
}
