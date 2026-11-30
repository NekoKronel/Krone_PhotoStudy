import { Fragment, useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { termById } from '../data'

/**
 * 用語ポップアップ（仕様 3-3）。
 * - クリック／タップで開閉（スマートフォンでホバーに依存しない）
 * - マウス環境ではホバーでも表示
 * - Escキー・外側クリックで閉じる
 */
export function Term({ id, children }: { id: string; children?: ReactNode }) {
  const term = termById[id]
  const [open, setOpen] = useState(false)
  const [hover, setHover] = useState(false)
  const ref = useRef<HTMLSpanElement>(null)
  const popId = useId()
  const [alignRight, setAlignRight] = useState(false)

  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const shown = open || hover
  useEffect(() => {
    if (shown && ref.current) {
      const r = ref.current.getBoundingClientRect()
      setAlignRight(r.left > window.innerWidth - 300)
    }
  }, [shown])

  if (!term) return <span className="term-missing">{children ?? id}</span>

  return (
    <span
      className="term"
      ref={ref}
      onPointerEnter={(e) => e.pointerType === 'mouse' && setHover(true)}
      onPointerLeave={(e) => e.pointerType === 'mouse' && setHover(false)}
    >
      <button
        type="button"
        className="term-btn"
        aria-expanded={shown}
        aria-controls={popId}
        onClick={() => setOpen((o) => !o)}
      >
        {children ?? term.name}
      </button>
      {shown && (
        <span id={popId} role="tooltip" className={`term-pop ${alignRight ? 'right' : ''}`}>
          <span className="term-pop-head">
            <strong>{term.name}</strong>
            {term.en && <span className="muted"> / {term.en}</span>}
            <span className="chip small">{term.category}</span>
          </span>
          <span className="term-pop-short">{term.short}</span>
          <span className="term-pop-body">{term.beginner}</span>
          <span className="term-pop-ex">例：{term.example}</span>
          <span className="term-pop-links">
            <Link to={`/glossary/${term.id}`} onClick={() => setOpen(false)}>用語の詳細</Link>
            {term.techniqueId && (
              <Link to={`/technique/${term.techniqueId}`} onClick={() => setOpen(false)}>技法ページ</Link>
            )}
          </span>
        </span>
      )}
    </span>
  )
}

const TOKEN = /\{\{([a-z0-9-]+)(?:\|([^}]+))?\}\}/g

/** 本文中の {{termId}} / {{termId|表示名}} を用語ポップアップに変換する */
export function RichText({ text }: { text: string }) {
  const out: ReactNode[] = []
  let last = 0
  let m: RegExpExecArray | null
  TOKEN.lastIndex = 0
  let k = 0
  while ((m = TOKEN.exec(text))) {
    if (m.index > last) out.push(<Fragment key={k++}>{text.slice(last, m.index)}</Fragment>)
    out.push(<Term key={k++} id={m[1]}>{m[2]}</Term>)
    last = m.index + m[0].length
  }
  if (last < text.length) out.push(<Fragment key={k++}>{text.slice(last)}</Fragment>)
  return <>{out}</>
}

/** 検索用：トークンを表示名に置換したプレーンテキスト */
export function plain(text: string) {
  return text.replace(TOKEN, (_, id, label) => label ?? termById[id]?.name ?? id)
}
