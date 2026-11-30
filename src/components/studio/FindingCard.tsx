import { Link } from 'react-router-dom'
import type { Finding } from '../../lib/decompose'
import { certaintyMeta, featureById, gimmickById, layerById, recipes } from '../../data/studio'
import { TechLinks, TermLinks } from '../ui'
import { Icon } from '../Icon'

export type Level = 'beginner' | 'expert'
const domainLabel = { common: '写真・イラスト共通', photo: '写真特有', illust: 'イラスト由来' } as const

export function CertaintyBadge({ c }: { c: Finding['certainty'] }) {
  return <span className={`cert cert-${c}`} title={certaintyMeta[c].desc}>{certaintyMeta[c].short}</span>
}

/** 分析結果カード（追加仕様 4） */
export function FindingCard({ f, level, kind, open, selected, onToggle, onShow }: { f: Finding; level: Level; kind: 'photo' | 'illust'; open: boolean; selected: boolean; onToggle: () => void; onShow: () => void }) {
  const k = featureById[f.id]
  const layer = layerById[f.layer]
  if (!k) return null
  const rel = recipes.filter((r) => r.features.includes(f.id)).slice(0, 3)
  const hasShapes = f.shapes.length > 0
  return (
    <article id={`finding-${f.id}`} className={`fcard ${selected ? 'selected' : ''}`} style={{ '--c': layer.color } as React.CSSProperties}>
      <header className="fcard-head">
        <button type="button" className="fcard-toggle" aria-expanded={open} onClick={onToggle}>
          <span className="fcard-layer"><Icon name={layer.icon} size={14} />{layer.name}</span>
          <strong>{k.name}</strong>
          <span className="fcard-badges"><CertaintyBadge c={f.certainty} /><span className="chip small">{domainLabel[k.domain]}</span></span>
        </button>
      </header>
      <p className="fcard-result">{f.result}</p>
      <div className="btn-row tight">
        {hasShapes && <button type="button" className="btn ghost small" onClick={onShow} aria-pressed={selected}>{selected ? '画像で表示中' : '画像の該当箇所を見る'}</button>}
        <button type="button" className="btn ghost small" onClick={onToggle}>{open ? '閉じる' : '詳しい解説・再現方法'}</button>
      </div>
      {open && (
        <div className="fcard-body">
          <p>{level === 'beginner' ? k.beginner : k.expert}</p>
          {level === 'expert' && <p className="small muted">判断の根拠：{f.evidence}</p>}
          {kind === 'illust' && <div className="fcard-illust"><h4>イラストの技法をVRChat撮影に応用する</h4><p>{k.illust}</p>{k.domain === 'photo' && <p className="small muted">※これは本来、写真（レンズ・カメラ）特有の現象です。イラストでは「写真らしさ」を取り入れた描写表現として使われます。</p>}</div>}
          <h4>写真への効果（印象）</h4>
          <ul className="dots">{k.impressions.map((t) => <li key={t}>{t}</li>)}</ul>
          <h4>再現方法（VRChat）</h4>
          <ol className="steps">{k.howTo.map((t) => <li key={t}>{t}</li>)}</ol>
          <div className="methods3">
            {(['standard', 'gimmick', 'edit'] as const).map((m, i) => (
              <div key={m} className={`method ${k.methods[m] ? '' : 'empty'}`}>
                <span className="method-key">{'ABC'[i]}</span>
                <strong>{['標準機能', 'ギミック', '編集'][i]}</strong>
                <p className="small">{k.methods[m] ?? (m === 'standard' ? '標準機能だけでは再現が難しい表現です。' : '—')}</p>
              </div>
            ))}
          </div>
          {kind === 'photo' && <><h4>イラストとの関係</h4><p className="small">{k.illust}</p></>}
          <h4>関連する学習記事</h4>
          <TechLinks ids={k.techniques} />
          <h4>関連する専門用語</h4>
          <TermLinks ids={k.terms} />
          {k.gimmicks.length > 0 && <><h4>関連する撮影ギミック</h4><div className="chips">{k.gimmicks.map((g) => <Link key={g} className="chip link" to={`/gimmicks/${g}`}>{gimmickById[g].name}</Link>)}</div></>}
          {rel.length > 0 && <><h4>関連する撮影レシピ</h4><div className="chips">{rel.map((r) => <Link key={r.id} className="chip link accent-link" to={`/recipes/${r.id}`}>{r.title}</Link>)}</div></>}
          <h4>おすすめの練習課題</h4>
          <p className="exercise">{k.exercise}</p>
        </div>
      )}
    </article>
  )
}
